import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { mitWeiterSperre, WEITER_SPERRE_MS } from './weiterSperre.ts';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('Sperre nach „Weiter“ (U-11)', () => {
  it('Doppelklick schaltet einen Monat, ein späterer Klick den nächsten', () => {
    const weiter = vi.fn();
    const klick = mitWeiterSperre(weiter);
    klick(performance.now());
    klick(performance.now());
    vi.advanceTimersByTime(120);
    klick(performance.now());
    expect(weiter).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(WEITER_SPERRE_MS);
    klick(performance.now());
    expect(weiter).toHaveBeenCalledTimes(2);
  });

  it('ein Klick während einer langen Rechnung verfällt, auch wenn er erst danach ankommt', () => {
    let geklickt = 0;
    const weiter = vi.fn(() => {
      vi.advanceTimersByTime(500);
      geklickt = performance.now();
      vi.advanceTimersByTime(1500);
    });
    const klick = mitWeiterSperre(weiter);
    klick(performance.now());
    vi.advanceTimersByTime(1);
    klick(geklickt);
    expect(weiter).toHaveBeenCalledTimes(1);
  });

  it('wirft „Weiter“, bleibt der Knopf danach bedienbar', () => {
    const weiter = vi.fn().mockImplementationOnce(() => {
      throw new Error('x');
    });
    const klick = mitWeiterSperre(weiter);
    expect(() => klick(performance.now())).toThrow('x');
    vi.advanceTimersByTime(WEITER_SPERRE_MS + 1);
    klick(performance.now());
    expect(weiter).toHaveBeenCalledTimes(2);
  });
});
