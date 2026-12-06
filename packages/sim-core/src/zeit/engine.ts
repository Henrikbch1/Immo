/**
 * Engine-Vertrag (02 §0.3). Eine Engine ist ein Baustein der Monats-Pipeline: Sie liefert Schritte in der
 * Reihenfolge von 02 §1.5, optional Befehlsbehandler und Invarianten. Engines schreiben nie direkt in den
 * Zustand, sondern über `buche` und `melde`; die Pipeline wendet beides nach jedem Schritt an.
 * Registrierung: eine Zeile in `zeit/pipeline.ts`.
 */
import type { Draft } from 'immer';
import type { Befehl, BefehlTyp, Fehler } from '../befehle/befehle.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { StromName, Zufall } from '../kern/zufall.ts';
import type { Buchung, Nachricht, Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';

/** A = Monatsanfang (Teil A, Monat t), B = Monatslauf (Teil B, Übergang nach t+1). Reihenfolge laut 02 §1.5. */
export type SchrittId = `${'A' | 'B'}${number}`;

/** Buchung ohne Monat und Saldo: beides setzt die Pipeline (Konto = Summe aller Buchungen). */
export type BuchungsEingabe = Pick<Buchung, 'art' | 'betragCent'> & {
  geschaetzt?: true;
} & Partial<Pick<Buchung, 'objektId' | 'einheitId' | 'darlehenId' | 'dealId' | 'ursache' | 'betrkvNr'>>;

/** Neue oder geänderte Nachricht (gleiche `id` ersetzt die bisherige). */
export type NachrichtEingabe = Nachricht;

export interface SchrittKontext {
  /** Zustand zu Beginn des Schritts; Buchungen und Meldungen des laufenden Schritts sind noch nicht enthalten. */
  s: Readonly<Spielstand>;
  /** Teil A: der laufende Monat t. Teil B: der neue Monat t+1 (die Uhr ist dort schon weitergestellt). */
  monat: MonthIndex;
  /** Benannter Zufallsstrom dieses Spiels (Seed aus `s.meta.seed`); den Monat im Schlüssel angeben. */
  rng: (strom: StromName, ...schluessel: (string | number)[]) => Zufall;
  /** Statische Regionaldaten (von außen übergeben, nicht gespeichert); null in reinen Kern-Tests ohne Welt. */
  welt: Welt | null;
  buche: (b: BuchungsEingabe) => void;
  melde: (n: NachrichtEingabe) => void;
  /**
   * Ändert den dynamischen Zustand der eigenen Engine (z. B. `makro`, `regionen`, `angebote`) über einen
   * immer-Entwurf. Geld und Nachrichten laufen weiter nur über `buche`/`melde`. Rezepte werden nach dem Schritt
   * in Aufrufreihenfolge angewendet, vor Buchungen und Meldungen.
   */
  aendere: (rezept: (entwurf: Draft<Spielstand>) => void) => void;
}

export interface BefehlHandler {
  validiere?: (s: Spielstand, b: Befehl) => Fehler | null;
  wende: (s: Spielstand, b: Befehl) => Spielstand;
}

export interface Invariante {
  id: string;
  /** Liefert null, wenn die Invariante gilt, sonst eine kurze Beschreibung der Verletzung. */
  pruefe: (s: Spielstand) => string | null;
}

export interface Engine {
  id: string;
  schritte: ReadonlyArray<{ id: SchrittId; lauf: (ctx: SchrittKontext) => void }>;
  /** Vorbereitet für Z6 (ADR 0013): noch nicht an `anwenden` angebunden. */
  befehle?: Partial<Record<BefehlTyp, BefehlHandler>>;
  invarianten?: ReadonlyArray<Invariante>;
}
