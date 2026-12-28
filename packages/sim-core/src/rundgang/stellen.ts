/** Was die 14 Stellen sind (ZR): Station, Reihenfolge und worüber sie etwas sagen. Ohne Zufall und ohne Wahrheit. */
import type { Merkmal } from '../akquise/typen.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import { type Blick, STELLEN, type Station, type Stelle } from './typen.ts';

type Objektart = Angebot['objektart'];

const STATION: Readonly<Record<Stelle, Station>> = {
  UMGEBUNG: 'DRAUSSEN',
  FASSADE: 'DRAUSSEN',
  DACH: 'DRAUSSEN',
  TREPPENHAUS: 'HAUS',
  KELLER: 'HAUS',
  HEIZUNG: 'WOHNUNG',
  SICHERUNGSKASTEN: 'WOHNUNG',
  FENSTER: 'WOHNUNG',
  BAD: 'WOHNUNG',
  KUECHE: 'WOHNUNG',
  WAENDE: 'WOHNUNG',
  AUSSENECKE: 'WOHNUNG',
  BODEN: 'WOHNUNG',
  FLAECHE: 'WOHNUNG',
};

/** Reihenfolge in der Liste: je Station zuerst, was viel Geld kostet. */
const REIHENFOLGE: readonly Stelle[] = [
  'DACH',
  'FASSADE',
  'UMGEBUNG',
  'HEIZUNG',
  'KELLER',
  'TREPPENHAUS',
  'SICHERUNGSKASTEN',
  'FENSTER',
  'BAD',
  'AUSSENECKE',
  'FLAECHE',
  'KUECHE',
  'WAENDE',
  'BODEN',
];

export const STATIONEN: readonly Station[] = ['DRAUSSEN', 'HAUS', 'WOHNUNG'];

/** Im Mehrfamilienhaus steht die Heizung im Keller, in der Eigentumswohnung hängt eine Therme. */
export function stationVon(stelle: Stelle, objektart: Objektart): Station {
  return stelle === 'HEIZUNG' && objektart === 'MFH' ? 'HAUS' : STATION[stelle];
}

export function stellenDer(station: Station, objektart: Objektart): Stelle[] {
  return REIHENFOLGE.filter((s) => stationVon(s, objektart) === station);
}

/** Bauteil, von dem die Stelle etwas zeigt. */
export const STELLE_BAUTEIL: Readonly<Partial<Record<Stelle, BauteilTyp>>> = {
  FASSADE: 'FASSADE',
  DACH: 'DACH',
  KELLER: 'LEITUNGEN',
  HEIZUNG: 'HEIZUNG',
  SICHERUNGSKASTEN: 'ELEKTRIK',
  FENSTER: 'FENSTER',
};

/** Wo sich Feuchte zeigt. Der Keller gehört bei der Wohnung der Gemeinschaft: Ein Schaden dort ist eine Umlage, kein Mangel deiner Wohnung. */
export function feuchteOrte(objektart: Objektart): readonly Stelle[] {
  return objektart === 'ETW' ? ['BAD', 'AUSSENECKE'] : ['KELLER', 'BAD', 'AUSSENECKE'];
}

/** Diese Stellen messen etwas (Lage, Fläche) und zeigen kein Zeichen. */
export function istMessung(stelle: Stelle): stelle is 'UMGEBUNG' | 'FLAECHE' {
  return stelle === 'UMGEBUNG' || stelle === 'FLAECHE';
}

/**
 * Zu welcher Zeile deiner Akte ein Zeichen an dieser Stelle gehört. In der Wohnung zahlt Dach, Fassade, Fenster und Keller die
 * Gemeinschaft: Das ist ein Verdacht auf eine Sonderumlage. null: nur ein Eindruck, kein großer Posten.
 */
export function merkmalZu(
  stelle: Stelle,
  objektart: Objektart,
  wo?: Blick['wo'],
): Extract<Merkmal, 'GEWERKE' | 'FEUCHTE' | 'WEG'> | null {
  if (stelle === 'BAD' || stelle === 'AUSSENECKE') return 'FEUCHTE';
  if (stelle === 'KELLER') return objektart === 'ETW' ? 'WEG' : wo === 'ROHRE' ? 'GEWERKE' : 'FEUCHTE';
  if (stelle === 'HEIZUNG' || stelle === 'SICHERUNGSKASTEN') return 'GEWERKE';
  // Im eigenen Haus gibt es (noch) keinen Mangel an der Fassade: Ein Zeichen dort ist nur ein Eindruck.
  if (stelle === 'FASSADE') return objektart === 'ETW' ? 'WEG' : null;
  if (stelle === 'DACH' || stelle === 'FENSTER') return objektart === 'ETW' ? 'WEG' : 'GEWERKE';
  return null;
}

/** Stellen, die über eine Zeile deiner Akte etwas sagen. */
export function stellenZu(merkmal: 'GEWERKE' | 'FEUCHTE' | 'WEG', objektart: Objektart): Stelle[] {
  return STELLEN.filter(
    (s) =>
      merkmalZu(s, objektart) === merkmal || (s === 'KELLER' && merkmalZu(s, objektart, 'ROHRE') === merkmal),
  );
}
