import { type AngebotSicht, bp, neuesSpiel, regionSicht, spielerSicht } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { mieteFolge, mieteSatz } from '../expose/Mietvergleich.tsx';
import { WELT } from '../finanzierung/testHilfe.ts';
import { marktListe, mieteAbstandText } from './ansicht.ts';
import { mieteJeM2, mietvergleich } from './mietvergleich.ts';
import { alleZeilen } from './zeilen.ts';

const S = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
const ALLE = alleZeilen(S, WELT);
const sichtZu = (art: 'ETW' | 'MFH') =>
  spielerSicht(S, (ALLE.find((z) => z.art === art) as (typeof ALLE)[number]).id);
const vergleich = (sicht: AngebotSicht) =>
  mietvergleich(sicht, regionSicht(S, WELT, sicht.regionId), WELT, S.uhr.monat);

describe('Miete im Vergleich (ZP2 T5)', () => {
  it('Liste und Exposé nennen denselben Abstand, solange nichts geprüft ist', () => {
    for (const z of ALLE.slice(0, 200)) {
      const v = vergleich(spielerSicht(S, z.id));
      expect(v?.abstandBp ?? null).toBe(z.mieteAbstandBp);
      if (v) expect(v.abstandBp < 0).toBe(v.spielraumCent > 0);
    }
  });

  it('sortiert die Miete am weitesten unter dem Üblichen nach oben', () => {
    const werte = marktListe(ALLE, { sort: 'mieteAbstand' }).map((z) => z.mieteAbstandBp ?? 1e9);
    expect(werte).toEqual([...werte].sort((a, b) => a - b));
    expect(mieteAbstandText(-1712)).toBe('17\u00a0% unter dem Üblichen');
    expect(mieteAbstandText(640)).toBe('6\u00a0% über dem Üblichen');
    expect(mieteAbstandText(-499)).toBeNull();
    expect(mieteAbstandText(null)).toBeNull();
  });

  it('Haus mit leeren Wohnungen: nur die vermietete Fläche zählt', () => {
    const sicht = sichtZu('MFH');
    const [erste, ...rest] = sicht.expose.einheiten ?? [];
    if (!erste) throw new Error('Haus mit Einheiten erwartet');
    const miete = rest.reduce((n, x) => n + x.istMieteCent, 0);
    const expose = {
      ...sicht.expose,
      istMieteCent: miete as typeof sicht.expose.istMieteCent,
      einheiten: [{ ...erste, istMieteCent: 0 as typeof erste.istMieteCent }, ...rest],
    };
    const flaeche = rest.filter((x) => x.istMieteCent > 0).reduce((n, x) => n + x.flaecheM2x100, 0);
    expect(mieteJeM2(expose)).toBe(Math.round((miete * 100) / flaeche));
    expect(mieteJeM2({ ...expose, einheiten: [], istMieteCent: 0 as typeof expose.istMieteCent })).toBe(0);
  });

  it('nach der Prüfung gilt die geprüfte Miete, der Hinweis aufs Exposé entfällt', () => {
    const sicht = sichtZu('ETW');
    const vorher = vergleich(sicht);
    const geprueft: AngebotSicht = {
      ...sicht,
      wissen: {
        ...sicht.wissen,
        IST_MIETE: {
          stufe: 'GEPRUEFT',
          quelle: 'UNTERLAGE',
          wert: sicht.expose.istMieteCent / 2,
          genauigkeitBp: bp(0),
          monat: S.uhr.monat,
        } as AngebotSicht['wissen']['IST_MIETE'],
      },
    };
    const nachher = vergleich(geprueft);
    if (!vorher || !nachher) throw new Error('Vergleich erwartet');
    expect(nachher.abstandBp).toBeLessThan(vorher.abstandBp);
    expect(mieteSatz(vorher, 'Bremen')).toContain('nach Angaben im Exposé');
    expect(mieteSatz(nachher, 'Bremen')).not.toContain('Exposé');
  });

  it('Folge: Luft nach oben nennt die Grenze im laufenden Vertrag, darüber steht das Risiko', () => {
    const v = vergleich(sichtZu('ETW'));
    if (!v) throw new Error('Vergleich erwartet');
    expect([1500, 2000]).toContain(v.kappungBp);
    expect(mieteFolge({ ...v, abstandBp: -1000, spielraumCent: 7_250, kappungBp: 1500 })).toMatch(
      /etwa 73\s€ mehr im Monat.*höchstens 15\s%/,
    );
    expect(mieteFolge({ ...v, abstandBp: 800, spielraumCent: -4_500 })).toMatch(/45\s€ weniger/);
    expect(mieteFolge({ ...v, abstandBp: 100 })).toContain('kein großes Risiko');
  });
});
