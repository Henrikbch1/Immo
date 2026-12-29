import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { personVon } from '../bank/bestand.ts';
import { anwenden, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { vpiNiveau } from '../makro/select.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, SEED, weltMit } from '../testhelfer/bestand.ts';
import {
  apNachLage,
  jahresanpassung,
  LEBENS_WAHLEN,
  type LebensWahl,
  lebensFolge,
  lebenshaltungNachLageCent,
  nettoNachLageCent,
  preisniveauBp,
  wendeLebensBefehlAn,
} from './leben.ts';
import { naechstesBudget } from './zeitbudget.ts';

const welt = weltMit(MPB_GILT);
const start = (leben: boolean, seed = SEED, profilId: 'S1' | 'S3' = 'S1') =>
  neuesSpiel({ profilId, seed, welt, ...(leben ? { leben } : {}) });
const waehle = (s: Spielstand, wahl: LebensWahl) => wendeLebensBefehlAn(s, { typ: 'lebensereignis', wahl });
const naechster = (s: Spielstand) => plusMonate(s.uhr.monat, 1);

/** Spielstand mit einem offenen Lebensereignis, wie A10 es erzeugt. */
function mitEreignis(s: Spielstand, katalogId: string, optionen: string[]): Spielstand {
  const id = `EV-${s.uhr.monat}-${katalogId}-spielerId=S1`;
  return {
    ...s,
    ereignisse: {
      ...s.ereignisse,
      instanzen: {
        [id]: {
          id,
          katalogId,
          kontextRefs: { spielerId: 'S1' },
          erzeugtMonat: s.uhr.monat,
          fristMonat: naechster(s),
          status: 'OFFEN',
          nachrichtId: 'N1',
          params: {},
        },
      },
    },
    posteingang: {
      ...s.posteingang,
      N1: {
        id: 'N1',
        code: 'EREIGNIS',
        monat: s.uhr.monat,
        params: { katalogId, instanzId: id, spielerId: 'S1' },
        gelesen: false,
        stoppt: true,
        optionen,
        status: 'OFFEN',
        frist: naechster(s),
      },
    },
  };
}

describe('Gehalt und Lebenshaltung je Jahr', () => {
  it('bleiben ohne die Einstellung gleich, auch die Nachricht zum Jahreswechsel', () => {
    const s = monate(start(false), welt, 16);
    expect(s.spieler.nettoMonatCent).toBe(start(false).spieler.nettoMonatCent);
    const jahre = Object.values(s.posteingang).filter((n) => n.code === 'NEUES_JAHR');
    expect(jahre.length).toBeGreaterThan(0);
    for (const n of jahre) expect(Object.keys(n.params)).toEqual(['jahr']);
  });

  it('der erste Januar kurz nach dem Start zählt nicht, der zweite schon', () => {
    const s0 = start(true);
    let s = s0;
    const gehalt: number[] = [];
    while (gehalt.length < 2) {
      s = monate(s, welt, 1);
      if (s.uhr.monat % 12 === 0) gehalt.push(s.spieler.nettoMonatCent);
    }
    expect(gehalt[0]).toBe(s0.spieler.nettoMonatCent);
    expect(gehalt[1]).toBeGreaterThan(s0.spieler.nettoMonatCent);
    const n = Object.values(s.posteingang).find((x) => x.code === 'NEUES_JAHR' && x.monat === s.uhr.monat);
    expect(n?.params).toMatchObject({
      gehaltAltCent: s0.spieler.nettoMonatCent,
      gehaltNeuCent: s.spieler.nettoMonatCent,
      lebenNeuCent: s.spieler.lebenshaltungMonatCent,
    });
    expect(s.spieler.leben?.angepasst).toEqual({ monat: s.uhr.monat, vpiIdx: vpiNiveau(s) });
  });

  it('die Lebenshaltung folgt den Preisen, das Gehalt fällt nie und liegt höchstens Reallohn plus Streuung darüber', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 900_000, max: 1_200_000 }),
        fc.integer({ min: -150, max: 150 }),
        (vpi, w) => {
          const s0 = start(true);
          const s = { ...s0, makro: { ...s0.makro, vpiIdx: vpi } } as Spielstand;
          const preise = vpiNiveau(s) / (s0.spieler.leben?.vpiStart ?? 1) - 1;
          const x = jahresanpassung(s, plusMonate(s0.uhr.monat, 12), { ganz: () => w } as never);
          if (!x) throw new Error('Anpassung fehlt');
          expect(x.gehaltNeuCent).toBeGreaterThanOrEqual(x.gehaltAltCent);
          const leben = x.lebenNeuCent / x.lebenAltCent - 1;
          expect(Math.abs(leben - Math.max(0, preise))).toBeLessThan(0.0002);
          const mehr = x.gehaltNeuCent / x.gehaltAltCent - 1 - Math.max(0, preise);
          expect(mehr).toBeLessThan(
            (pw('leben.gehalt.realJahr') + pw('leben.gehalt.streuung')) / 10_000 + 0.0002,
          );
          for (const c of [x.gehaltNeuCent, x.lebenNeuCent, x.spieler.steuer.zveUebrigJahrCent])
            expect(Number.isInteger(c)).toBe(true);
        },
      ),
      { numRuns: 60 },
    );
  });

  it('gleicher Startwert, gleicher Verlauf', () => {
    expect(monate(start(true), welt, 30)).toEqual(monate(start(true), welt, 30));
  });
});

