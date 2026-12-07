/**
 * Pflichten des Jahresabschlusses (03 §3.7.1 Phase C, Z12): Abrechnung je Mietvertrag und Steuererklärung des Jahres, jede mit
 * Frist, Standardfolge und Zustand. Rein lesend (INV-08): die Pflichten liegen in ihren Engines, hier nur die gemeinsame Sicht.
 * Die Reihenfolge ist nicht erzwungen; „Weiter“ hält erst an, wenn eine Pflicht im Folgemonat fällig wird (die Engines melden
 * mit `stoppt`).
 */
import { abrechnungenSortiert } from '../betriebskosten/select.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { steuerjahrOrNull } from '../steuer/select.ts';

export type PflichtArt = 'NKA' | 'STEUER';

/** Was passiert, wenn die Frist verstreicht (Standardfolge, 03 §3.7.1). */
export type PflichtFolge = 'NKA_FRIST_VERSTRICHEN' | 'STEUER_SCHAETZUNG';

export interface Pflicht {
  /** Stabile Id: Art und Bezug. */
  id: string;
  art: PflichtArt;
  jahr: number;
  objektId?: string;
  einheitId?: string;
  abrechnungId?: string;
  /** Letzter Monat, in dem du die Pflicht noch erfüllen kannst. */
  frist: MonthIndex;
  /** Nichts mehr zu tun (auch nach versäumter Frist). */
  erledigt: boolean;
  /** Die Frist ist verstrichen und die Standardfolge ist eingetreten (Abrechnung verfristet, Steuer geschätzt). */
  versaeumt: boolean;
  /** Die Frist läuft im nächsten Monat ab: „Weiter“ hält dafür an. */
  dringend: boolean;
  folge: PflichtFolge;
}

/** Pflichten für das Jahr, das mit dem Jahresabschluss endet. */
export function pflichten(s: Spielstand, jahr: number): Pflicht[] {
  const aus: Pflicht[] = [];
  const imFolgemonat = plusMonate(s.uhr.monat, 1);
  for (const a of abrechnungenSortiert(s)) {
    if (a.jahr !== jahr) continue;
    const offen = a.status === 'OFFEN' || (a.status === 'ERSTELLT' && a.versandMonat === undefined);
    aus.push({
      id: `NKA:${a.id}`,
      art: 'NKA',
      jahr,
      objektId: a.objektId,
      einheitId: a.einheitId,
      abrechnungId: a.id,
      frist: a.frist,
      erledigt: !offen,
      versaeumt: a.status === 'FRIST_VERSTRICHEN',
      dringend: offen && a.frist <= imFolgemonat,
      folge: 'NKA_FRIST_VERSTRICHEN',
    });
  }
  const j = steuerjahrOrNull(s, jahr);
  if (j) {
    const offen = j.status === 'ERKLAERUNG_OFFEN';
    aus.push({
      id: `STEUER:${jahr}`,
      art: 'STEUER',
      jahr,
      frist: j.frist,
      erledigt: !offen,
      versaeumt: j.status === 'GESCHAETZT',
      dringend: offen && j.frist <= imFolgemonat,
      folge: 'STEUER_SCHAETZUNG',
    });
  }
  return aus.sort((a, b) => a.frist - b.frist || (a.id < b.id ? -1 : 1));
}

/** Anzahl der Pflichten des Jahres, die noch offen sind (Zeitleiste „n Pflichten offen“). */
export function offenePflichten(s: Spielstand, jahr: number): number {
  return pflichten(s, jahr).filter((p) => !p.erledigt).length;
}
