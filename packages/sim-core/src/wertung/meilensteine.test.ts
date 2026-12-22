import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import type { Objekt } from '../bestand/typen.ts';
import { sichtWahr } from '../bewertung/sichten.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { bekannteMaengel } from '../maengel/select.ts';
import { pw } from '../parameter/parameter.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, reichesSpiel, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { regionStatisch } from '../welt/typen.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { meilensteineErfuellt, meilensteinStand, neueMeilensteine } from './meilensteine.ts';
import { fuehreMusterAktionAus, type MusterAktion } from './musterloesung.ts';
import { marktwertSumme, nettovermoegenBand, restschuldSumme } from './nettovermoegen.ts';

const WELT = weltMit(MPB_GILT);

const KAUF: MusterAktion[] = [
  { aktion: 'HAUSHALT_BESTAETIGEN' },
  { aktion: 'ANGEBOT_WAEHLEN' },
  { aktion: 'BESICHTIGEN' },
  { aktion: 'UNTERLAGEN_ANFORDERN' },
  { aktion: 'KAUFANGEBOT' },
  { aktion: 'KREDIT_ANFRAGEN', beleihungBp: 5_000, zinsbindungJahre: 10, tilgungBp: 200 },
  { aktion: 'WARTEN', bis: 'KREDITANTWORT', hoechstensMonate: 6 },
  { aktion: 'KREDIT_ANNEHMEN' },
  { aktion: 'WARTEN', bis: 'NOTARTERMIN', hoechstensMonate: 8 },
  { aktion: 'BEURKUNDEN' },
  { aktion: 'WARTEN', bis: 'UEBERGABE', hoechstensMonate: 8 },
];

function lauf(s: Spielstand, skript: readonly MusterAktion[]): Spielstand {
  let x = s;
  for (const a of skript) x = fuehreMusterAktionAus(x, WELT, a).stand;
  return x;
}

let kaufCache: Spielstand | undefined;
function gekauft(): Spielstand {
  kaufCache ??= monate(lauf(reichesSpiel(WELT), KAUF), WELT, 1);
  return kaufCache;
}

describe('Meilensteine (02 §2.18)', () => {
  it('Kauf nach Prüfung: M1 und M2 sind im Monat erreicht und bleiben stehen (idempotent)', () => {
    const s = gekauft();
    const stand = meilensteinStand(s);
    expect(stand.M1).not.toBe('OFFEN');
    expect(stand.M2).not.toBe('OFFEN');
    expect(stand.M4).toBe('OFFEN');
    expect(neueMeilensteine(s, WELT)).toEqual([]);
    const weiter = monate(s, WELT, 2);
    expect(meilensteinStand(weiter).M2).toEqual(stand.M2);
    expect(pruefeInvarianten(weiter)).toEqual([]);
  });

  it('ohne Prüfschritte kein M2 (Kauf ohne Besichtigung und Unterlagen)', () => {
    const s = startMitObjekt(WELT);
    expect(meilensteineErfuellt(s, WELT).has('M2')).toBe(false);
  });

  it('ein alter Stand ohne Wertung liest sich als alles offen', () => {
    const s = reichesSpiel(WELT);
    expect(s.wertung).toBeUndefined();
    expect(Object.values(meilensteinStand(s)).every((x) => x === 'OFFEN')).toBe(true);
  });

  it('M4 und M6 zählen Wohneinheiten im Bestand', () => {
    const s = startMitObjekt(WELT);
    const e1 = Object.values(s.einheiten)[0];
    if (!e1) throw new Error('keine Einheit');
    const einheiten = { ...s.einheiten };
    for (let i = 2; i <= pw('wertung.m6.einheiten'); i++) einheiten[`E${i}`] = { ...e1, id: `E${i}` };
    const x = { ...s, einheiten };
    const m = meilensteineErfuellt(x, WELT);
    expect(m.has('M4')).toBe(true);
    expect(m.has('M6')).toBe(true);
  });

  it('M10: ein Objekt, dessen Darlehen getilgt ist, gilt als entschuldet', () => {
    const s = standMitDarlehen(WELT, 12);
    expect(meilensteineErfuellt(s, WELT).has('M10')).toBe(false);
    const d = s.darlehen.L1;
    if (!d) throw new Error('kein Darlehen');
    const x = { ...s, darlehen: { ...s.darlehen, L1: { ...d, restschuldCent: cents(0) } } };
    expect(meilensteineErfuellt(x, WELT).has('M10')).toBe(true);
  });

  it('M12: ein Anschluss mit höherer Rate ohne Lauf-Ende gilt als überstandene Krise', () => {
    const s = standMitDarlehen(WELT, 12);
    const n = {
      id: 'ANSCHLUSS_WIRKT-L1',
      code: 'ANSCHLUSS_WIRKT' as const,
      monat: s.uhr.monat,
      params: { darlehenId: 'L1', rateAltCent: 70_000, rateNeuCent: 95_000 },
      gelesen: false,
      stoppt: false,
      status: 'INFO' as const,
    };
    const x = { ...s, posteingang: { ...s.posteingang, [n.id]: n } };
    expect(meilensteineErfuellt(x, WELT).has('M12')).toBe(true);
    const ende = {
      ...x,
      posteingang: { ...x.posteingang, E: { ...n, id: 'E', code: 'KRISE_ENDE' as const, params: {} } },
    };
    expect(meilensteineErfuellt(ende, WELT).has('M12')).toBe(false);
  });

  it('M8 und M14 folgen den Schwellen aus der Registry (Modellwert, nicht Wissen)', () => {
    const s = gekauft();
    const m = meilensteineErfuellt(s, WELT);
    expect(m.has('M8')).toBe(marktwertSumme(s, WELT) >= pw('wertung.m8.bestand'));
    expect(m.has('M14')).toBe(
      nettovermoegenBand(s, WELT).nominal.mitteCent >= pw('wertung.m14.nettovermoegen'),
    );
  });
});

