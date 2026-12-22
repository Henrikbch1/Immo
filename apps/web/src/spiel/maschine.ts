/**
 * Der Spielkern der App: Store mit Rechenkern, Welt und Autosave-Slot. `app.ts` lädt diese Datei nach dem ersten Bild
 * nach (P-03); sie darf deshalb nur von dort kommen (oder aus Tests), sonst landet alles wieder im Einstieg.
 */
import {
  type ImmoDb,
  ladeMitRevision,
  leseRevision,
  loescheSpiel,
  speichereNeuenSlot,
  speichereSpiel,
  standardDatenbank,
} from '@immo/storage';
import { erzeugeSpielStore, neuerSeed, type Speicher, type SpielStore } from './store.ts';
import { weltDerApp } from './welt.ts';

/** Schlüssel des E2E-Test-Hooks für den Seed (nur im Build `--mode e2e` gelesen). */
export const E2E_SEED_SCHLUESSEL = 'immo.e2e.seed';

/**
 * Test-Hook für E2E (Z06 T9): Nur im Build `vite build --mode e2e` setzt `localStorage[immo.e2e.seed]`
 * (32 Hex-Zeichen) den Seed neuer Spiele. Vite ersetzt `import.meta.env.MODE` beim Bauen, im normalen Build fällt
 * der Zweig weg; dort kommt der Seed immer aus dem Zufall des Geräts. Kein URL-Parameter, damit kein Link und kein
 * Router-Parameter den Seed berührt.
 */
export function seedFuerNeuesSpiel(): string {
  if (import.meta.env.MODE === 'e2e') {
    const fest = localStorage.getItem(E2E_SEED_SCHLUESSEL);
    if (fest && /^[0-9a-f]{32}$/.test(fest)) return fest;
  }
  return neuerSeed();
}

/** Der Autosave-Slot als `Speicher`; `beiGespeichert` läuft nach jedem gelungenen Speichern. */
export function autosaveSpeicher(
  db: () => ImmoDb = standardDatenbank,
  beiGespeichert: () => void = () => {},
): Speicher {
  return {
    laden: () => ladeMitRevision('auto', db()),
    speichern: async (stand, monatsanfang, keyframes, rueckblicke, pruefung) => {
      const revision = await speichereSpiel(
        'auto',
        stand,
        db(),
        monatsanfang,
        { keyframes, rueckblicke },
        pruefung,
      );
      beiGespeichert();
      return revision;
    },
    loeschen: () => loescheSpiel('auto', db()),
    revision: () => leseRevision('auto', db()),
    sichere: (name, stand, monatsanfang, keyframes, rueckblicke) =>
      speichereNeuenSlot(stand, db(), monatsanfang, { name, keyframes, rueckblicke }),
  };
}

/** Der eine Store der App. `beiGespeichert` läuft nach jedem gelungenen Speichern (Nachricht an andere Tabs). */
export function baueSpielStore(beiGespeichert: () => void): SpielStore {
  const slot = autosaveSpeicher(standardDatenbank, beiGespeichert);
  const speicher: Speicher = {
    ...slot,
    laden: async () => {
      const r = await slot.laden();
      // Das Banner über dem Inhalt soll mit dem Spielstand erscheinen, nicht danach die Seite verschieben.
      if (r.ok && (r.stand.meta.szenario || r.stand.meta.challenge))
        await import('../komponenten/KapitelBanner.tsx').catch(() => {});
      return r;
    },
  };
  const store = erzeugeSpielStore(speicher, seedFuerNeuesSpiel);
  // Ende einer Challenge im Gerät festhalten, auch ohne Besuch des Vergleichs (Z21 Review). Nur dann braucht es die Inhalte.
  store.subscribe(() => {
    const { stand } = store.get();
    if (stand?.meta.challenge)
      void import('../challenge/fortschritt.ts').then((m) => m.meldeAusgangImGeraet(stand, weltDerApp()));
  });
  return store;
}
