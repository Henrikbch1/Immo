/** Bauteil des Mangels `GEWERK` (ZR): Verteilung nach Registry, Preise bleiben unberührt. */
import { describe, expect, it } from 'vitest';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { angebotParameter } from './parameter.ts';
import type { Angebot } from './typen.ts';

const P = angebotParameter();
const wohnungen = vieleAngebote(6_000).filter((a) => a.objektart === 'ETW');
const haeuser = vieleAngebote(6_000, { mfhAnteilBp: 10_000 });

function anteile(liste: readonly Angebot[]): Record<string, number> {
  const zahl: Record<string, number> = {};
  let n = 0;
  for (const a of liste)
    for (const m of a.wahr.maengel)
      if (m.code === 'GEWERK') {
        zahl[m.bauteil ?? 'OHNE'] = (zahl[m.bauteil ?? 'OHNE'] ?? 0) + 1;
        n += 1;
      }
  return Object.fromEntries(Object.entries(zahl).map(([k, v]) => [k, (v / n) * 10_000]));
}

describe('Bauteil des Gewerks', () => {
  it.each([
    ['Wohnung', wohnungen, P.gewerkEtwBp],
    ['Mehrfamilienhaus', haeuser, P.gewerkMfhBp],
  ] as const)('%s: jedes erlaubte Bauteil kommt vor, Anteile auf 3 Punkte genau', (_n, liste, soll) => {
    expect(liste.length).toBeGreaterThan(3_000);
    const ist = anteile(liste);
    expect(Object.keys(ist).sort()).toEqual(Object.keys(soll).sort());
    for (const [b, bp] of Object.entries(soll)) expect(Math.abs((ist[b] ?? 0) - bp)).toBeLessThan(300);
  });

  it('das Bauteil ändert weder Preis noch Häufigkeit noch Kosten', () => {
    const nur = vieleAngebote(1_000, { gewerkEtwBp: { HEIZUNG: 10_000, ELEKTRIK: 0 } });
    const kern = (a: Angebot) => [a.id, a.preisCent, a.wahr.maengel.map((m) => [m.code, m.kostenCent])];
    expect(nur.map(kern)).toEqual(vieleAngebote(1_000).map(kern));
  });
});