describe('Anti-Manipulation (INV-16)', () => {
  it('ein Gutachten ändert den wahren Wert nicht und bringt weder Vermögen noch Meilensteine', () => {
    const s = startMitObjekt(WELT);
    const x = tue(s, WELT, { typ: 'gutachtenBeauftragen', objektId: 'O1' });
    const y = monate(x, WELT, 3);
    const ohne = monate(s, WELT, 3);
    const statisch = regionStatisch(WELT, 'R01');
    expect(sichtWahr(y, statisch, 'O1')).toBe(sichtWahr(ohne, statisch, 'O1'));
    // ZF: Das Vermögen rechnet mit den bekannten Mängeln. Deckt das Gutachten einen auf, sinkt es um dessen Kosten, nie mehr.
    const honorar = s.konten.giroCent - x.konten.giroCent;
    const gefunden = bekannteMaengel(y.objekte.O1 as Objekt).reduce((a, m) => a + m.kostenCent, 0);
    expect(bekannteMaengel(ohne.objekte.O1 as Objekt)).toEqual([]);
    expect(gefunden).toBeGreaterThan(0);
    expect(nettovermoegenBand(y, WELT).nominal.mitteCent + honorar + gefunden).toBe(
      nettovermoegenBand(ohne, WELT).nominal.mitteCent,
    );
    const vorher = meilensteineErfuellt(ohne, WELT);
    expect([...meilensteineErfuellt(y, WELT)].every((id) => vorher.has(id))).toBe(true);
  });

  it('Property: Informationsaktionen bringen keinen Meilenstein', () => {
    const start = reichesSpiel(WELT);
    const angebote = Object.keys(start.angebote).sort().slice(0, 4);
    const vorher = [...meilensteineErfuellt(start, WELT)];
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            typ: fc.constantFrom('besichtigungBuchen', 'unterlagenAnfordern', 'merken'),
            i: fc.nat(angebote.length - 1),
          }),
          { maxLength: 6 },
        ),
        (folge) => {
          let x = start;
          for (const f of folge) {
            const angebotId = angebote[f.i] as string;
            const daten = { typ: f.typ, angebotId } as const;
            try {
              x = tue(x, WELT, daten);
            } catch {
              // ungültiger Befehl (z. B. doppelt gemerkt): zählt nicht
            }
          }
          expect([...meilensteineErfuellt(x, WELT)].filter((m) => m !== 'M1')).toEqual(
            vorher.filter((m) => m !== 'M1'),
          );
        },
      ),
      { numRuns: 25 },
    );
  });
});

describe('Nettovermögen (01 §9)', () => {
  it('gleich Giro plus Marktwerte minus Restschulden; Treuhand zählt nie (INV-24)', () => {
    const s = standMitDarlehen(WELT, 12);
    const n = nettovermoegenBand(s, WELT);
    expect(n.nominal.mitteCent).toBe(s.konten.giroCent + marktwertSumme(s, WELT) - restschuldSumme(s));
    expect(n.explain.wert).toBe(n.nominal.mitteCent);
    expect(n.nominal.vonCent).toBeLessThanOrEqual(n.nominal.mitteCent);
    expect(n.nominal.bisCent).toBeGreaterThanOrEqual(n.nominal.mitteCent);
    const mitKaution = { ...s, konten: { ...s.konten, treuhand: { MV1: 300_000 } } };
    expect(nettovermoegenBand(mitKaution, WELT).nominal).toEqual(n.nominal);
  });

  it('reale Sicht über den Verbraucherpreisindex des Spiels', () => {
    const s = standMitDarlehen(WELT, 12);
    const makro = s.makro;
    if (!makro) throw new Error('kein Makro');
    const x = { ...s, makro: { ...makro, vpiIdx: 1_250_000 } };
    const n = nettovermoegenBand(x, WELT);
    expect(n.real.mitteCent).toBe(Math.round((n.nominal.mitteCent * 4) / 5));
  });

  it('Property: Summe stimmt für beliebige Giro- und Treuhandstände', () => {
    const s = standMitDarlehen(WELT, 6);
    fc.assert(
      fc.property(fc.integer({ min: -5_000_000, max: 50_000_000 }), fc.nat(1_000_000), (giro, treu) => {
        const x = { ...s, konten: { giroCent: giro, treuhand: { MV9: treu } } };
        expect(nettovermoegenBand(x, WELT).nominal.mitteCent).toBe(
          giro + marktwertSumme(x, WELT) - restschuldSumme(x),
        );
      }),
      { numRuns: 30 },
    );
  });

  it('A14 ist reproduzierbar: gleicher Lauf, gleicher Hash', () => {
    const a = monate(gekauft(), WELT, 1);
    const b = monate(gekauft(), WELT, 1);
    expect(spielstandHash(a)).toBe(spielstandHash(b));
    expect(a.wertung?.meilensteine.M2).toBeLessThan(a.uhr.monat as MonthIndex);
  });
});
