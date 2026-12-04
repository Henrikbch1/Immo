import { type Angebot, aktiveAngebotIds, cents, neuesSpiel, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { tue, WELT } from '../finanzierung/testHilfe.ts';
import { merklisteAnsicht } from './ansicht.ts';

function mitMerkung(): { s: Spielstand; id: string } {
  const s0 = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
  const region = Object.keys(s0.regionen)[0] as string;
  const id = aktiveAngebotIds(s0, region)[0] as string;
  return { s: tue(s0, { typ: 'merken', angebotId: id }), id };
}

function mitPreis(s: Spielstand, id: string, preis: number): Spielstand {
  return {
    ...s,
    angebote: { ...s.angebote, [id]: { ...(s.angebote[id] as Angebot), preisCent: cents(preis) } },
  };
}

describe('merklisteAnsicht', () => {
  it('leer ohne Merkung', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
    expect(merklisteAnsicht(s, WELT)).toEqual([]);
  });

  it('Preisänderung seit dem Merken mit Delta (AK-S16-1)', () => {
    const { s, id } = mitMerkung();
    const alt = s.angebote[id]?.preisCent as number;
    const z0 = merklisteAnsicht(s, WELT)[0];
    expect(z0?.preisText).toMatch(/^Preis unverändert seit dem Merken/);
    const guenstiger = merklisteAnsicht(mitPreis(s, id, alt - 5_000_00), WELT)[0];
    expect(guenstiger?.deltaCent).toBe(-5_000_00);
    expect(guenstiger?.preisText).toMatch(/^Preis gesenkt um 5\.000\s€ seit dem Merken/);
    const teurer = merklisteAnsicht(mitPreis(s, id, alt + 2_000_00), WELT)[0];
    expect(teurer?.preisText).toMatch(/^Preis erhöht um 2\.000\s€/);
  });

  it('verkauftes Angebot bleibt lesbar mit Hinweis und steht nach den verfügbaren', () => {
    const { s, id } = mitMerkung();
    const region = Object.keys(s.regionen)[0] as string;
    const zweite = aktiveAngebotIds(s, region)[1] as string;
    const s2 = tue(s, { typ: 'merken', angebotId: zweite });
    const weg: Spielstand = {
      ...s2,
      angebote: { ...s2.angebote, [id]: { ...(s2.angebote[id] as Angebot), status: 'WEGGEKAUFT' } },
    };
    const z = merklisteAnsicht(weg, WELT);
    expect(z.map((x) => x.status)).toEqual(['VERFUEGBAR', 'WEGGEKAUFT']);
    expect(z[1]?.hinweis).toContain('Ein anderer Käufer');
    expect(z[1]?.statusText).toBe('verkauft');
  });

  it('keine Gedankenstriche in den Texten', () => {
    const { s } = mitMerkung();
    expect(JSON.stringify(merklisteAnsicht(s, WELT))).not.toMatch(/[–—]| · /);
  });
});
