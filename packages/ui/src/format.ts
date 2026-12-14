/**
 * Zentrale Formatierung de-DE (K-01, 03 §5.1). Zahlen nie direkt mit toLocaleString formatieren.
 * Zwischen Zahl und Einheit steht ein geschütztes Leerzeichen (U+00A0).
 */
const NBSP = ' ';
/** Echtes Minuszeichen (U+2212) statt Bindestrich vor negativen Zahlen. */
const MINUS = '\u2212';

// `signDisplay: 'negative'`: kein „−0 €“ für eine negative Null oder einen Betrag, der auf null rundet.
const euroFmt = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
  signDisplay: 'negative',
});
const euroGanzFmt = new Intl.NumberFormat('de-DE', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
  signDisplay: 'negative',
});
const monatFmt = new Intl.DateTimeFormat('de-DE', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const monatLangFmt = new Intl.DateTimeFormat('de-DE', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** Betrag in Cent → „1.234,56 €“. */
export function formatEuro(cents: number, opts: { ganz?: boolean } = {}): string {
  const fmt = opts.ganz ? euroGanzFmt : euroFmt;
  return fmt
    .format(cents / 100)
    .replace(/\s/g, NBSP)
    .replace('-', MINUS);
}

/** Zahl mit fester Nachkommazahl → „1.234,5“. */
export function formatZahl(wert: number, nachkomma = 0): string {
  return new Intl.NumberFormat('de-DE', {
    minimumFractionDigits: nachkomma,
    maximumFractionDigits: nachkomma,
  })
    .format(wert)
    .replace('-', MINUS);
}

/** Basispunkte → Prozent, z. B. 400 → „4,00 %“. */
export function formatProzentAusBp(bp: number, nachkomma = 2): string {
  return `${formatZahl(bp / 100, nachkomma)}${NBSP}%`;
}

/** Jahr/Monat → „Nov. 2026“. */
export function formatMonat(jahr: number, monat: number): string {
  return monatFmt.format(Date.UTC(jahr, monat - 1, 1));
}

/** Jahr/Monat ausgeschrieben → „November 2026“ (Fließtext, Knöpfe, Überschriften). */
export function formatMonatLang(jahr: number, monat: number): string {
  return monatLangFmt.format(Date.UTC(jahr, monat - 1, 1));
}

/** Jahr/Monat getrennt für das Kalenderblatt → { monat: „Nov.“, jahr: „2026“ } (gleiche Kürzel wie formatMonat). */
export function formatMonatTeile(jahr: number, monat: number): { monat: string; jahr: string } {
  const teile = monatFmt.formatToParts(Date.UTC(jahr, monat - 1, 1));
  const wert = (typ: string) => teile.find((t) => t.type === typ)?.value ?? '';
  return { monat: wert('month'), jahr: wert('year') };
}

/**
 * Deutsche Zahleneingabe → Zahl: „300.000“, „4,5“, „1.234,56 €“, „2 %“. Ungültig → null.
 * Punkte sind Tausendertrenner, das Komma ist das Dezimalzeichen.
 */
export function parseDeZahl(eingabe: string): number | null {
  const s = eingabe.replace(/[\s\u00A0€%]/g, '');
  if (!/^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(s)) return null;
  return Number(s.replace(/\./g, '').replace(',', '.'));
}

/**
 * Setzt beim Tippen Tausenderpunkte in die ganzzahlige Stelle („1234567,5“ → „1.234.567,5“).
 * Enthält die Eingabe etwas anderes als Ziffern, Punkte, Komma, Minus oder Leerraum, bleibt sie unverändert.
 */
export function gruppiereDeEingabe(eingabe: string): string {
  if (!/^[\d.,\s\u00A0€%-]*$/.test(eingabe)) return eingabe;
  const minus = eingabe.trimStart().startsWith('-') ? '-' : '';
  const kern = eingabe.replace(/[^\d,]/g, '');
  const komma = kern.indexOf(',');
  const ganz = (komma < 0 ? kern : kern.slice(0, komma)).replace(/^0+(?=\d)/, '');
  const rest = komma < 0 ? '' : `,${kern.slice(komma + 1).replace(/,/g, '')}`;
  return `${minus}${ganz.replace(/\B(?=(\d{3})+(?!\d))/g, '.')}${rest}`;
}

/** Monate → „34 Jahre 9 Monate“. */
export function formatJahreMonate(monate: number): string {
  const j = Math.floor(monate / 12);
  const m = monate % 12;
  const teile: string[] = [];
  if (j > 0) teile.push(`${j}${NBSP}${j === 1 ? 'Jahr' : 'Jahre'}`);
  if (m > 0 || j === 0) teile.push(`${m}${NBSP}${m === 1 ? 'Monat' : 'Monate'}`);
  return teile.join(' ');
}
