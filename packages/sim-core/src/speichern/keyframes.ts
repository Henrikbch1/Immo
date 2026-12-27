/**
 * Keyframes (02 §1.10): je ein Stand zum Spielstart und danach jeweils nach zwölf vollen Monaten (A15, jährlich).
 * Sie liegen im Envelope der Datei, nicht im Spielstand, und dienen Replay, Fehlersuche und später der Zeitreise.
 *
 * Checkpoints (Z18, 04 §4, 03 S-03 und O-08): im Lernmodus (Hilfestufe 1) legt der Kern vor jeder unumkehrbaren Entscheidung
 * und zu Jahresbeginn einen Stand ab. Ein Checkpoint ist ein Keyframe mit `anlass`; „Zurück zum Entscheidungspunkt“ übernimmt
 * genau diesen Stand (gleicher Hash). Alle anderen Modi haben keine Checkpoints.
 */
import type { Befehl, BefehlTyp } from '../befehle/befehle.ts';
import { istIrreversibel, KATALOG } from '../befehle/katalog.ts';
import { type MonthIndex, monatVon } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from './spielstand.ts';

/** ENTSCHEIDUNG: vor einer unumkehrbaren Aktion (Prüfschritt, Gebot, Anfrage, Beurkundung). JAHRESBEGINN: im Januar. */
export interface CheckpointAnlass {
  art: 'ENTSCHEIDUNG' | 'JAHRESBEGINN';
  befehlTyp?: BefehlTyp;
  /** Angebot, auf das sich die Aktion bezieht (für die Beschriftung „vor Beurkundung Lindenau“). */
  angebotId?: string;
}

