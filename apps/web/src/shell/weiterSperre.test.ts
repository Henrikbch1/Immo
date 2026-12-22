import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mitWeiterSperre, WEITER_SPERRE_MS } from './weiterSperre.ts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

const einzeln = () => ({ zeit: performance.now(), detail: 1 });
const doppelt = () => ({ zeit: performance.now(), detail: 2 });

describe('Sperre nach „Weiter“ (U-11)', () => {
  it('Doppelklick schaltet einen Monat, ein späterer Klick den nächsten', () => {
    const weiter = vi.fn();
    const klick = mitWeiterSperre(weiter);
    klick(einzeln());
    vi.advanceTimersByTime(120);
    klick(doppelt());
    expect(weiter).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(WEITER_SPERRE_MS);
    klick(doppelt());
    expect(weiter).toHaveBeenCalledTimes(2);
  });

  it('bewusste Einzelklicks und die Tastatur warten nach der Rechnung nicht', () => {
    const weiter = vi.fn();
    const klick = mitWeiterSperre(weiter);
    klick(einzeln());
    vi.advanceTimersByTime(5);
    klick(einzeln());
    vi.advanceTimersByTime(5);
    klick({ zeit: performance.now(), detail: 0 });
    expect(weiter).toHaveBeenCalledTimes(3);
  });

  it('ein Klick während einer langen Rechnung verfällt, auch wenn er erst danach ankommt', () => {
    let geklickt = einzeln();
    const weiter = vi.fn(() => {
      vi.advanceTimersByTime(500);
      geklickt = einzeln();
      vi.advanceTimersByTime(1500);
    });
    const klick = mitWeiterSperre(weiter);
    klick(einzeln());
    klick(geklickt);
    vi.advanceTimersByTime(1);
    klick(geklickt);
    expect(weiter).toHaveBeenCalledTimes(1);
  });

  it('wirft „Weiter“, bleibt der Knopf danach bedienbar', () => {
    const weiter = vi.fn().mockImplementationOnce(() => {
      throw new Error('x');
    });
    const klick = mitWeiterSperre(weiter);
    expect(() => klick(einzeln())).toThrow('x');
    vi.advanceTimersByTime(1);
    klick(einzeln());
    expect(weiter).toHaveBeenCalledTimes(2);
  });
});
