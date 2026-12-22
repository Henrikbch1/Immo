/** Monate und Beträge als Text. Eigene Datei, damit Rahmen und Startseite die übrigen Texte nicht mitladen (P-03). */
import { jahrVon, type MonthIndex, monatVon } from '@immo/sim-core';
import { formatEuro, formatMonat, formatMonatLang, formatZahl } from '@immo/ui';

const NBSP = '\u00a0';

export function monatLang(m: MonthIndex): string {
  return formatMonatLang(jahrVon(m), monatVon(m));
}

export function monatKurz(m: MonthIndex): string {
  return formatMonat(jahrVon(m), monatVon(m));
}

/** Betrag mit Vorzeichen: „+750,00 €“ bzw. „−120,00 €“ (echtes Minuszeichen). */
export function euroMitVorzeichen(cent: number, ganz = false): string {
  if (cent === 0) return formatEuro(0, { ganz });
  return `${cent > 0 ? '+' : '−'}${formatEuro(Math.abs(cent), { ganz })}`;
}

/** Betrag, negativ mit echtem Minuszeichen. */
export function euro(cent: number, ganz = false): string {
  return cent < 0 ? `−${formatEuro(-cent, { ganz })}` : formatEuro(cent, { ganz });
}

export function anzahlMonate(n: number): string {
  return n === 1 ? `1${NBSP}Monat` : `${formatZahl(n)}${NBSP}Monate`;
}

/** Dativ, für „nach“, „seit“ und „in“: „24 Monaten“. */
export function anzahlMonaten(n: number): string {
  return n === 1 ? anzahlMonate(1) : `${anzahlMonate(n)}n`;
}