describe('Lebensereignisse', () => {
  it('Kurzarbeit senkt das Netto ab dem nächsten Monat für ihre Dauer, danach ist alles wie vorher', () => {
    const s = start(true);
    const voll = s.spieler.nettoMonatCent;
    const n = waehle(s, 'KURZARBEIT_SPAREN');
    const m = s.uhr.monat;
    expect(nettoNachLageCent(n, m)).toBe(voll);
    expect(nettoNachLageCent(n, plusMonate(m, 1))).toBe(Math.round(voll * 0.8));
    expect(lebenshaltungNachLageCent(n, plusMonate(m, 1))).toBeLessThan(0);
    const ende = plusMonate(m, pw('leben.kurzarbeit.monate'));
    expect(nettoNachLageCent(n, ende)).toBeLessThan(voll);
    expect(nettoNachLageCent(n, plusMonate(ende, 1))).toBe(voll);
    expect(lebenshaltungNachLageCent(n, plusMonate(ende, 1))).toBe(0);
  });

  it('das Konto bucht diesen Monat noch das volle, dann das gekürzte Netto', () => {
    const s = waehle(start(true), 'KURZARBEIT_WEITER');
    const n = monate(s, welt, 2);
    const gehalt = n.journal.filter((b) => b.art === 'GEHALT').map((b) => b.betragCent);
    expect(gehalt).toEqual([s.spieler.nettoMonatCent, Math.round(s.spieler.nettoMonatCent * 0.8)]);
  });

  it('krank ohne Hilfe kostet Zeit, mit Hilfe Geld', () => {
    const s = start(true);
    const allein = waehle(s, 'KRANK_ALLEIN');
    const hilfe = waehle(s, 'KRANK_HILFE');
    const m = naechster(s);
    expect(apNachLage(allein, m)).toBe(-pw('leben.krankheit.ap'));
    expect(naechstesBudget(allein, m)).toBeLessThan(naechstesBudget(s, m));
    expect(apNachLage(hilfe, m)).toBe(0);
    expect(lebenshaltungNachLageCent(hilfe, m)).toBe(pw('leben.krankheit.hilfe'));
    expect(nettoNachLageCent(allein, m)).toBe(nettoNachLageCent(hilfe, m));
  });

  it('nach einem Stellenwechsel gilt bei der Bank Probezeit, bis sie vorbei ist', () => {
    const s = start(true);
    const n = waehle(s, 'STELLE_WECHSELN');
    expect(n.spieler.nettoMonatCent).toBeGreaterThan(s.spieler.nettoMonatCent);
    expect(personVon(s).beschaeftigung).toBe('UNBEFRISTET');
    expect(personVon(n).beschaeftigung).toBe('PROBEZEIT');
    const am = (monat: MonthIndex) => personVon({ ...n, uhr: { ...n.uhr, monat } }).beschaeftigung;
    const ende = plusMonate(s.uhr.monat, pw('leben.stelle.monate'));
    expect(am(ende)).toBe('PROBEZEIT');
    expect(am(plusMonate(ende, 1))).toBe('UNBEFRISTET');
  });

  it('zwei Lagen im selben Monat gelten beide', () => {
    const s = waehle(waehle(start(true), 'KURZARBEIT_WEITER'), 'AUTO_OHNE');
    const m = naechster(s);
    expect(nettoNachLageCent(s, m)).toBeLessThan(s.spieler.nettoMonatCent);
    expect(apNachLage(s, m)).toBe(-pw('leben.auto.ap'));
  });

  it('eine Wahl geht nur bei ihrem offenen Ereignis und nur mit laufendem Leben', () => {
    const s = start(true);
    const b: BefehlDaten = { typ: 'lebensereignis', wahl: 'AUTO_REPARIEREN' };
    expect(validieren(s, befehl(s, b), welt)?.code).toBe('LEBENSEREIGNIS_NICHT_OFFEN');
    const offen = mitEreignis(s, 'E-P5-auto', ['reparieren', 'ohne']);
    expect(validieren(offen, befehl(offen, b), welt)).toBeNull();
    const arm = { ...offen, konten: { ...offen.konten, giroCent: cents(100) } };
    expect(validieren(arm, befehl(arm, b), welt)?.code).toBe('GELD_FEHLT');
    const ohne = mitEreignis(start(false), 'E-P5-auto', ['reparieren', 'ohne']);
    expect(validieren(ohne, befehl(ohne, b), welt)?.code).toBe('LEBENSEREIGNIS_NICHT_OFFEN');
  });

  it('die Reparatur geht sofort vom Konto ab und steht im Journal', () => {
    const s = mitEreignis(start(true), 'E-P5-auto', ['reparieren', 'ohne']);
    const n = anwenden(s, befehl(s, { typ: 'lebensereignis', wahl: 'AUTO_REPARIEREN' }), welt);
    expect(s.konten.giroCent - n.konten.giroCent).toBe(pw('leben.auto.kosten'));
    expect(n.journal.at(-1)).toMatchObject({ art: 'LEBENSHALTUNG', betragCent: -pw('leben.auto.kosten') });
  });

  it('die Vorschau nennt jede Folge und ändert den Stand nicht', () => {
    const s = start(true);
    const vorher = JSON.stringify(s);
    for (const wahl of LEBENS_WAHLEN) {
      const f = lebensFolge(s, wahl);
      const wirkt =
        f.einmalCent !== 0 ||
        f.nettoVorherCent !== f.nettoNachherCent ||
        f.lebenVorherCent !== f.lebenNachherCent ||
        f.apMonat !== 0;
      expect(wirkt, wahl).toBe(true);
    }
    expect(JSON.stringify(s)).toBe(vorher);
  });

  it('das Preisniveau hebt die Pauschale der Bank nur, wenn dein Leben mitläuft', () => {
    const s = start(true);
    expect(preisniveauBp(s)).toBe(10_000);
    expect(personVon(s).preisniveauBp).toBe(10_000);
    expect(personVon(start(false)).preisniveauBp).toBeUndefined();
  });
});
