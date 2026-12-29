// @vitest-environment jsdom
import { neuesSpiel } from '@immo/sim-core';
import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import { WELT } from '../finanzierung/testHilfe.ts';
import { annahmenSpeicher, standardAnnahmen, useAnnahmen } from './annahmen.ts';

const spiel = (seed: string) => neuesSpiel({ profilId: 'S1', seed, welt: WELT });
const S = spiel('00112233445566778899aabbccddeeff');

beforeEach(() => annahmenSpeicher.vergiss());

describe('Deine Annahmen', () => {
  it('gelten beim nächsten Öffnen weiter, aber nicht in einem anderen Spiel', () => {
    const a = renderHook(() => useAnnahmen(S, WELT));
    expect(a.result.current.text).toEqual(standardAnnahmen(S, WELT));
    expect(a.result.current.geaendert).toBe(false);
    act(() => a.result.current.setze('zins', '4,8'));
    a.unmount();
    const b = renderHook(() => useAnnahmen(S, WELT));
    expect(b.result.current.text.zins).toBe('4,8');
    expect(b.result.current.geaendert).toBe(true);
    const andere = spiel('ffeeddccbbaa99887766554433221100');
    const c = renderHook(() => useAnnahmen(andere, WELT));
    expect(c.result.current.text).toEqual(standardAnnahmen(andere, WELT));
  });

  it('ein halb getippter Wert steht im Feld, wird aber nicht gespeichert', () => {
    const a = renderHook(() => useAnnahmen(S, WELT));
    act(() => a.result.current.setze('zins', '4,8'));
    act(() => a.result.current.setze('zins', ''));
    expect(a.result.current.text.zins).toBe('');
    expect(annahmenSpeicher.lese().werte.zins).toBe('4,8');
    act(() => a.result.current.setze('zins', '5'));
    expect(a.result.current.text.zins).toBe('5');
    act(() => a.result.current.zuruecksetzen());
    expect(a.result.current.text).toEqual(standardAnnahmen(S, WELT));
  });
});
