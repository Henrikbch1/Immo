/**
 * Kalender „Demnächst“ (03 S-40): Fristen aus dem Kern, gruppiert nach Monat, mit Filter nach Art und Objekt. Die Filter
 * stehen in der URL (`art`, `objekt`). Die Liste ist die Standardansicht und gleichwertig für Screenreader.
 */
import { type Frist, type FristArt, fristen, type MonthIndex, type Spielstand } from '@immo/sim-core';
import { nachNummer } from '../../spiel/namen.ts';
import { monatLang } from '../../spiel/texte.ts';
import { ART_TEXT, FRIST_TEXT } from './texte.ts';

export interface KalenderSuche {
  art?: FristArt;
  objekt?: string;
}

const ARTEN = Object.keys(ART_TEXT) as FristArt[];

export function kalenderSucheAus(s: Record<string, unknown>): KalenderSuche {
  return {
    ...(typeof s.art === 'string' && (ARTEN as string[]).includes(s.art) ? { art: s.art as FristArt } : {}),
    ...(typeof s.objekt === 'string' && s.objekt !== '' ? { objekt: s.objekt } : {}),
  };
}

export type Ziel =
  | { typ: 'abrechnung'; objektId: string; jahr: number }
  | { typ: 'einheit'; objektId: string; einheitId: string }
  | { typ: 'jahresabschluss'; jahr: number }
  | { typ: 'steuern'; jahr: number }
  | { typ: 'anschluss'; darlehenId: string }
  | { typ: 'objekt'; objektId: string; reiter: string };

export interface FristZeile {
  id: string;
  titel: string;
  text: string;
  art: FristArt;
  artText: string;
  monat: MonthIndex;
  /** „fester Termin“ oder „noch nicht sicher“. */
  sicherheit: string;
  objektId: string | null;
  einheitId: string | null;
  ziel: Ziel | null;
  zielText: string;
}

export interface MonatsGruppe {
  monat: MonthIndex;
  titel: string;
  eintraege: FristZeile[];
}

export interface KalenderAnsicht {
  gruppen: MonatsGruppe[];
  arten: Array<{ id: FristArt; titel: string; anzahl: number }>;
  objekte: string[];
  gesamt: number;
  /** Keine einzige Frist im Spiel (unabhängig vom Filter). */
  leer: boolean;
}

function zielVon(f: Frist): { ziel: Ziel | null; text: string } {
  if (f.code === 'STEUER_ERKLAERUNG') {
    return { ziel: { typ: 'jahresabschluss', jahr: Number(f.params.jahr) }, text: 'Zum Jahresabschluss' };
  }
  if (f.code === 'STEUER_BESCHEID') {
    return { ziel: { typ: 'steuern', jahr: Number(f.params.jahr) }, text: 'Zu den Steuern' };
  }
  if (f.code === 'DARLEHEN_ZINSBINDUNG_ENDE' && typeof f.params.darlehenId === 'string') {
    return { ziel: { typ: 'anschluss', darlehenId: f.params.darlehenId }, text: 'Zum Anschluss' };
  }
  const objektId = f.objektId;
  if (!objektId) return { ziel: null, text: '' };
  switch (f.code) {
    case 'NKA_FRIST':
      return { ziel: { typ: 'abrechnung', objektId, jahr: Number(f.params.jahr) }, text: 'Zur Abrechnung' };
    case 'VORAUSZAHLUNG_WIRKT':
    case 'MIETE_ERHOEHUNG_MOEGLICH':
    case 'MIETE_STAFFEL':
    case 'MIETE_AUSZUG':
      return f.einheitId
        ? { ziel: { typ: 'einheit', objektId, einheitId: f.einheitId }, text: 'Zur Einheit' }
        : { ziel: null, text: '' };
    case 'WEG_VERSAMMLUNG':
    case 'WEG_SONDERUMLAGE_FAELLIG':
    case 'WEG_SONDERUMLAGE_MOEGLICH':
      return { ziel: { typ: 'objekt', objektId, reiter: 'kosten' }, text: 'Zur Gemeinschaft' };
    case 'DARLEHEN_ZINSBINDUNG_ENDE':
      return { ziel: { typ: 'objekt', objektId, reiter: 'finanzierung' }, text: 'Zur Finanzierung' };
    default:
      return { ziel: null, text: '' };
  }
}

function zeile(f: Frist): FristZeile {
  const t = FRIST_TEXT[f.code];
  const z = zielVon(f);
  return {
    id: f.id,
    titel: t.titel(f),
    text: t.text(f),
    art: f.art,
    artText: ART_TEXT[f.art],
    monat: f.monat,
    sicherheit: f.bekannt ? 'fester Termin' : 'noch nicht sicher',
    objektId: f.objektId ?? null,
    einheitId: f.einheitId ?? null,
    ziel: z.ziel,
    zielText: z.text,
  };
}

export function kalenderAnsicht(s: Spielstand, suche: KalenderSuche = {}): KalenderAnsicht {
  const alle = fristen(s);
  const nachObjekt = alle.filter((f) => !suche.objekt || f.objektId === suche.objekt);
  const gefiltert = nachObjekt.filter((f) => !suche.art || f.art === suche.art);
  const gruppen: MonatsGruppe[] = [];
  for (const f of gefiltert) {
    const letzte = gruppen.at(-1);
    if (letzte && letzte.monat === f.monat) letzte.eintraege.push(zeile(f));
    else gruppen.push({ monat: f.monat, titel: monatLang(f.monat), eintraege: [zeile(f)] });
  }
  return {
    gruppen,
    arten: ARTEN.map((id) => ({
      id,
      titel: ART_TEXT[id],
      anzahl: nachObjekt.filter((f) => f.art === id).length,
    })).filter((a) => a.anzahl > 0 || a.id === suche.art),
    objekte: [...new Set(alle.flatMap((f) => (f.objektId ? [f.objektId] : [])))].sort(nachNummer),
    gesamt: gefiltert.length,
    leer: alle.length === 0,
  };
}

/** Die ersten `n` Einträge über die Monate hinweg; ein Monat kann dabei angeschnitten sein. */
export function ersteEintraege(gruppen: readonly MonatsGruppe[], n: number): MonatsGruppe[] {
  const aus: MonatsGruppe[] = [];
  let rest = n;
  for (const g of gruppen) {
    if (rest <= 0) break;
    aus.push(g.eintraege.length <= rest ? g : { ...g, eintraege: g.eintraege.slice(0, rest) });
    rest -= g.eintraege.length;
  }
  return aus;
}
