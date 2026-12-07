/**
 * Ereigniskatalog der App (02 §2.15, Z11 T6): lädt die JSON-Dateien aus `@immo/data` und prüft sie mit dem Linter gegen
 * Befehle, Feldpfade, Texte und Parameter des Kerns. Ein Fehler im Katalog bricht beim Start ab (nie ein stilles Weglassen).
 */
import { KATALOG_DATEIEN, ladeKatalog } from '@immo/data';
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
  katalog ??= ladeEreigniskatalog();
  return katalog;
}
