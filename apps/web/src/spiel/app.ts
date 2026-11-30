/** Store-Instanz der App mit dem Autosave-Slot aus `@immo/storage`, dazu der React-Hook. */
import { ladeSpiel, loescheSpiel, speichereSpiel } from '@immo/storage';
import { useSyncExternalStore } from 'react';
import { erzeugeSpielStore, type SpielZustand } from './store.ts';

export const spielStore = erzeugeSpielStore({
  laden: () => ladeSpiel('auto'),
  speichern: (stand) => speichereSpiel('auto', stand),
  loeschen: () => loescheSpiel('auto'),
});

export function useSpiel(): SpielZustand {
  return useSyncExternalStore(spielStore.subscribe, spielStore.get, spielStore.get);
}
