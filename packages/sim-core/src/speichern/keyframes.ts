/**
 * Keyframes (02 §1.10): je ein Stand zum Spielstart und danach jeweils nach zwölf vollen Monaten (A15, jährlich).
 * Sie liegen im Envelope der Datei, nicht im Spielstand, und dienen Replay, Fehlersuche und später der Zeitreise.
 */
import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from './spielstand.ts';

export interface Keyframe {
  monat: MonthIndex;
  stand: Spielstand;
}

/** Abstand der automatischen Keyframes in Monaten. */
export const KEYFRAME_ABSTAND_MONATE = 12;

/** Ein Keyframe ist fällig im Startmonat und in jedem zwölften Monat danach. */
export function keyframeFaellig(stand: Spielstand): boolean {
  const seit = stand.uhr.monat - stand.meta.startMonat;
  return seit >= 0 && seit % KEYFRAME_ABSTAND_MONATE === 0;
}

/**
 * Fügt den Stand als Keyframe hinzu, wenn einer fällig ist und es für den Monat noch keinen gibt. Gibt dieselbe Liste
 * zurück, wenn nichts zu tun ist (Aufrufer können auf Gleichheit prüfen).
 */
export function mitKeyframe(keyframes: readonly Keyframe[], stand: Spielstand): readonly Keyframe[] {
  if (!keyframeFaellig(stand) || keyframes.some((k) => k.monat === stand.uhr.monat)) return keyframes;
  return [...keyframes, { monat: stand.uhr.monat, stand }].sort((a, b) => a.monat - b.monat);
}

/** Letzter Keyframe, der nicht nach dem Monat liegt (Startpunkt für Replay); `null` ohne passenden. */
export function letzterKeyframe(keyframes: readonly Keyframe[], bisMonat: MonthIndex): Keyframe | null {
  let treffer: Keyframe | null = null;
  for (const k of keyframes) if (k.monat <= bisMonat && (!treffer || k.monat > treffer.monat)) treffer = k;
  return treffer;
}
