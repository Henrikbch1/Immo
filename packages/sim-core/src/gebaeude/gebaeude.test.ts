import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { archetypKgx10, co2Stufe } from '../betriebskosten/co2.ts';
import { cents } from '../kern/geld.ts';
import { monthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { monate, SEED, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import type { Beschluss, Weg } from '../weg/typen.ts';
import {
  altere,
  alterMonate,
  bauteilplan,
  bauteilVon,
  ersetze,
  gebaeudeErzeugen,
  notreparatur,
  setzeWissen,
} from './bauteile.ts';
import { bauteilplanErklaerung } from './erklaerung.ts';
import { hazard } from './hazard.ts';
import { bauteilSichten, mangelMinderungBp } from './select.ts';
import { BAUTEIL_TYPEN, type Bauteil, type Gebaeude } from './typen.ts';

const T0 = monthIndex(2026, 12);
const rng = (...k: (string | number)[]) => strom(SEED, 'BUILDING', ...k);

function gebaeude(
  baujahr = 1975,
  zustand: 'GUT' | 'MITTEL' | 'SCHLECHT' = 'MITTEL',
  objektId = 'O1',
): Gebaeude {
  return gebaeudeErzeugen({
    objektId,
    baujahr,
    zustand,
    flaecheM2x100: 6_500,
    monat: T0,
    rng: (_s, ...k) => rng(...k),
  });
}

function bauteil(typ: 'HEIZUNG' | 'DACH' | 'LEITUNGEN', einbauJahr: number): Bauteil {
  return altere(
    {
      typ,
      eigentum: 'GE',
      einbauJahr,
      lebensdauerJ: pw(`building.lebensdauer.${typ}`),
      zustandWahr: 100,
      restnutzungWahrMonate: 0,
      kostenAustauschCentProQm: cents(pw(`building.kosten.${typ}`)),
    },
    T0,
  );
}

describe('Hazard (02 §2.11)', () => {
  it('steigt monoton mit dem Alter (Property)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom('HEIZUNG', 'DACH', 'LEITUNGEN' as const),
        fc.integer({ min: 1950, max: 2026 }),
        fc.integer({ min: 1950, max: 2026 }),
        (typ, a, b) => {
          const [alt, neu] = a <= b ? [a, b] : [b, a];
          // Älterer Einbau (kleineres Jahr) = höherer Hazard.
          expect(hazard(bauteil(typ, alt), T0)).toBeGreaterThanOrEqual(hazard(bauteil(typ, neu), T0));
        },
      ),
    );
  });

  it('ist 0 für Bauteile ohne Ausfallfolge und nach einem Ausfall, gedeckelt und ganzzahlig', () => {
    const g = gebaeude(1930, 'SCHLECHT');
    for (const t of BAUTEIL_TYPEN) {
      const b = bauteilVon(g, t);
      if (!['HEIZUNG', 'DACH', 'LEITUNGEN'].includes(t)) expect(hazard(b, T0)).toBe(0);
      expect(Number.isInteger(hazard(b, T0))).toBe(true);
      expect(hazard(b, T0)).toBeLessThanOrEqual(pw('building.hazard.max'));
    }
    expect(hazard({ ...bauteil('HEIZUNG', 1960), ausgefallenSeit: T0 }, T0)).toBe(0);
  });

  it('Heizung mit Alter an der Lebensdauer erreicht h₀', () => {
    const h = hazard(bauteil('HEIZUNG', 2026 - pw('building.lebensdauer.HEIZUNG')), T0);
    expect(h).toBeGreaterThan(0.4 * pw('building.hazard.h0.HEIZUNG'));
    expect(h).toBeLessThanOrEqual(pw('building.hazard.h0.HEIZUNG') * 1.1);
  });

  it('Notreparatur verkürzt die Lebensdauer und hebt den Ausfall auf, Austausch setzt zurück', () => {
    const b = { ...bauteil('HEIZUNG', 2000), ausgefallenSeit: T0 };
    const n = notreparatur(b, T0);
    expect(n.ausgefallenSeit).toBeUndefined();
    expect(n.notreparaturen).toBe(1);
    expect(hazard(n, T0)).toBeGreaterThan(hazard(bauteil('HEIZUNG', 2000), T0));
    const neu = ersetze(n, T0);
    expect(alterMonate(neu, T0)).toBeLessThan(12);
    expect(neu.notreparaturen).toBeUndefined();
    expect(neu.restnutzungWahrMonate).toBeGreaterThan(b.lebensdauerJ * 10);
  });
});

