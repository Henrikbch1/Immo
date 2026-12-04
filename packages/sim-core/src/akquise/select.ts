/**
 * Lesesicht auf die Akquise (02 §2.4): laufende Prüfungen und Folgenvorschau eines Prüfschritts für die UI.
 * Liest nur `wissen`, Kontostand und Parameter, nie `wahr`.
 */
import type { Fehler } from '../befehle/befehle.ts';
import type { Cents } from '../kern/geld.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { pruefDauer, pruefFehler, pruefKosten } from './aufdeckung.ts';
import type { PruefArt, Pruefauftrag } from './typen.ts';

/** Angebote, zu denen der Spieler Wissen hat (auch weggekaufte), sortiert. */
export function angebotIdsMitWissen(s: Pick<Spielstand, 'wissen'>): string[] {
  return Object.keys(s.wissen).sort();
}

/** Laufende Prüfaufträge eines Angebots (leer, wenn keine). */
export function laufendePruefungen(
  s: Pick<Spielstand, 'wissen'>,
  angebotId: string,
): readonly Pruefauftrag[] {
  return s.wissen[angebotId]?.laufend ?? [];
}

export interface PruefVorschau {
  art: PruefArt;
  kostenCent: Cents;
  /** Dauer in Monaten: Ergebnis frühestens/spätestens so viele Monate nach Beauftragung. */
  dauerMin: number;
  dauerMax: number;
  /** null: jetzt beauftragbar; sonst der Grund (gleicher Code wie beim Befehl). */
  fehler: Fehler | null;
}

/** Folgenvorschau eines Prüfschritts (Kosten, Dauer, ob er jetzt möglich ist). */
export function pruefVorschau(s: Spielstand, angebotId: string, art: PruefArt): PruefVorschau {
  const { min, max } = pruefDauer(art);
  return {
    art,
    kostenCent: pruefKosten(art),
    dauerMin: min,
    dauerMax: max,
    fehler: pruefFehler(s, angebotId, art),
  };
}