export interface Keyframe {
  monat: MonthIndex;
  stand: Spielstand;
  /** Nur bei Checkpoints. */
  anlass?: CheckpointAnlass;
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
 * zurück, wenn nichts zu tun ist (Aufrufer können auf Gleichheit prüfen). Checkpoints zählen hier nicht.
 */
export function mitKeyframe(keyframes: readonly Keyframe[], stand: Spielstand): readonly Keyframe[] {
  if (!keyframeFaellig(stand) || keyframes.some((k) => k.monat === stand.uhr.monat && !k.anlass))
    return keyframes;
  return [...keyframes, { monat: stand.uhr.monat, stand }].sort((a, b) => a.monat - b.monat);
}

/** Letzter Keyframe, der nicht nach dem Monat liegt (Startpunkt für Replay); `null` ohne passenden. Checkpoints zählen nicht. */
export function letzterKeyframe(keyframes: readonly Keyframe[], bisMonat: MonthIndex): Keyframe | null {
  let treffer: Keyframe | null = null;
  for (const k of keyframes)
    if (!k.anlass && k.monat <= bisMonat && (!treffer || k.monat > treffer.monat)) treffer = k;
  return treffer;
}

/** Nur im Lernmodus gibt es Checkpoints (Hilfestufe 1, freies Spiel). Ein Ironman-Modus bekommt keine. */
export function checkpointsAktiv(stand: Spielstand): boolean {
  return (
    stand.meta.modus === 'FREI' &&
    stand.einstellungen.hilfestufe === 1 &&
    stand.meta.challenge?.ironman !== true
  );
}

/** Anlass für einen Checkpoint vor dem Befehl, oder `null` (kein Lernmodus oder umkehrbarer Befehl). */
export function anlassVorBefehl(stand: Spielstand, b: Befehl): CheckpointAnlass | null {
  if (!checkpointsAktiv(stand) || !istIrreversibel(stand, b)) return null;
  if (KATALOG[b.typ].ohneCheckpoint?.(stand, b)) return null;
  const angebotId =
    'angebotId' in b ? b.angebotId : 'dealId' in b ? stand.deals[b.dealId]?.angebotId : undefined;
  return { art: 'ENTSCHEIDUNG', befehlTyp: b.typ, ...(angebotId ? { angebotId } : {}) };
}

/** Anlass „Jahresbeginn“, wenn der Stand im Januar steht und es im Lernmodus noch keinen Checkpoint dafür gibt. */
export function anlassJahresbeginn(
  stand: Spielstand,
  keyframes: readonly Keyframe[],
): CheckpointAnlass | null {
  if (!checkpointsAktiv(stand) || monatVon(stand.uhr.monat) !== 1) return null;
  if (keyframes.some((k) => k.anlass?.art === 'JAHRESBEGINN' && k.monat === stand.uhr.monat)) return null;
  return { art: 'JAHRESBEGINN' };
}

/** Checkpoints in zeitlicher Reihenfolge (alt zuerst). */
export function checkpointsVon(keyframes: readonly Keyframe[]): readonly Keyframe[] {
  return keyframes.filter((k) => k.anlass);
}

/**
 * Hängt einen Checkpoint an. Über der Obergrenze (`lernmodus.checkpoint.max`) fallen die ältesten Checkpoints weg;
 * jährliche Keyframes bleiben unberührt.
 */
export function mitCheckpoint(
  keyframes: readonly Keyframe[],
  stand: Spielstand,
  anlass: CheckpointAnlass,
  max: number = pw('lernmodus.checkpoint.max'),
): readonly Keyframe[] {
  const alle = [...keyframes, { monat: stand.uhr.monat, stand, anlass }];
  const cps = alle.filter((k) => k.anlass);
  const ueber = cps.length - max;
  if (ueber <= 0) return alle;
  const weg = new Set(cps.slice(0, ueber));
  return alle.filter((k) => !weg.has(k));
}

/**
 * „Zurück zum Entscheidungspunkt“: der Stand des Checkpoints mit der Nummer `nr` (Index in `checkpointsVon`) und die Liste,
 * die danach gilt (alle späteren Checkpoints fallen weg, jährliche Keyframes nach dem Zielmonat ebenfalls). Ein
 * Entscheidungs-Checkpoint fällt selbst weg, denn er entsteht neu, sobald du die Aktion wieder auslöst. Ein
 * Jahresbeginn-Checkpoint bleibt: der Stand steht schon im Januar, `anlassJahresbeginn` liefe dort nicht noch einmal.
 * `null` bei unbekannter Nummer oder ohne Lernmodus.
 */
export function checkpointZurueck(
  keyframes: readonly Keyframe[],
  nr: number,
): { stand: Spielstand; keyframes: readonly Keyframe[]; ziel: Keyframe } | null {
  const ziel = checkpointsVon(keyframes)[nr];
  if (!ziel || !checkpointsAktiv(ziel.stand)) return null;
  const zielIndex = keyframes.indexOf(ziel);
  const rest = keyframes.filter((k, i) =>
    k.anlass ? i < zielIndex || (i === zielIndex && k.anlass.art === 'JAHRESBEGINN') : k.monat <= ziel.monat,
  );
  return { stand: ziel.stand, keyframes: rest, ziel };
}

/**
 * Rückblick auf einen verworfenen Lauf (03 O-08: „Tagebuch bleibt, Analyse wird an den Checkpoint geheftet“). Er liegt neben
 * dem Spielstand und nicht darin, damit der Stand nach „Zurück“ denselben Hash hat wie damals.
 */
export interface Rueckblick {
  anlass: CheckpointAnlass;
  /** Monat des Checkpoints, zu dem du zurückgegangen bist. */
  zielMonat: MonthIndex;
  /** Monat, bis zu dem du gespielt hattest. */
  verworfenBisMonat: MonthIndex;
  /** Girokonto am Ende des verworfenen Laufs (Cent). */
  kontoCent: number;
  /** Anzahl der Befehle des verworfenen Laufs nach dem Checkpoint, nach Typ. */
  befehle: Record<string, number>;
}

/** Fasst den verworfenen Lauf zusammen: der Stand, den du verlässt, gegen den Checkpoint. */
export function rueckblickAuf(verlassen: Spielstand, ziel: Keyframe): Rueckblick {
  const schonDa = new Set(ziel.stand.befehlslog.map((b) => b.id));
  const befehle: Record<string, number> = {};
  for (const b of verlassen.befehlslog) if (!schonDa.has(b.id)) befehle[b.typ] = (befehle[b.typ] ?? 0) + 1;
  return {
    anlass: ziel.anlass ?? { art: 'ENTSCHEIDUNG' },
    zielMonat: ziel.monat,
    verworfenBisMonat: verlassen.uhr.monat,
    kontoCent: verlassen.konten.giroCent,
    befehle,
  };
}
