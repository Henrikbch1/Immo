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

/** Punkt mit keiner bis zwei Endziffern hinter einer ganzen Zahl: Dezimalpunkt (oder noch nicht fertig getippt). */
const DEZIMALPUNKT = /^(-?(?:\d{1,3}(?:\.\d{3})*|\d+))\.(\d{0,2})$/;

const ohneBeiwerk = (eingabe: string) => eingabe.replace(/[\s\u00A0€%]/g, '');

/**
 * Deutsche Zahleneingabe → Zahl: „300.000“, „4,5“, „1.234,56 €“, „2 %“. Ungültig → null.
 * Punkte vor drei Ziffern sind Tausendertrenner, das Komma ist das Dezimalzeichen. Ein Punkt mit ein oder zwei
 * Endziffern („4.5“) kann keine Tausendergruppe sein und gilt als Komma, statt still zu 45 zu werden (B-12).
 */
export function parseDeZahl(eingabe: string): number | null {
  const s = ohneBeiwerk(eingabe).replace(DEZIMALPUNKT, '$1,$2').replace(/,$/, '');
  if (!/^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(s)) return null;
  return Number(s.replace(/\./g, '').replace(',', '.'));
}

const gruppiert = (ziffern: string) => ziffern.replace(/^0+(?=\d)/, '').replace(/\B(?=(\d{3})+(?!\d))/g, '.');

/** Steht nach dieser Änderung ein getippter Dezimalpunkt im Feld? Punkte aus der Gruppierung zählen nicht. */
function dezimalpunktGetippt(eingabe: string, vorher: string): boolean {
  if (!DEZIMALPUNKT.test(ohneBeiwerk(eingabe))) return false;
  if (vorher !== '' && DEZIMALPUNKT.test(ohneBeiwerk(vorher))) return true;
  let vorn = 0;
  while (vorn < eingabe.length && vorn < vorher.length && eingabe[vorn] === vorher[vorn]) vorn++;
  let hinten = 0;
  const rest = Math.min(eingabe.length, vorher.length) - vorn;
  while (hinten < rest && eingabe.at(-1 - hinten) === vorher.at(-1 - hinten)) hinten++;
  return eingabe.slice(vorn, eingabe.length - hinten).includes('.');
}

/**
 * Setzt beim Tippen Tausenderpunkte in die ganzzahlige Stelle („1234567,5“ → „1.234.567,5“).
 * Enthält die Eingabe etwas anderes als Ziffern, Punkte, Komma, Minus oder Leerraum, bleibt sie unverändert.
 * Mit `vorher` (Feldinhalt vor der Änderung) bleibt ein getippter Dezimalpunkt stehen, bis klar ist, ob drei Ziffern
 * folgen: „4.5“ bleibt „4.5“, „4.500“ ist eine Tausendergruppe.
 */
export function gruppiereDeEingabe(eingabe: string, vorher?: string): string {
  if (!/^[\d.,\s\u00A0€%-]*$/.test(eingabe)) return eingabe;
  const minus = eingabe.trimStart().startsWith('-') ? '-' : '';
  if (vorher !== undefined && dezimalpunktGetippt(eingabe, vorher)) {
    const s = ohneBeiwerk(eingabe);
    const punkt = s.lastIndexOf('.');
    return `${minus}${gruppiert(s.slice(0, punkt).replace(/\D/g, ''))}${s.slice(punkt)}`;
  }
  const kern = eingabe.replace(/[^\d,]/g, '');
  const komma = kern.indexOf(',');
  const rest = komma < 0 ? '' : `,${kern.slice(komma + 1).replace(/,/g, '')}`;
  return `${minus}${gruppiert(komma < 0 ? kern : kern.slice(0, komma))}${rest}`;
}

/** Beim Verlassen des Felds: „4.5“ → „4,5“, „300.“ → „300“. So siehst du, wie die Eingabe gelesen wird. */
export function normalisiereDeEingabe(eingabe: string): string {
  if (parseDeZahl(eingabe) === null) return eingabe;
  return eingabe.trim().replace(DEZIMALPUNKT, '$1,$2').replace(/,$/, '');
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
