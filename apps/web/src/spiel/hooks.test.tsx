// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { cleanup, renderHook } from '@testing-library/react';
import { act } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { useBefehl, useSpielAuswahl } from './hooks.ts';
import { erzeugeSpielStore, type SpielStore } from './store.ts';

const SEED = '00112233445566778899aabbccddeeff';

async function neuerStore(): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    {
      laden: async () => ({ ok: false, grund: 'KEIN_SPIEL' }),
      speichern: async () => {},
      loeschen: async () => {},
    },
    () => SEED,
  );
  await store.initialisiere();
  store.starte('S1');
  return store;
}

afterEach(cleanup);

describe('useSpielAuswahl', () => {
  it('rendert nur bei Änderung des Ausschnitts neu', async () => {
    const store = await neuerStore();
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useSpielAuswahl((z) => z.stand?.uhr.monat, Object.is, store);
    });
    const monat0 = result.current;
    const vorher = renders;
    act(() => store.meldungSchliessen()); // anderer Teil des Zustands
    expect(renders).toBe(vorher);
    act(() => {
      store.weiter({ typ: 'MONAT' });
    });
    expect(result.current).toBe((monat0 as number) + 1);
  });

  it('eigene Gleichheit hält den Wert stabil, auch wenn der Selektor neue Objekte baut', async () => {
    const store = await neuerStore();
    const { result } = renderHook(() =>
      useSpielAuswahl(
        (z) => ({ giro: z.stand?.konten.giroCent }),
        (a, b) => a.giro === b.giro,
        store,
      ),
    );
    const erster = result.current;
    act(() => store.meldungSchliessen());
    expect(result.current).toBe(erster);
  });
});

describe('useBefehl', () => {
  it('gibt Erfolg und Fehler als Wert zurück', async () => {
    const store = await neuerStore();
    const { result } = renderHook(() => useBefehl(store));
    let ok: ReturnType<typeof result.current> | undefined;
    let fehler: ReturnType<typeof result.current> | undefined;
    act(() => {
      ok = result.current({ typ: 'lebenshaltungAnpassen', neuCent: 100_000 });
    });
    act(() => {
      fehler = result.current({ typ: 'lebenshaltungAnpassen', neuCent: -1 });
    });
    expect(ok).toEqual({ ok: true });
    expect(fehler).toMatchObject({ ok: false, fehler: { code: 'BETRAG_UNGUELTIG' } });
    expect(store.get().stand?.spieler.lebenshaltungMonatCent).toBe(100_000);
  });
});
