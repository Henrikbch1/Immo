import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { istEnde } from '../akquise/deal.ts';
import { aktiveAngebotIds } from '../angebote/select.ts';
import type { Angebot } from '../angebote/typen.ts';
import { anwenden, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { DARLEHENS_ARTEN } from '../buch/arten.ts';
import { bucheSofort } from '../buch/konto.ts';
import { OBJEKT_UNTERLAGEN, PERSOENLICHE_UNTERLAGEN } from '../kalkulation/bankkennzahlen.ts';
import { berechneDarlehen } from '../kalkulation/darlehen.ts';
import { kaufnebenkosten } from '../kalkulation/kalkulation.ts';
import { bp, cents, eur } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { baueWelt, type RegionStatisch } from '../welt/typen.ts';
import { monatsSchritt, weiter } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { darlehenSicht } from './antrag.ts';
import type { Darlehen, Kreditantrag, UnterlagenId, Wunsch } from './typen.ts';

const SEED = '00112233445566778899aabbccddeeff';
const BREMEN: RegionStatisch = {
  id: 'R01',
  ars: '04011',
  name: 'Stadt Bremen',
  land: 'HB',
  lageklasse: 'A',
  etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
  mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
};
const WELT = baueWelt([BREMEN]);
const ALLE: UnterlagenId[] = [...PERSOENLICHE_UNTERLAGEN, ...OBJEKT_UNTERLAGEN];

function start(seed = SEED): Spielstand {
  const s = neuesSpiel({ profilId: 'S1', seed, welt: WELT });
  // Gutes Einkommen, damit die Haushaltsrechnung der Bank trägt (S1 hat nach Fixkosten keinen Überschuss).
  const reich = { ...s, spieler: { ...s.spieler, nettoMonatCent: 800_000 } };
  return bucheSofort(reich, { art: 'START', betragCent: 2_000_000_00 });
}
function tue(s: Spielstand, daten: BefehlDaten): Spielstand {
  return anwenden(s, befehl(s, daten), WELT);
}
function monate(s: Spielstand, n: number): Spielstand {
  let x = s;
  for (let i = 0; i < n; i++) x = monatsSchritt(x, WELT);
  return x;
}
function angebot(s: Spielstand): Angebot {
  return s.angebote[aktiveAngebotIds(s, 'R01')[0] as string] as Angebot;
}
function wunschFuer(preis: number): Wunsch {
  return { darlehenCent: cents(Math.round(preis * 0.4)), zinsbindungJahre: 10, anfTilgungBp: bp(200) };
}

/** Kauf zum Angebotspreis mit Kreditanfrage an alle Banken, bis alle Antworten da sind. */
function mitAntworten(s: Spielstand, unterlagen: UnterlagenId[] = ALLE, bieten = false): Spielstand {
  const a = angebot(s);
  let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
  if (bieten) x = tue(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: a.preisCent });
  x = tue(x, {
    typ: 'kreditanfrage',
    dealId: 'D1',
    bankIds: Object.keys(x.bank.banken).sort(),
    wunsch: wunschFuer(a.preisCent),
    unterlagen,
  });
  for (let i = 0; i < 4; i++) x = monate(x, 1);
  return x;
}

function antraege(s: Spielstand): Kreditantrag[] {
  return Object.keys(s.bank.antraege)
    .sort()
    .map((id) => s.bank.antraege[id] as Kreditantrag);
}

