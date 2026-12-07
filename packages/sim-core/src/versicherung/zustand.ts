import type { VersicherungsZustand } from './typen.ts';

export function leereVersicherung(): VersicherungsZustand {
  return { policen: {}, schaeden: {}, leerstandGemeldet: {} };
}
