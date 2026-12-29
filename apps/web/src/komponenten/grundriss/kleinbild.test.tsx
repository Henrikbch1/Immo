// @vitest-environment jsdom
import { aktiveAngebotIds, neuesSpiel, objektBild, planAuftrag, zimmerVon } from '@immo/sim-core';
import { act, render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { WELT } from '../../seiten/finanzierung/testHilfe.ts';
import { KleinerPlan } from './KleinerPlan.tsx';
import { kleinbildAus } from './kleinbild.ts';

const S = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: WELT });
const ALLE = WELT.regionen.flatMap((r) => aktiveAngebotIds(S, r.id)).flatMap((id) => S.angebote[id] ?? []);
const wohnung = ALLE.find((a) => !a.expose.einheiten) as (typeof ALLE)[number];
const haus = ALLE.find((a) => a.expose.einheiten) as (typeof ALLE)[number];

describe('Kleine Zeichnung für Listen (Z28 T7)', () => {
  it('Wohnung: dieselben Zimmer und Fenster wie der große Grundriss, quadratischer Ausschnitt', () => {
    const p = planAuftrag(S.meta.seed, wohnung);
    if (p.art !== 'ETW') throw new Error('Wohnung erwartet');
    const { grundriss: g } = objektBild(p.auftrag);
    const b = kleinbildAus(S.meta.seed, wohnung);
    expect(b.text).toBe(`${zimmerVon(g).length}\u00a0Zimmer`);
    expect(b.glas.match(/M/g)).toHaveLength(g.fenster.length);
    const [, , breite, hoehe] = b.viewBox.split(' ');
    expect(breite).toBe(hoehe);
  });

  it('Haus: Geschosse als Text, je Wohnung Fenster zur Straße', () => {
    const b = kleinbildAus(S.meta.seed, haus);
    expect(b.text).toMatch(/^\d+\u00a0Geschosse?$/);
    expect(b.offen.match(/Z/g)?.length).toBeGreaterThan(haus.expose.einheiten?.length ?? 0);
  });

  it('zeichnet erst, wenn Ruhe ist, und beim zweiten Mal sofort', () => {
    vi.useFakeTimers();
    const erst = render(<KleinerPlan seed={S.meta.seed} angebot={wohnung} />);
    expect(erst.container.querySelector('path')).toBeNull();
    act(() => vi.advanceTimersByTime(20));
    expect(erst.container.textContent).toContain('Zimmer');
    const zweit = render(<KleinerPlan seed={S.meta.seed} angebot={wohnung} />);
    expect(zweit.container.querySelector('path')).not.toBeNull();
    vi.useRealTimers();
  });
});
