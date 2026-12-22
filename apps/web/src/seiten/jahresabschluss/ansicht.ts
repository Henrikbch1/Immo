/**
 * Ansicht des Jahresabschlusses (03 §3.7 O-09, S-31/S-36 Einstieg, Z12): Pflichten des Jahres in einer Liste, Stand am
 * Jahresende und der Hinweis für die Zeitleiste. Reine Funktionen über dem Spielstand, keine eigene Rechnung.
 */

import {
  bereiteAbschluesse,
  type DebriefStatus,
  eingabeVon,
  jahresabschlussOrNull,
  jahrVon,
  type MonthIndex,
  offenePflichten,
  type Pflicht,
  pflichten,
  type Schnappschuss,
  type Spielstand,
  steuerjahrOrNull,
  veranlagung,
} from '@immo/sim-core';
import { einheitName, objektName } from '../../spiel/namen.ts';
import { jahrAusSuche } from '../../spiel/suche.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { wirkungSatz } from '../steuern/ansicht.ts';

export type PflichtZiel =
  | { typ: 'abrechnung'; objektId: string; jahr: number }
  | { typ: 'steuer'; jahr: number };

export type PflichtZustand = 'erledigt' | 'versaeumt' | 'dringend' | 'offen';

export interface PflichtZeile {
  id: string;
  titel: string;
  /** Wer oder was: Objekt und Einheit bei der Abrechnung, sonst leer. */
  bezug: string;
  frist: MonthIndex;
  fristText: string;
  zustand: PflichtZustand;
  zustandText: string;
  /** Standardfolge, wenn die Frist verstreicht (sichtbar, solange die Pflicht offen ist). */
  folgeText: string | null;
  ziel: PflichtZiel;
  zielText: string;
}

export interface SteuerVorschau {
  jahr: number;
  /** Erklärung ist noch offen. */
  offen: boolean;
  summeVvCent: number;
  wirkungCent: number;
  /** Satz für die Überschrift der Vorschau, z. B. „Nachzahlung von 1.234 €“. */
  wirkungText: string;
  statusText: string;
}

export interface AbschlussAnsicht {
  jahr: number;
  schnappschuss: Schnappschuss;
  vermoegenText: string;
  pflichten: PflichtZeile[];
  offen: number;
  steuer: SteuerVorschau | null;
  debrief: DebriefStatus;
  /** Alle Jahre mit Abschluss, das neueste zuerst (für die Jahreswahl). */
  jahre: number[];
}

const FOLGE_TEXT: Record<Pflicht['folge'], string> = {
  NKA_FRIST_VERSTRICHEN: 'Nach der Frist verlierst du den Anspruch auf eine Nachzahlung.',
  STEUER_SCHAETZUNG: 'Nach der Frist schätzt das Finanzamt. Ein Verlust wird dann nicht anerkannt.',
};

/** Was nach einer versäumten Frist gilt. */
const VERSAEUMT_TEXT: Record<Pflicht['folge'], string> = {
  NKA_FRIST_VERSTRICHEN: 'Eine Nachzahlung kannst du für dieses Jahr nicht mehr verlangen.',
  STEUER_SCHAETZUNG: 'Das Finanzamt hat geschätzt. Ein Verlust wurde nicht anerkannt.',
};

function zustandVon(p: Pflicht): { z: PflichtZustand; text: string } {
  if (p.versaeumt) return { z: 'versaeumt', text: 'Frist verstrichen' };
  if (p.erledigt) return { z: 'erledigt', text: 'Erledigt' };
  if (p.dringend) return { z: 'dringend', text: 'Frist läuft nächsten Monat ab' };
  return { z: 'offen', text: 'Offen' };
}