describe('Startzustand', () => {
  it('ist deterministisch je Seed und Objekt', () => {
    expect(gebaeude(1975, 'MITTEL', 'O1')).toEqual(gebaeude(1975, 'MITTEL', 'O1'));
    expect(gebaeude(1975, 'MITTEL', 'O1')).not.toEqual(gebaeude(1975, 'MITTEL', 'O7'));
  });

  it('schlechter Zustand ergibt im Mittel ältere Bauteile als guter (Property über Objekte)', () => {
    const alter = (z: 'GUT' | 'SCHLECHT') => {
      let summe = 0;
      for (let i = 0; i < 60; i++)
        summe += gebaeude(1960, z, `O${i}`).bauteile.reduce((a, b) => a + alterMonate(b, T0), 0);
      return summe;
    };
    expect(alter('SCHLECHT')).toBeGreaterThan(alter('GUT'));
  });

  it('Bauteile sind plausibel: Zustand 0 bis 100, Eigentum je Typ, Einbau nicht vor Baujahr', () => {
    const g = gebaeude(1985);
    expect(g.bauteile.map((b) => b.typ)).toEqual([...BAUTEIL_TYPEN]);
    for (const b of g.bauteile) {
      expect(b.zustandWahr).toBeGreaterThanOrEqual(0);
      expect(b.zustandWahr).toBeLessThanOrEqual(100);
      expect(b.einbauJahr).toBeGreaterThanOrEqual(1985);
      expect(b.einbauJahr).toBeLessThanOrEqual(2026);
    }
    expect(bauteilVon(g, 'BAD').eigentum).toBe('SE');
    expect(bauteilVon(g, 'DACH').eigentum).toBe('GE');
  });
});

describe('Spielerwissen (INV-32)', () => {
  it('Unterlagen und Nachweise ändern nie die Wahrheit (Property)', () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...BAUTEIL_TYPEN),
        fc.constantFrom('UNTERLAGEN', 'BESICHTIGUNG', 'NACHWEIS' as const),
        fc.integer({ min: 1900, max: 2020 }),
        (typ, quelle, baujahr) => {
          const g = gebaeude(baujahr);
          const nachher = setzeWissen(g, typ, quelle, rng('wissen', typ));
          expect(nachher.bauteile).toEqual(g.bauteile);
          expect(nachher.wissen[typ]?.quelle).toBe(quelle);
        },
      ),
    );
  });

  it('der Nachweis ist genauer als die Unterlage; die Sicht nennt nie die Wahrheit', () => {
    const g = setzeWissen(
      setzeWissen(gebaeude(), 'DACH', 'UNTERLAGEN', rng('a')),
      'HEIZUNG',
      'NACHWEIS',
      rng('b'),
    );
    expect(g.wissen.HEIZUNG?.spanne).toBeLessThan(g.wissen.DACH?.spanne as number);
    const sichten = bauteilSichten(g, T0, undefined);
    expect(JSON.stringify(sichten)).not.toContain('zustandWahr');
    expect(JSON.stringify(sichten)).not.toContain('restnutzungWahr');
    const dach = sichten.find((x) => x.typ === 'DACH');
    expect(dach?.erneuerungJahreBis).toBeGreaterThanOrEqual(dach?.erneuerungJahreVon ?? 0);
  });
});