describe('Bank-Engine: Anfrage und Antwort', () => {
  it('Anfrage friert Eingabe und Basiszins ein, jede Bank bekommt einen Antrag mit Antwortmonat in der Bearbeitungsdauer', () => {
    const s = start();
    const a = angebot(s);
    let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    x = tue(x, {
      typ: 'kreditanfrage',
      dealId: 'D1',
      bankIds: ['B1', 'B2'],
      wunsch: wunschFuer(a.preisCent),
      unterlagen: ALLE,
    });
    const k = antraege(x);
    expect(k.map((y) => y.bankId)).toEqual(['B1', 'B2']);
    for (const y of k) {
      const [min, max] = (
        x.bank.banken[y.bankId] as unknown as { werte: { bearbeitungMonate: [number, number] } }
      ).werte.bearbeitungMonate;
      expect(y.antwortMonat - y.gestellt).toBeGreaterThanOrEqual(min);
      expect(y.antwortMonat - y.gestellt).toBeLessThanOrEqual(max);
      expect(y.eingabe.objekt.kaufpreisCent).toBe(a.preisCent);
      expect(y.status).toBe('LAEUFT');
    }
    expect(x.deals.D1?.antragIds).toEqual(['K1', 'K2']);
    expect(x.deals.D1?.status).toBe('FINANZIERUNG');
    expect(
      validieren(
        x,
        befehl(x, {
          typ: 'kreditanfrage',
          dealId: 'D1',
          bankIds: ['B1'],
          wunsch: wunschFuer(1),
          unterlagen: ALLE,
        }),
        WELT,
      )?.code,
    ).toBe('ANTRAG_EXISTIERT');
  });

  it('Antwort kommt im Folgemonat der Antwortmonate; ein Angebot hält „Weiter“ an; Zusage mit Zins nach Konditionen', () => {
    const x = mitAntworten(start());
    const k = antraege(x);
    expect(k.every((y) => y.status === 'BEANTWORTET')).toBe(true);
    const zusagen = k.filter((y) => y.entscheidung?.typ === 'ZUSAGE');
    expect(zusagen.length).toBeGreaterThan(0);
    const n = Object.values(x.posteingang).filter((m) => m.code === 'BANK_ANTWORT');
    expect(n.length).toBe(k.length);
    expect(n.every((m) => m.stoppt)).toBe(true);
    expect(pruefeInvarianten(x)).toEqual([]);
  });

  it('Eine Absage ist ein Hinweis und hält „Weiter“ nicht an', () => {
    const s = start();
    const arm = { ...s, spieler: { ...s.spieler, finanzen: { ...s.spieler.finanzen, schufaNegativ: true } } };
    const x = mitAntworten(arm);
    const n = Object.values(x.posteingang).filter((m) => m.code === 'BANK_ANTWORT');
    expect(n.length).toBeGreaterThan(0);
    expect(n.every((m) => m.params.typ === 'ABSAGE' && !m.stoppt && m.status === 'OFFEN')).toBe(true);
  });

  it('Die Antwort deckt Beleihungswert und Ist-Miete auf (Quelle Bank), die Wahrheit bleibt gleich (INV-16, INV-32)', () => {
    const s = start();
    const a = angebot(s);
    const x = mitAntworten(s);
    const w = x.wissen[a.id]?.merkmale;
    expect(w?.BELEIHUNGSWERT).toMatchObject({ stufe: 'GEPRUEFT', quelle: 'BANK' });
    expect(w?.IST_MIETE).toMatchObject({ stufe: 'GEPRUEFT', quelle: 'BANK', wert: a.wahr.istMieteCent });
    const bw = (w?.BELEIHUNGSWERT as { wert: number } | undefined)?.wert ?? 0;
    expect(bw).toBeGreaterThan(0);
    expect(bw).toBeLessThanOrEqual(antraege(x)[0]?.eingabe.objekt.marktwertCent ?? 0);
    expect(x.angebote[a.id]?.wahr).toEqual(a.wahr);
    // Eine Rückfrage deckt nichts auf.
    const y = mitAntworten(
      start(),
      ALLE.filter((u) => u !== 'EK_NACHWEIS'),
    );
    expect(y.wissen[a.id]?.merkmale.BELEIHUNGSWERT).toBeUndefined();
  });

  it('Entscheidung hängt nicht vom Zufall ab: anderer Seed, gleiche Bankwerte, gleicher Antrag, gleiche Entscheidung', () => {
    const a = tue(tue(start(), { typ: 'dealStarten', angebotId: angebot(start()).id }), {
      typ: 'kreditanfrage',
      dealId: 'D1',
      bankIds: ['B1', 'B2', 'B3'],
      wunsch: wunschFuer(angebot(start()).preisCent),
      unterlagen: ALLE,
    });
    const b: Spielstand = { ...a, meta: { ...a.meta, seed: 'ffeeddccbbaa99887766554433221100' } };
    const ea = antraege(monate(a, 4)).map((k) => k.entscheidung);
    const eb = antraege(monate(b, 4)).map((k) => k.entscheidung);
    expect(ea).toEqual(eb);
  });

  it('fehlende Unterlagen: Rückfrage, nach dem Nachreichen eine neue Antwort nach dem Verzug', () => {
    const fehlt = ALLE.filter((u) => u !== 'EK_NACHWEIS');
    let x = mitAntworten(start(), fehlt);
    const k = antraege(x)[0] as Kreditantrag;
    expect(k.entscheidung).toMatchObject({ typ: 'RUECKFRAGE', fehlend: ['EK_NACHWEIS'] });
    expect(Object.values(x.posteingang).some((m) => m.code === 'BANK_RUECKFRAGE')).toBe(true);
    x = tue(x, { typ: 'unterlagenNachreichen', antragId: k.id, unterlagen: ['EK_NACHWEIS'] });
    expect(x.bank.antraege[k.id]?.status).toBe('LAEUFT');
    expect(x.bank.antraege[k.id]?.entscheidung).toBeUndefined();
    x = monate(x, 3);
    expect(x.bank.antraege[k.id]?.entscheidung?.typ).not.toBe('RUECKFRAGE');
  });

  it('Angebote verfallen nach der Gültigkeit: Antrag ABGELAUFEN, Nachricht ZUSAGE_LAEUFT_AB', () => {
    let x = mitAntworten(start());
    x = monate(x, 6);
    expect(
      antraege(x)
        .filter((k) => k.entscheidung?.typ === 'ZUSAGE')
        .every((k) => k.status === 'ABGELAUFEN'),
    ).toBe(true);
    expect(Object.values(x.posteingang).some((m) => m.code === 'ZUSAGE_LAEUFT_AB')).toBe(true);
    const k = antraege(x).find((y) => y.status === 'ABGELAUFEN') as Kreditantrag;
    expect(validieren(x, befehl(x, { typ: 'kreditangebotAnnehmen', antragId: k.id }), WELT)?.code).toBe(
      'KEIN_ANGEBOT',
    );
    // Die Antwort im Posteingang verfällt mit und hält „Weiter“ nicht mehr an.
    const n = Object.values(x.posteingang).filter(
      (m) => m.code === 'BANK_ANTWORT' && m.params.typ === 'ZUSAGE',
    );
    expect(n.every((m) => m.status === 'VERFALLEN' && !m.stoppt)).toBe(true);
  });

  it('Solange eine andere Bank noch prüft, hält ein Angebot „Weiter“ nicht an; ist die letzte Antwort da, schon', () => {
    const s = start();
    const a = angebot(s);
    let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    const frage = (y: Spielstand, bankId: string) =>
      tue(y, {
        typ: 'kreditanfrage',
        dealId: 'D1',
        bankIds: [bankId],
        wunsch: wunschFuer(a.preisCent),
        unterlagen: ALLE,
      });
    x = frage(x, 'B1');
    // Die zweite Bank fragst du später an: Sie prüft noch, wenn die erste antwortet.
    x = monate(x, 1);
    x = frage(x, 'B2');
    for (let i = 0; i < 6 && x.bank.antraege.K1?.status === 'LAEUFT'; i++) x = monate(x, 1);
    const k1 = x.bank.antraege.K1 as Kreditantrag;
    const k2 = x.bank.antraege.K2 as Kreditantrag;
    expect(k1.status).toBe('BEANTWORTET');
    expect(['ZUSAGE', 'GEGENANGEBOT']).toContain(k1.entscheidung?.typ);
    expect(k2.status).toBe('LAEUFT');
    const antwort1 = () =>
      Object.values(x.posteingang).find((m) => m.code === 'BANK_ANTWORT' && m.params.antragId === 'K1');
    expect(antwort1()?.status).toBe('OFFEN');
    expect(antwort1()?.stoppt).toBe(false);
    expect(weiter(x, { typ: 'MONAT' }, WELT).simulierteMonate).toBe(1);
    for (let i = 0; i < 6 && x.bank.antraege.K2?.status === 'LAEUFT'; i++) x = monate(x, 1);
    expect(x.bank.antraege.K2?.status).toBe('BEANTWORTET');
    // Jetzt kannst du vergleichen: Das offene Angebot hält wieder an.
    expect(antwort1()?.stoppt).toBe(true);
  });
});