export function pflichtZeile(s: Spielstand, p: Pflicht): PflichtZeile {
  const { z, text } = zustandVon(p);
  const zeile = {
    id: p.id,
    frist: p.frist,
    fristText: monatLang(p.frist),
    zustand: z,
    zustandText: text,
    folgeText: p.versaeumt ? VERSAEUMT_TEXT[p.folge] : p.erledigt ? null : FOLGE_TEXT[p.folge],
  };
  if (p.art === 'NKA' && p.objektId) {
    return {
      ...zeile,
      titel: `Nebenkostenabrechnung ${p.jahr}`,
      bezug: p.einheitId ? einheitName(s, p.einheitId) : objektName(s, p.objektId),
      ziel: { typ: 'abrechnung', objektId: p.objektId, jahr: p.jahr },
      zielText: p.erledigt ? 'Abrechnung ansehen' : 'Abrechnung erstellen',
    };
  }
  return {
    ...zeile,
    titel: `Steuererklärung ${p.jahr}`,
    bezug: 'Anlage V',
    ziel: { typ: 'steuer', jahr: p.jahr },
    zielText: p.erledigt ? 'Erklärung ansehen' : 'Erklärung prüfen und abgeben',
  };
}

export function steuerVorschau(s: Spielstand, jahr: number): SteuerVorschau | null {
  const j = steuerjahrOrNull(s, jahr);
  if (!j) return null;
  const status =
    j.status === 'ERKLAERUNG_OFFEN'
      ? `Abgabe bis Ende ${monatLang(j.frist)}`
      : j.status === 'GESCHAETZT'
        ? 'Vom Finanzamt geschätzt'
        : j.status === 'BESCHEID'
          ? 'Bescheid liegt vor'
          : 'Abgegeben, Bescheid steht aus';
  // Offen: dieselbe Rechnung wie die Abgabe jetzt (Annahmen, Aufteilung und 15-%-Grenze nach heutigem Stand), nicht der Stand
  // vom Januar. Danach gilt die abgegebene oder festgesetzte Zahl.
  const offen = j.status === 'ERKLAERUNG_OFFEN';
  const v = offen ? veranlagung(s, jahr, eingabeVon(s), s.uhr.monat) : j;
  return {
    jahr,
    offen,
    summeVvCent: v.summeVvCent,
    wirkungCent: v.wirkungCent,
    wirkungText: wirkungSatz(v.wirkungCent, false),
    statusText: status,
  };
}

/** Jahr, das die Seite ohne Angabe zeigt: das neueste mit offener Pflicht oder offenem Debrief, sonst das neueste. */
export function standardJahr(s: Spielstand): number | null {
  const bereit = bereiteAbschluesse(s);
  const mitArbeit = bereit.find((j) => offenePflichten(s, j.jahr) > 0 || j.debrief === 'OFFEN');
  return (mitArbeit ?? bereit[0])?.jahr ?? null;
}

export function abschlussAnsicht(s: Spielstand, jahr: number): AbschlussAnsicht | null {
  const z = jahresabschlussOrNull(s, jahr);
  if (!z || z.bereitMonat > s.uhr.monat) return null;
  const zeilen = pflichten(s, jahr).map((p) => pflichtZeile(s, p));
  return {
    jahr,
    schnappschuss: z.schnappschuss,
    vermoegenText: euro(z.schnappschuss.vermoegenCent, true),
    pflichten: zeilen,
    offen: zeilen.filter((p) => p.zustand === 'offen' || p.zustand === 'dringend').length,
    steuer: steuerVorschau(s, jahr),
    debrief: z.debrief,
    jahre: bereiteAbschluesse(s).map((j) => j.jahr),
  };
}

/** Text und Jahr für die Zeitleiste; `null`, wenn nichts ansteht. */
export function abschlussHinweis(s: Spielstand): { jahr: number; text: string } | null {
  for (const z of bereiteAbschluesse(s)) {
    const n = offenePflichten(s, z.jahr);
    if (z.bereitMonat === s.uhr.monat && jahrVon(s.uhr.monat) === z.jahr + 1 && z.debrief === 'OFFEN') {
      return { jahr: z.jahr, text: 'Jahresabschluss bereit' };
    }
    if (n > 0) return { jahr: z.jahr, text: n === 1 ? '1 Pflicht offen' : `${n} Pflichten offen` };
    if (z.debrief === 'OFFEN') return { jahr: z.jahr, text: 'Rückblick offen' };
  }
  return null;
}

export interface JahresabschlussSuche {
  jahr?: number;
}

export function jahresabschlussSucheAus(s: Record<string, unknown>): JahresabschlussSuche {
  return jahrAusSuche(s);
}