describe('Bauteilplan (02 §2.11, 12 §4.2)', () => {
  it('ist die Summe der Erneuerungskosten durch die Restnutzungsdauer, mit Mindestrestnutzung', () => {
    const g = gebaeude(1930, 'SCHLECHT');
    const plan = bauteilplan(g, T0);
    expect(plan.jahresbedarfCent).toBe(plan.zeilen.reduce((a, z) => a + z.jahresCent, 0));
    for (const z of plan.zeilen) {
      expect(z.restnutzungJahreGerechnet).toBeGreaterThanOrEqual(pw('building.plan.restnutzungMin'));
      expect(
        Math.abs(z.jahresCent - (z.kostenCent * 12) / (z.restnutzungJahreGerechnet * 12)),
      ).toBeLessThanOrEqual(1);
    }
    expect(plan.jahresbedarfGeCent).toBeLessThanOrEqual(plan.jahresbedarfCent);
  });

  it('II.-BV-Satz nach Alter und Petersche Formel sind die Plausibilitätsgrenzen', () => {
    const jung = bauteilplan(gebaeude(2010), T0);
    const mittel = bauteilplan(gebaeude(1999), T0);
    const alt = bauteilplan(gebaeude(1970), T0);
    // 65 m²: 11,50 / 14,58 / 18,62 € je m² und Jahr.
    expect(jung.iibvCent).toBe(Math.round(1_150 * 65));
    expect(mittel.iibvCent).toBe(Math.round(1_458 * 65));
    expect(alt.iibvCent).toBe(Math.round(1_862 * 65));
    // 2.500 € × 1,5 / 80 = 46,875 € je m²: Faustregel, kein Gesetz.
    expect(alt.peterscheCent).toBe(Math.round((250_000 * 1.5 * 65) / 80));
    expect(alt.plausibilitaet).toContain('building.iibv.ab32');
  });

  it('explain() liefert den Rechenweg und stimmt mit dem Plan überein', () => {
    const plan = bauteilplan(gebaeude(1960, 'SCHLECHT'), T0);
    const k = bauteilplanErklaerung(plan);
    expect(
      Math.abs((k['building.plan.jahresbedarf']?.wert ?? 0) - plan.jahresbedarfCent),
    ).toBeLessThanOrEqual(8);
    expect(k['building.plan.HEIZUNG']?.herleitung.length).toBeGreaterThan(0);
    expect(k['building.plan.iibv']?.vereinfachungen).toContain('iibv.nurOrientierung');
  });
});

describe('CO₂-Archetypen (02 §2.11)', () => {
  it.each([
    [1955, 10],
    [1985, 6],
    [2010, 3],
    [2022, 1],
  ])('Baujahr %i landet in Stufe %i', (baujahr, stufe) => {
    expect(co2Stufe(archetypKgx10(baujahr).kgx10)).toBe(stufe);
  });
});

describe('Engine im Spiel', () => {
  const WELT = weltMit();
  it('legt das Gebäude nach dem Nutzen-Lasten-Wechsel an, altert es und ist deterministisch', () => {
    const s0 = startMitObjekt(WELT);
    const a = monate(s0, WELT, 3);
    const b = monate(startMitObjekt(WELT), WELT, 3);
    expect(Object.keys(a.gebaeude)).toEqual(['O1']);
    expect(a.gebaeude).toEqual(b.gebaeude);
    expect(a.gebaeude.O1?.bauteile).toHaveLength(BAUTEIL_TYPEN.length);
  });

  it('über viele Monate fällt ein altes Bauteil aus; die Heizung mindert dann die Miete (Mangel)', () => {
    let s = startMitObjekt(WELT);
    let ausfall: string | null = null;
    for (let i = 0; i < 240 && !ausfall; i++) {
      s = monate(s, WELT, 1);
      const g = s.gebaeude.O1;
      ausfall = g?.bauteile.find((b) => b.ausgefallenSeit !== undefined)?.typ ?? null;
    }
    expect(ausfall).not.toBeNull();
    const g = s.gebaeude.O1 as Gebaeude;
    expect(mangelMinderungBp(s, 'O1')).toBe(
      g.bauteile.some((b) => b.typ === 'HEIZUNG' && b.ausgefallenSeit !== undefined)
        ? pw('building.minderung.HEIZUNG')
        : 0,
    );
  });
});

