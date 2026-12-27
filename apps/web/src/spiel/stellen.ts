/** Namen der 14 Stellen im Rundgang (ZR), mit Artikel für Sätze und ohne für Listen. */
import type { Stelle } from '@immo/sim-core';

export const STELLEN_NAME: Readonly<Record<Stelle, string>> = {
  UMGEBUNG: 'Umgebung',
  FASSADE: 'Fassade',
  DACH: 'Dach',
  TREPPENHAUS: 'Treppenhaus',
  KELLER: 'Keller',
  HEIZUNG: 'Heizung',
  SICHERUNGSKASTEN: 'Sicherungskasten',
  FENSTER: 'Fenster',
  BAD: 'Bad',
  KUECHE: 'Küche',
  WAENDE: 'Wände',
  AUSSENECKE: 'Außenecke',
  BODEN: 'Boden',
  FLAECHE: 'Wohnfläche',
};

/** „Dach, Heizung und Bad“ aus der kommagetrennten Liste einer Nachricht. Unbekannte Stellen fallen weg. */
export function stellenAufzaehlung(liste: string): string {
  const namen = liste
    .split(',')
    .filter((s): s is Stelle => Object.hasOwn(STELLEN_NAME, s))
    .map((s) => STELLEN_NAME[s]);
  const letzte = namen.pop();
  if (letzte === undefined) return '';
  return namen.length > 0 ? `${namen.join(', ')} und ${letzte}` : letzte;
}
