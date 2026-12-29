/** Zustand, bevor der gespeicherte Stand da ist. Eigene Datei: Der Rahmen zeigt ihn, bevor der Rechenkern geladen ist (P-03). */
import type { SpielZustand } from './store.ts';

export const ANFANG: SpielZustand = {
  stand: null,
  monatsanfang: null,
  keyframes: [],
  rueckblicke: [],
  ladezustand: 'laedt',
  ladefehler: null,
  speicherstatus: 'ruhe',
  speicherfehler: null,
  loeschfehler: null,
  meldung: null,
  konflikt: null,
  uebernommen: null,
  zuletztGespielt: null,
  anderswoGeloescht: false,
};
