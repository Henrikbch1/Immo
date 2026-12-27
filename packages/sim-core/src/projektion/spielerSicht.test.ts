import fc from 'fast-check';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { akquiseParameter } from '../akquise/parameter.ts';
import { aktiveAngebotIds } from '../angebote/select.ts';
import { type Angebot, MANGEL_CODES } from '../angebote/typen.ts';
import { anwenden, befehl } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { baueWelt, type RegionStatisch } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { type AngebotSicht, angebotSichten, besteSchaetzung, spielerSicht } from './spielerSicht.ts';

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

function start(): Spielstand {
  return neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
}

/** Ein Spielstand mit laufender Besichtigung (Angebot 1) und abgeschlossener Besichtigung + Unterlagen (Angebot 2). */
function mitWissen(): { s: Spielstand; laufendId: string; geprueftId: string } {
  let s = start();
  const [geprueftId, laufendId] = aktiveAngebotIds(s, 'R01') as [string, string];
  s = anwenden(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: geprueftId }));
  s = anwenden(s, befehl(s, { typ: 'unterlagenAnfordern', angebotId: geprueftId }));
  s = monatsSchritt(monatsSchritt(s, WELT), WELT);
  s = anwenden(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: laufendId }));
  return { s, laufendId, geprueftId };
}

const wahrArb = fc.record({
  flaecheM2x100: fc.integer({ min: 1_000, max: 20_000 }),
  istMieteCent: fc.integer({ min: 0, max: 500_000 }),
  marktmieteCent: fc.integer({ min: 0, max: 500_000 }),
  baujahr: fc.integer({ min: 1850, max: 2026 }),
  zustand: fc.constantFrom('GUT', 'MITTEL', 'SCHLECHT'),
  maengel: fc.array(
    fc.record({
      code: fc.constantFrom(...MANGEL_CODES),
      kostenCent: fc.integer({ min: 0, max: 10_000_000 }),
    }),
    { maxLength: 5 },
  ),
  hausgeldCent: fc.integer({ min: 0, max: 100_000 }),
  mikrolageBp: fc.integer({ min: 5_000, max: 15_000 }),
});
const verkaeuferArb = fc.record({
  motiv: fc.constantFrom('EILIG', 'NORMAL', 'FISHING', 'ERBE'),
  aufschlagBp: fc.integer({ min: -2_000, max: 3_000 }),
});

/** Ersetzt in allen Angeboten die verdeckten Felder (`wahr`, `verkaeufer`). */
function andereWahrheit(s: Spielstand, wahr: unknown, verkaeufer: unknown): Spielstand {
  const angebote: Record<string, Angebot> = {};
  for (const [id, a] of Object.entries(s.angebote)) {
    angebote[id] = { ...a, wahr: wahr as Angebot['wahr'], verkaeufer: verkaeufer as Angebot['verkaeufer'] };
  }
  return { ...s, angebote };
}

describe('Spielersicht ohne Wahrheit (INV-09)', () => {
  it('Typ: AngebotSicht hat weder `wahr` noch `verkaeufer`', () => {
    expectTypeOf<AngebotSicht>().not.toHaveProperty('wahr');
    expectTypeOf<AngebotSicht>().not.toHaveProperty('verkaeufer');
    const sicht = spielerSicht(start(), aktiveAngebotIds(start(), 'R01')[0] as string);
    expect(Object.keys(sicht)).not.toContain('wahr');
    expect(Object.keys(sicht)).not.toContain('verkaeufer');
  });

  it('Zustände, die sich nur in verdeckten Werten unterscheiden, liefern identische Sichten (Property)', () => {
    const { s } = mitWissen();
    const ids = Object.keys(s.angebote);
    const vorher = ids.map((id) => spielerSicht(s, id));
    fc.assert(
      fc.property(wahrArb, verkaeuferArb, (wahr, verkaeufer) => {
        const t = andereWahrheit(s, wahr, verkaeufer);
        expect(ids.map((id) => spielerSicht(t, id))).toEqual(vorher);
        expect(angebotSichten(t, 'R01')).toEqual(angebotSichten(s, 'R01'));
      }),
      { numRuns: 50 },
    );
  });

  it('nichts aufgedeckt: Sicht kommt nur aus Exposé und sichtbaren Feldern', () => {
    const { s, laufendId } = mitWissen();
    const a = s.angebote[laufendId] as Angebot;
    const sicht = spielerSicht(s, laufendId);
    expect(sicht).toMatchObject({
      id: a.id,
      regionId: a.regionId,
      kanal: a.kanal,
      eingestellt: a.eingestellt,
      preisCent: a.preisCent,
      preisschritt: a.preisschritt,
      status: a.status,
      alterMonate: s.uhr.monat - a.eingestellt,
      befunde: {},
    });
    expect(sicht.laufend.map((l) => l.art)).toEqual(['BESICHTIGUNG']);
    expect(sicht.wissen.MIKROLAGE).toEqual({ stufe: 'UNBEKANNT' });
  });
});

describe('Beste Schätzung je Kennzahl', () => {
  it('Exposé-Wert, solange nichts geprüft ist; Wohnfläche und Ist-Miete nie null', () => {
    const { s, laufendId } = mitWissen();
    const sicht = spielerSicht(s, laufendId);
    const a = s.angebote[laufendId] as Angebot;
    expect(besteSchaetzung(sicht, 'WOHNFLAECHE')).toEqual({
      wert: a.expose.flaecheM2x100,
      von: a.expose.flaecheM2x100,
      bis: a.expose.flaecheM2x100,
      stufe: 'ANGABE',
      geschaetzt: true,
    });
    expect(besteSchaetzung(sicht, 'IST_MIETE')?.wert).toBe(a.expose.istMieteCent);
    expect(besteSchaetzung(sicht, 'MIKROLAGE')).toBeNull();
  });

  it('Spanne nach der Besichtigung, geprüfter Wert nach den Unterlagen', () => {
    let s = start();
    const id = aktiveAngebotIds(s, 'R01')[0] as string;
    const a = s.angebote[id] as Angebot;
    s = anwenden(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: id }));
    s = monatsSchritt(s, WELT);
    s = anwenden(s, befehl(s, { typ: 'stelleAnsehen', angebotId: id, stelle: 'FLAECHE' }));
    const nachBesichtigung = besteSchaetzung(spielerSicht(s, id), 'WOHNFLAECHE');
    expect(nachBesichtigung?.stufe).toBe('SCHAETZUNG');
    expect(nachBesichtigung?.geschaetzt).toBe(true);
    expect(nachBesichtigung?.von).toBeLessThanOrEqual(a.wahr.flaecheM2x100);
    expect(nachBesichtigung?.bis).toBeGreaterThanOrEqual(a.wahr.flaecheM2x100);
    s = anwenden(s, befehl(s, { typ: 'unterlagenAnfordern', angebotId: id }));
    for (let i = 0; i < akquiseParameter().dauerUnterlagenMax; i++) s = monatsSchritt(s, WELT);
    expect(besteSchaetzung(spielerSicht(s, id), 'WOHNFLAECHE')).toEqual({
      wert: a.wahr.flaecheM2x100,
      von: a.wahr.flaecheM2x100,
      bis: a.wahr.flaecheM2x100,
      stufe: 'GEPRUEFT',
      geschaetzt: false,
    });
    expect(besteSchaetzung(spielerSicht(s, id), 'IST_MIETE')?.wert).toBe(a.wahr.istMieteCent);
  });

  it('unbekannte Angebots-Id wirft', () => {
    expect(() => spielerSicht(start(), 'A-R01-0-999')).toThrow(RangeError);
  });
});
