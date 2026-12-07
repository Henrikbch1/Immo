import type { EreignisZustand } from './typen.ts';

export function leereEreignisse(): EreignisZustand {
  return { instanzen: {}, cooldowns: {}, chronik: [] };
}
