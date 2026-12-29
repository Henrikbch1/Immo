import { describe, expect, it } from 'vitest';
import { sichtWahr } from '../bewertung/sichten.ts';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { regionStatisch } from '../welt/typen.ts';
import { marktmieteFuer, mitHeutigerMarktmiete } from './marktmiete.ts';
import type { AngebotWahrheit } from './typen.ts';

const welt = weltMit(MPB_GILT);
const statisch = regionStatisch(welt, 'R01');

describe('Marktmiete im Bestand', () => {
  it('ergibt am Tag des Angebots dieselbe Miete wie das Angebot selbst, für Wohnung und Haus', () => {
    const s = startMitObjekt(welt);
    const region = s.regionen.R01;
    if (!region) throw new Error('Region fehlt');
    const neue = Object.values(s.angebote).filter(
      (a) => a.regionId === 'R01' && a.eingestellt === s.uhr.monat,
    );
    expect(neue.length).toBeGreaterThan(3);
    for (const a of neue) expect(mitHeutigerMarktmiete(statisch, region, a.wahr)).toEqual(a.wahr);
  });

  it('wächst mit den Mieten der Region, bei einem Haus je Wohnung', () => {
    const wahr = {
      flaecheM2x100: 20_000,
      mikrolageBp: 10_000,
      zustand: 'MITTEL',
      einheiten: [{ flaecheM2x100: 8_000 }, { flaecheM2x100: 12_000 }],
    } as unknown as AngebotWahrheit;
    const damals = mitHeutigerMarktmiete(statisch, { mietIdx: 10_000 }, wahr);
    const heute = mitHeutigerMarktmiete(statisch, { mietIdx: 12_500 }, wahr);
    expect(heute.marktmieteCent / damals.marktmieteCent).toBeCloseTo(1.25, 3);
    expect(heute.marktmieteCent).toBe((heute.einheiten ?? []).reduce((n, e) => n + e.marktmieteCent, 0));
    const einzeln = { flaecheM2x100: 8_000, mikrolageBp: 10_000, zustand: 'MITTEL' as const };
    expect(heute.einheiten?.[0]?.marktmieteCent).toBe(marktmieteFuer(statisch, { mietIdx: 12_500 }, einzeln));
  });

  it('der Wert deines Objekts hält mit dem Markt mit, statt auf den Mieten vom Kauf stehen zu bleiben', () => {
    const start = startMitObjekt(welt);
    const spaeter = monate(start, welt, 60);
    const region = spaeter.regionen.R01;
    if (!region) throw new Error('Region fehlt');
    const nurPreise = {
      ...spaeter,
      regionen: { ...spaeter.regionen, R01: { ...region, mietIdx: start.regionen.R01?.mietIdx ?? 0 } },
    };
    expect(region.mietIdx).toBeGreaterThan(start.regionen.R01?.mietIdx ?? 0);
    expect(sichtWahr(spaeter, statisch, 'O1')).toBeGreaterThan(sichtWahr(nurPreise, statisch, 'O1'));
  });
});
