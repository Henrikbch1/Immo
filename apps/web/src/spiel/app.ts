/**
 * Store der App und React-Hook. Der Rechenkern mit Welt und Speicher ist groß und wird erst nach dem ersten Bild geladen
 * (P-03): Bis dahin zeigt `spielStore` den Anfangszustand `laedt`, in dem ohnehin kein Zug möglich ist, danach reicht er
 * alles an den echten Store aus `maschine.ts` weiter. Wer einen Stand hat, hat also immer auch den Kern.
 */
import { useSyncExternalStore } from 'react';
import { schreibeMerkzettel } from './merkzettel.ts';
import type { SpielStore, SpielZustand } from './store.ts';
import { ANFANG } from './zustand.ts';

let tabKanal: BroadcastChannel | null = null;
let kern: SpielStore | null = null;
let laedt: Promise<SpielStore> | null = null;
let ohneKern: SpielZustand = ANFANG;
const hoerer = new Set<() => void>();
const melde = () => {
  for (const h of hoerer) h();
};
let gemerkt: SpielZustand['stand'] | undefined;
function merke(z: SpielZustand): void {
  if (z.ladezustand !== 'bereit' || z.stand === gemerkt) return;
  gemerkt = z.stand;
  schreibeMerkzettel(z.stand);
}

/** Lädt den Kern einmal. Nach einem Fehlschlag (offline ohne Service Worker) versucht es der nächste Aufruf erneut. */
function ladeKern(): Promise<SpielStore> {
  laedt ??= Promise.all([import('./maschine.ts'), import('../shell/SpielTeile.tsx')]).then(
    ([m]) => {
      kern = m.baueSpielStore(() => tabKanal?.postMessage('gespeichert'));
      const store = kern;
      store.subscribe(() => merke(store.get()));
      store.subscribe(melde);
      // Test-Hook wie der Seed in `maschine.ts`: E2E wartet damit vor dem Neuladen, bis der Autosave geschrieben ist.
      if (import.meta.env.MODE === 'e2e')
        store.subscribe(() => {
          document.documentElement.dataset.speicherstatus = store.get().speicherstatus;
        });
      return store;
    },
    (e) => {
      laedt = null;
      throw e;
    },
  );
  return laedt;
}

export const spielStore: SpielStore = {
  get: () => kern?.get() ?? ohneKern,
  subscribe(fn) {
    hoerer.add(fn);
    return () => hoerer.delete(fn);
  },
  async initialisiere() {
    try {
      await (await ladeKern()).initialisiere();
    } catch {
      ohneKern = { ...ANFANG, ladezustand: 'fehler', ladefehler: 'PROGRAMM' };
      melde();
    }
  },
  async loesche() {
    try {
      return await (await ladeKern()).loesche();
    } catch {
      return false;
    }
  },
  starte: (...a) => kern?.starte(...a) ?? null,
  weiter: (modus) => kern?.weiter(modus) ?? null,
  zurueckZuCheckpoint: (nr) => kern?.zurueckZuCheckpoint(nr) ?? false,
  fuehreAus: (daten) => (kern ? kern.fuehreAus(daten) : { code: 'NACHRICHT_UNBEKANNT', params: {} }),
  vorschau: (daten) => kern?.vorschau(daten) ?? null,
  rueckgaengig: () => kern?.rueckgaengig() ?? false,
  gespeichert: () => kern?.gespeichert() ?? Promise.resolve(),
  ersetzeSpiel: (...a) => kern?.ersetzeSpiel(...a) ?? false,
  gleicheTabsAb: () => kern?.gleicheTabsAb() ?? Promise.resolve(),
  loeseKonflikt: (...a) => kern?.loeseKonflikt(...a) ?? Promise.resolve(),
  speichereErneut: () => kern?.speichereErneut(),
  meldungSchliessen: () => kern?.meldungSchliessen(),
};

/**
 * Hält mehrere Tabs auf demselben Stand (B-04): Nach jedem Speichern erfahren es die anderen, ein Tab im Hintergrund holt es
 * nach, sobald er sichtbar wird. Ohne `BroadcastChannel` bleibt der Abgleich beim Sichtbarwerden und die Prüfung beim
 * Speichern. Einmal beim Start der App.
 */
export function verbindeTabs(): void {
  const abgleich = () => {
    if (document.visibilityState === 'visible') void spielStore.gleicheTabsAb();
  };
  if (typeof BroadcastChannel === 'function') {
    tabKanal = new BroadcastChannel('immo-spielstand');
    tabKanal.onmessage = abgleich;
  }
  document.addEventListener('visibilitychange', abgleich);
}

export function useSpiel(): SpielZustand {
  return useSyncExternalStore(spielStore.subscribe, spielStore.get, spielStore.get);
}