describe('Bank-Engine: Annahme, Auszahlung, Kapitaldienst', () => {
  /** Vollständiger Kauf mit angenommener Zusage bis zum Übergabemonat. */
  function kaufMitDarlehen(): Spielstand {
    let x = mitAntworten(start(), ALLE, true);
    const zusage = antraege(x).find((k) => k.entscheidung?.typ === 'ZUSAGE') as Kreditantrag;
    x = tue(x, { typ: 'kreditangebotAnnehmen', antragId: zusage.id });
    for (let i = 0; i < 8 && x.deals.D1?.unter !== 'TERMIN'; i++) x = monate(x, 1);
    x = tue(x, { typ: 'beurkunden', dealId: 'D1' });
    for (let i = 0; i < 6 && x.deals.D1?.status !== 'BESTAND'; i++) x = monate(x, 1);
    return x;
  }

  it('Annahme legt ein zugesagtes Darlehen an, andere Angebote bleiben bis zum Ablauf; keine zweite Annahme', () => {
    let x = mitAntworten(start());
    const zusagen = antraege(x).filter((k) => k.entscheidung?.typ === 'ZUSAGE');
    const erste = zusagen[0] as Kreditantrag;
    x = tue(x, { typ: 'kreditangebotAnnehmen', antragId: erste.id });
    const l = x.darlehen.L1 as Darlehen;
    expect(l).toMatchObject({ status: 'ZUGESAGT', dealId: 'D1', bankId: erste.bankId });
    expect(x.deals.D1?.darlehenId).toBe('L1');
    expect(x.bank.antraege[erste.id]?.status).toBe('ANGENOMMEN');
    for (const k of zusagen.slice(1)) expect(x.bank.antraege[k.id]?.status).toBe('BEANTWORTET');
    // Die übrigen Angebote bleiben offen, halten „Weiter“ aber nicht mehr an (02 §1.5: nichts mehr zu tun).
    const offen = Object.values(x.posteingang).filter(
      (m) => m.code === 'BANK_ANTWORT' && m.status === 'OFFEN',
    );
    expect(offen.length).toBe(zusagen.length - 1);
    expect(offen.every((m) => !m.stoppt)).toBe(true);
    expect(weiter(x, { typ: 'MONAT' }, WELT).simulierteMonate).toBe(1);
    expect(
      validieren(x, befehl(x, { typ: 'kreditangebotAnnehmen', antragId: (zusagen[1] ?? erste).id }), WELT),
    ).not.toBeNull();
  });

  it('Auszahlung und Kaufpreis im selben Monat: Δ Giro = −(Kaufpreis − Darlehen); Übergabe verknüpft das Darlehen mit dem Objekt', () => {
    const x = kaufMitDarlehen();
    const kp = x.journal.find((b) => b.art === 'KAUFPREIS');
    const au = x.journal.find((b) => b.art === 'DARLEHEN_AUSZAHLUNG');
    expect(kp?.monat).toBe(au?.monat);
    expect((kp?.betragCent ?? 0) + (au?.betragCent ?? 0)).toBe(
      -((x.objekte.O1?.kaufpreisCent ?? 0) - (x.darlehen.L1?.ursprungCent ?? 0)),
    );
    expect(x.objekte.O1?.darlehenIds).toEqual(['L1']);
    expect(x.darlehen.L1?.objektId).toBe('O1');
    expect(x.darlehen.L1?.status).toBe('AUSGEZAHLT');
    expect(pruefeInvarianten(x)).toEqual([]);
    expect(darlehenSicht(x, 'L1').restschuldEndeBindungCent).toBeGreaterThan(0);
  });

  it('INV-05: Darlehensarten tragen immer ein Darlehen; Σ Tilgung ≤ Auszahlung; Zins + Tilgung = Rate ± 1 Cent', () => {
    const x = monate(kaufMitDarlehen(), 24);
    const dar = x.darlehen.L1 as Darlehen;
    const buchungen = x.journal.filter((b) => DARLEHENS_ARTEN.includes(b.art));
    expect(buchungen.length).toBeGreaterThan(0);
    expect(buchungen.every((b) => b.darlehenId === 'L1')).toBe(true);
    const tilg = -x.journal.filter((b) => b.art === 'TILGUNG').reduce((s, b) => s + b.betragCent, 0);
    expect(tilg).toBeLessThanOrEqual(dar.ursprungCent);
    expect(dar.restschuldCent).toBe(dar.ursprungCent - tilg);
    const je = new Map<number, number>();
    for (const b of x.journal) {
      if (b.art === 'ZINS_DARLEHEN' || b.art === 'TILGUNG')
        je.set(b.monat, (je.get(b.monat) ?? 0) - b.betragCent);
    }
    for (const summe of je.values()) expect(Math.abs(summe - dar.rateCent)).toBeLessThanOrEqual(1);
  });

  it('Zusage zu beendetem Kauf wird gelöscht', () => {
    let x = mitAntworten(start());
    const zusage = antraege(x).find((k) => k.entscheidung?.typ === 'ZUSAGE') as Kreditantrag;
    x = tue(x, { typ: 'kreditangebotAnnehmen', antragId: zusage.id });
    x = tue(x, { typ: 'dealAbbrechen', dealId: 'D1' });
    x = monate(x, 1);
    expect(x.darlehen.L1).toBeUndefined();
    expect(x.deals.D1?.darlehenId).toBeUndefined();
    expect(istEnde(x.deals.D1?.status ?? 'SICHTUNG')).toBe(true);
  });

  it('Kauf beendet, Angebot offen: Ablehnen geht weiter, Annehmen nicht, und die Antwort verfällt im nächsten Monat', () => {
    let x = mitAntworten(start());
    const zusage = antraege(x).find((k) => k.entscheidung?.typ === 'ZUSAGE') as Kreditantrag;
    x = tue(x, { typ: 'dealAbbrechen', dealId: 'D1' });
    expect(validieren(x, befehl(x, { typ: 'kreditangebotAnnehmen', antragId: zusage.id }), WELT)?.code).toBe(
      'DEAL_BEENDET',
    );
    expect(validieren(x, befehl(x, { typ: 'kreditangebotAblehnen', antragId: zusage.id }), WELT)).toBeNull();
    x = monate(x, 1);
    const offen = Object.values(x.posteingang).filter(
      (m) => m.code.startsWith('BANK_') && m.status === 'OFFEN',
    );
    expect(offen).toEqual([]);
    expect(weiter(x, { typ: 'MONAT' }, WELT).simulierteMonate).toBe(1);
  });

  it('Kaufpreis schon bezahlt: Annehmen nicht mehr möglich (die Auszahlung kommt nur bei Fälligkeit), Ablehnen schon', () => {
    let x = mitAntworten(start());
    const zusage = antraege(x).find((k) => k.entscheidung?.typ === 'ZUSAGE') as Kreditantrag;
    const d = x.deals.D1;
    if (!d) throw new Error('Kauf fehlt');
    x = { ...x, deals: { ...x.deals, D1: { ...d, unter: 'BEZAHLT' } } };
    expect(validieren(x, befehl(x, { typ: 'kreditangebotAnnehmen', antragId: zusage.id }), WELT)?.code).toBe(
      'KAUFPREIS_BEZAHLT',
    );
    expect(validieren(x, befehl(x, { typ: 'kreditangebotAblehnen', antragId: zusage.id }), WELT)).toBeNull();
  });

  it('Ablehnen im Entscheidungsdialog setzt den Antrag auf ABGELEHNT', () => {
    let x = mitAntworten(start());
    const n = Object.values(x.posteingang).find(
      (m) => m.code === 'BANK_ANTWORT' && m.optionen?.includes('ablehnen'),
    );
    const id = (n as { id: string }).id;
    x = tue(x, { typ: 'ereignisEntscheiden', nachrichtId: id, optionId: 'ablehnen' });
    expect(x.bank.antraege[String(n?.params.antragId)]?.status).toBe('ABGELEHNT');
    expect(x.darlehen.L1).toBeUndefined();
  });

  it('Annehmen im Entscheidungsdialog ist derselbe Schritt wie der Befehl', () => {
    let x = mitAntworten(start());
    const n = Object.values(x.posteingang).find(
      (m) => m.code === 'BANK_ANTWORT' && m.optionen?.includes('annehmen'),
    );
    x = tue(x, { typ: 'ereignisEntscheiden', nachrichtId: (n as { id: string }).id, optionId: 'annehmen' });
    expect(x.darlehen.L1?.status).toBe('ZUGESAGT');
    expect(x.posteingang[(n as { id: string }).id]?.status).toBe('ENTSCHIEDEN');
  });
});

