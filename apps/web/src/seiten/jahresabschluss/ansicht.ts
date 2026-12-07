/**
 * Ansicht des Jahresabschlusses (03 §3.7 O-09, S-31/S-36 Einstieg, Z12): Pflichten des Jahres in einer Liste, Stand am
 * Jahresende und der Hinweis für die Zeitleiste. Reine Funktionen über dem Spielstand, keine eigene Rechnung.
 */
import {
  bereiteAbschluesse,
  type DebriefStatus,
  jahresabschlussOrNull,
  jahrVon,
  type MonthIndex,
  offenePflichten,
  type Pflicht,
  pflichten,
  type Schnappschuss,
  type Spielstand,
  steuerjahrOrNull,
} from '@immo/sim-core';
import { euro, monatLang } from '../../spiel/texte.ts';

export type PflichtZiel =
  | { typ: 'abrechnung'; objektId: string; jahr: number }
  | { typ: 'steuer'; jahr: number };

export type PflichtZustand = 'erledigt' | 'dringend' | 'offen';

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
  abgegeben: boolean;
  statusText: string;
}

export interface AbschlussAnsicht {
  jahr: number;
  bereitMonat: MonthIndex;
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

function zustandVon(p: Pflicht): { z: PflichtZustand; text: string } {
  if (p.erledigt) return { z: 'erledigt', text: 'Erledigt' };
  if (p.dringend) return { z: 'dringend', text: 'Frist läuft nächsten Monat ab' };
  return { z: 'offen', text: 'Offen' };
}

function wirkungSatz(cent: number): string {
  if (cent > 0) return `Nachzahlung von ${euro(cent, true)}`;
  if (cent < 0) return `Erstattung von ${euro(-cent, true)}`;
  return 'Keine Steuer aus der Vermietung';
}

export function pflichtZeile(p: Pflicht): PflichtZeile {
  const { z, text } = zustandVon(p);
  const einheit = p.einheitId ? `, Einheit ${p.einheitId}` : '';
  const zeile = {
    id: p.id,
    frist: p.frist,
    fristText: monatLang(p.frist),
    zustand: z,
    zustandText: text,
    folgeText: p.erledigt ? null : FOLGE_TEXT[p.folge],
  };
  if (p.art === 'NKA' && p.objektId) {
    return {
      ...zeile,
      titel: `Nebenkostenabrechnung ${p.jahr}`,
      bezug: `Objekt ${p.objektId}${einheit}`,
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
  return {
    jahr,
    offen: j.status === 'ERKLAERUNG_OFFEN',
    summeVvCent: j.summeVvCent,
    wirkungCent: j.wirkungCent,
    wirkungText: wirkungSatz(j.wirkungCent),
    abgegeben: j.status !== 'ERKLAERUNG_OFFEN',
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
  const zeilen = pflichten(s, jahr).map(pflichtZeile);
  return {
    jahr,
    bereitMonat: z.bereitMonat,
    schnappschuss: z.schnappschuss,
    vermoegenText: euro(z.schnappschuss.vermoegenCent, true),
    pflichten: zeilen,
    offen: zeilen.filter((p) => p.zustand !== 'erledigt').length,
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
    if (z.debrief === 'OFFEN') return { jahr: z.jahr, text: 'Debrief offen' };
  }
  return null;
}

export interface JahresabschlussSuche {
  jahr?: number;
}

export function jahresabschlussSucheAus(s: Record<string, unknown>): JahresabschlussSuche {
  const n = Number(s.jahr);
  return Number.isInteger(n) && n > 2000 && n < 3000 ? { jahr: n } : {};
}
