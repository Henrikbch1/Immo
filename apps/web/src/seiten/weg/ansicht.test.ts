import {
  BETRKV_KATALOG,
  KOSTENARTEN,
  monthIndex,
  naechsterVersammlungsMonat,
  type Spielstand,
  type Weg,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { imJanuar } from '../abrechnung/testHilfe.ts';
import { wegAnsicht } from './ansicht.ts';
import { mitAntrag } from './testHilfe.ts';
import { grundText } from './texte.ts';

describe('WEG-Ansicht', () => {
  it('jede Kostenart des Katalogs hat eine Begründung (AK-S25-1)', () => {
    for (const art of KOSTENARTEN) {
      const t = grundText(BETRKV_KATALOG[art].grund);
      expect(t, art).toBeTruthy();
      expect(t, art).not.toMatch(/[–—]| · /);
    }
  });

  it('ohne Objekt oder ohne Gemeinschaft keine Ansicht', () => {
    const s = imJanuar();
    expect(wegAnsicht(s, 'O9')).toBeNull();
    expect(wegAnsicht({ ...s, weg: {} }, 'O1')).toBeNull();
  });

  it('Hausgeld: Summe der Positionen, umlagefähig und nicht umlagefähig ergeben das Hausgeld', () => {
    const a = wegAnsicht(imJanuar(), 'O1');
    const h = a?.hausgeld;
    expect(h?.zeilen.length).toBeGreaterThan(8);
    expect(h?.zeilen.reduce((x, z) => x + z.monatCent, 0)).toBe(h?.summeCent);
    expect((h?.umlagefaehigCent ?? 0) + (h?.nichtUmlagefaehigCent ?? 0)).toBe(h?.summeCent);
    for (const z of h?.zeilen ?? []) {
      expect(z.grund, z.art).not.toBe('');
      expect(z.umlagefaehig, z.art).toBe(BETRKV_KATALOG[z.art].umlagefaehig);
    }
    expect(h?.zeilen.find((z) => z.art === 'RUECKLAGE')?.umlagefaehig).toBe(false);
    expect(h?.zeilen.find((z) => z.art === 'WASSER')?.nummer).toBe('Nr. 2 BetrKV');
  });

  it('Rücklage gesamt und anteilig, der Anteil folgt dem Miteigentumsanteil', () => {
    const s = imJanuar();
    const weg = Object.values(s.weg)[0] as Weg;
    const a = wegAnsicht(s, 'O1');
    expect(a?.ruecklage.gesamtCent).toBe(weg.ruecklageCent);
    const mea = weg.einheiten.find((e) => e.eigentuemer === 'SPIELER')?.meaBp ?? 0;
    expect(a?.ruecklage.anteilCent).toBe(Math.round((weg.ruecklageCent * mea) / 10_000));
    expect(a?.ruecklage.anteilCent).toBeLessThan(a?.ruecklage.gesamtCent ?? 0);
    expect(a?.plan.reduce((x, p) => x + p.anteilCent, 0)).toBe(a?.hausgeld.summeCent);
  });

  it('Versammlung: nächster Termin im Quartal der WEG, Tagesordnung mit Jahresabrechnung', () => {
    const s = imJanuar();
    const weg = Object.values(s.weg)[0] as Weg;
    const m = naechsterVersammlungsMonat(weg, s.uhr.monat);
    expect(m).toBeGreaterThanOrEqual(s.uhr.monat);
    expect(m - s.uhr.monat).toBeLessThanOrEqual(12);
    const a = wegAnsicht(s, 'O1');
    expect(a?.versammlung.tagesordnung[0]).toBe('Jahresabrechnung 2027 der Gemeinschaft');
    expect(a?.versammlung.offen).toEqual([]);
    expect(a?.abrechnungsJahre).toContain(2027);
  });

  it('offener Antrag: Folgen sichtbar, kein Ergebnis (INV-09); nach der Versammlung in der Sammlung', () => {
    const { s, weg } = mitAntrag();
    const a = wegAnsicht(s, 'O1');
    const o = a?.versammlung.offen[0];
    expect(o?.anteilCent).toBeGreaterThan(0);
    expect(o?.ruecklageNachCent).toBe(weg.ruecklageCent + weg.ruecklageSollCent);
    expect(o?.stimme).toBeNull();
    expect(a?.versammlung.monat).toBe(o?.versammlung);
    expect(a?.versammlung.tagesordnung.some((t) => t.startsWith('Sonderumlage über'))).toBe(true);
    expect(a?.beschluesse).toEqual([]);
    expect(JSON.stringify(a)).not.toMatch(/ANGENOMMEN|ABGELEHNT|zustimmungBp/);
    const fertig: Spielstand = {
      ...s,
      weg: {
        ...s.weg,
        [weg.id]: {
          ...weg,
          beschluesse: weg.beschluesse.map((b) => ({
            ...b,
            ergebnis: 'ANGENOMMEN' as const,
            zustimmungBp: 6_200 as never,
            spielerStimme: 'ZUSTIMMEN' as const,
          })),
        },
      },
    };
    const b = wegAnsicht(fertig, 'O1');
    expect(b?.versammlung.offen).toEqual([]);
    expect(b?.beschluesse[0]).toMatchObject({
      ergebnisText: 'angenommen',
      stimmeText: 'dafür',
      faelligText: expect.stringMatching(/^fällig im/),
    });
    expect(b?.beschluesse[0]?.zustimmungText).toMatch(/62/);
  });

  it('naechsteVersammlung springt ins Folgejahr, wenn der Termin vorbei ist', () => {
    const weg = { versammlungQuartal: 1, beschluesse: [] } as unknown as Weg;
    expect(naechsterVersammlungsMonat(weg, monthIndex(2028, 1))).toBe(monthIndex(2028, 2));
    expect(naechsterVersammlungsMonat(weg, monthIndex(2028, 3))).toBe(monthIndex(2029, 2));
  });
});