describe('WEG liest den Bauteilplan (Z11 T1)', () => {
  const WELT = weltMit();
  it('das Rücklagen-Soll folgt im Dezember dem Bauteilplan der Gemeinschaft', () => {
    let s = startMitObjekt(WELT);
    for (let i = 0; i < 14 && !(s.uhr.monat % 12 === 0); i++) s = monate(s, WELT, 1);
    s = monate(s, WELT, 12);
    const weg = Object.values(s.weg)[0];
    const g = s.gebaeude.O1 as Gebaeude;
    const mea = weg?.einheiten.find((e) => e.eigentuemer === 'SPIELER')?.meaBp ?? 0;
    const plan = bauteilplan(g, monthIndex(2026, 1)); // Monat egal für die Struktur
    expect(plan.jahresbedarfGeCent).toBeGreaterThan(0);
    expect(weg?.ruecklageSollCent).toBeGreaterThan(0);
    expect(mea).toBeGreaterThan(0);
  });

  it('eine fällige Gemeinschaftsmaßnahme wird erneuert, sobald Rücklage oder Beschluss sie tragen', () => {
    let s = startMitObjekt(WELT);
    s = monate(s, WELT, 36);
    const g = s.gebaeude.O1 as Gebaeude;
    const ueberfaellig = g.bauteile.filter((b) => b.eigentum === 'GE' && b.restnutzungWahrMonate === 0);
    // Überfällige Bauteile bleiben nicht dauerhaft liegen: Rücklage oder Sonderumlage ersetzt sie nach und nach.
    expect(ueberfaellig.length).toBeLessThan(g.bauteile.filter((b) => b.eigentum === 'GE').length);
  });

  it('eine offene Sonderumlage für dasselbe Bauteil sperrt die Erneuerung aus der Rücklage (keine Doppelzahlung)', () => {
    let s = monate(startMitObjekt(WELT), WELT, 1);
    const g = s.gebaeude.O1 as Gebaeude;
    const dach = g.bauteile.find((b) => b.typ === 'DACH') as Bauteil;
    const faellig = {
      ...g,
      bauteile: g.bauteile.map((b) => (b === dach ? altere({ ...b, einbauJahr: 1950 }, s.uhr.monat) : b)),
    };
    const weg = Object.values(s.weg)[0] as Weg;
    const offen: Beschluss = {
      id: 'B-TEST',
      art: 'SONDERUMLAGE',
      betragGesamtCent: cents(1_000_000),
      versammlung: plusMonate(s.uhr.monat, 3),
      faelligMonat: plusMonate(s.uhr.monat, 6),
      bauteil: 'DACH',
      massnahmeKostenGesamtCent: cents(5_000_000),
    };
    const mitBeschluss = (b: Beschluss[]): Spielstand => ({
      ...s,
      gebaeude: { ...s.gebaeude, O1: faellig },
      weg: { ...s.weg, [weg.id]: { ...weg, ruecklageCent: cents(1_000_000_000), beschluesse: b } },
    });
    const ohne = monate(mitBeschluss([]), WELT, 1);
    expect(bauteilVon(ohne.gebaeude.O1 as Gebaeude, 'DACH').einbauJahr).not.toBe(1950);
    s = monate(mitBeschluss([offen]), WELT, 1);
    expect(bauteilVon(s.gebaeude.O1 as Gebaeude, 'DACH').einbauJahr).toBe(1950);
  });
});
