/**
 * Ereigniskatalog der App (02 §2.15, Z11 T6): lädt die JSON-Dateien aus `@immo/data` und prüft sie mit Schema und Linter
 * gegen Befehle, Feldpfade, Texte und Parameter des Kerns. Ein Fehler im Katalog bricht ab (nie ein stilles Weglassen).
 * Geprüft wird in Entwicklung und Tests (`pnpm verify` läuft vor jedem Deploy); der Produktionsbuild sortiert nur und
 * spart sich Schema und Linter beim Start.
 */
import { type Ereignis, KATALOG_DATEIEN, ladeKatalog, sortiereKatalog } from '@immo/data';
import {
  ALLE_PARAMETER,
  BEFEHL_ARGUMENT_LISTE,
  EREIGNIS_FELDPFADE,
  type EreignisKatalogEintrag,
} from '@immo/sim-core';
import { EREIGNIS_TEXT_SCHLUESSEL } from '../texte/ereignisse.ts';

export function ladeEreigniskatalog(): EreignisKatalogEintrag[] {
  return ladeKatalog(KATALOG_DATEIEN, {
    befehle: BEFEHL_ARGUMENT_LISTE,
    felder: EREIGNIS_FELDPFADE,
    textSchluessel: EREIGNIS_TEXT_SCHLUESSEL,
    parameter: new Set(Object.keys(ALLE_PARAMETER)),
    globaleKontexte: ['spieler'],
    feldGruppen: { gebaeude: 'objekt' },
  });
}

let katalog: EreignisKatalogEintrag[] | null = null;

/** Der Katalog der App, einmal geladen und geprüft (gleiche Liste wie `weltDerApp().ereignisse`). */
export function katalogDerApp(): readonly EreignisKatalogEintrag[] {
  // Vite setzt beide Werte beim Bauen fest ein, damit Schema und Linter gar nicht im Produktionsbuild landen. Ohne Vite
  // (Node: E2E-Hilfen, Messwerkzeug) fehlt `import.meta.env`; dann wird ebenfalls geprüft.
  const pruefen = import.meta.env?.DEV !== false || import.meta.env?.MODE === 'test';
  katalog ??= pruefen
    ? ladeEreigniskatalog()
    : sortiereKatalog((KATALOG_DATEIEN as readonly Ereignis[][]).flat());
  return katalog;
}