describe('Golden: Annuität im Spiel (research/10 §1.9 T2)', () => {
  it('100.000 € zu 2 % und 2 %: Rate 333,33 €, nach 120 Monaten 77.880 € ± 1 €, gleich berechneDarlehen', () => {
    const s0 = start();
    const dar: Darlehen = {
      id: 'L1',
      bankId: 'B1',
      dealId: 'D1',
      objektId: 'O1',
      ursprungCent: eur(100_000),
      restschuldCent: eur(100_000),
      sollzinsBp: bp(200),
      anfTilgungBp: bp(200),
      rateCent: cents(33_333),
      bindungEnde: (s0.uhr.monat + 120) as MonthIndex,
      auszahlung: (s0.uhr.monat - 1) as MonthIndex,
      status: 'AUSGEZAHLT',
    };
    let x: Spielstand = { ...s0, darlehen: { L1: dar } };
    const plan = berechneDarlehen({
      betrag: dar.ursprungCent,
      sollzins: bp(200),
      anfangstilgung: bp(200),
      zinsbindungJahre: 10,
    });
    expect(plan.monatsrate).toBe(33_333);
    x = monate(x, 120);
    const rest = x.darlehen.L1?.restschuldCent ?? 0;
    expect(rest).toBe(plan.plan[119]?.restschuld);
    expect(Math.abs(rest - eur(77_880))).toBeLessThanOrEqual(eur(1));
  });

  it('Kaufnebenkosten: 189.000 € bei 5,5 % GrESt und 2 % Notar ergeben 10.395 € und 3.780 €', () => {
    const k = kaufnebenkosten({
      kaufpreis: eur(189_000),
      bundesland: 'HB',
      maklerSatz: null,
      notarSatz: bp(200),
    });
    expect(k.grest.wert).toBe(eur(10_395));
    expect(k.notarGrundbuch.wert).toBe(eur(3_780));
  });

  it('Letzte Rate = Restschuld + Zins: die Restschuld wird nie negativ (Property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 1_000_00, max: 50_000_00 }),
        fc.integer({ min: 100, max: 800 }),
        (betrag, tilg) => {
          const s0 = start();
          const dar: Darlehen = {
            id: 'L1',
            bankId: 'B1',
            dealId: 'D1',
            objektId: 'O1',
            ursprungCent: cents(betrag),
            restschuldCent: cents(betrag),
            sollzinsBp: bp(300),
            anfTilgungBp: bp(tilg),
            rateCent: cents(Math.round((betrag * (300 + tilg)) / 120_000)),
            bindungEnde: (s0.uhr.monat + 120) as MonthIndex,
            auszahlung: (s0.uhr.monat - 1) as MonthIndex,
            status: 'AUSGEZAHLT',
          };
          let x: Spielstand = { ...s0, darlehen: { L1: dar } };
          for (let i = 0; i < 40; i++) {
            x = monatsSchritt(x, WELT);
            const r = x.darlehen.L1?.restschuldCent ?? 0;
            expect(r).toBeGreaterThanOrEqual(0);
            expect(r).toBeLessThanOrEqual(betrag);
          }
        },
      ),
      { numRuns: 10 },
    );
  });
});
