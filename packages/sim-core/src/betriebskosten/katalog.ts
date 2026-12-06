/**
 * Katalog der Kostenarten (12 §2.1 und §2.2): Nummer im § 2 BetrKV, Umlagefähigkeit, Standardschlüssel und
 * Eigentümerkonto für alles, was nicht auf den Mieter geht. Der Katalog ist Daten, keine Logik; Stichtage kommen aus
 * den Parametern `opex.stichtag.*`.
 */
import { type MonthIndex, monthIndex } from '../kern/kalender.ts';
import { type ParameterId, pw } from '../parameter/parameter.ts';
import type { BetrkvNr, KostenArt, Schluessel } from './typen.ts';

export interface BetrkvKatalogEintrag {
  art: KostenArt;
  /** Nummer des § 2 BetrKV; `null`, wenn die Art dort nicht genannt oder ausdrücklich ausgeschlossen ist. */
  nr: BetrkvNr | null;
  umlagefaehig: boolean;
  schluessel: Schluessel;
  /** Eigentümerkonto (12 §2.2), auf dem die Position bleibt, wenn die Prüfkette scheitert. */
  konto: string;
  /** Code für die Begründung in der Oberfläche. */
  grund: string;
}

type Zeile = readonly [KostenArt, BetrkvNr | null, boolean, Schluessel, string, string];

const ZEILEN: readonly Zeile[] = [
  ['GRUNDSTEUER', 1, true, 'FLAECHE', 'kosten_grundsteuer', 'betrkv.nr1'],
  ['WASSER', 2, true, 'VERBRAUCH', 'kosten_betrieb', 'betrkv.nr2'],
  ['ENTWAESSERUNG', 3, true, 'VERBRAUCH', 'kosten_betrieb', 'betrkv.nr3'],
  ['HEIZUNG', 4, true, 'VERBRAUCH', 'kosten_betrieb', 'betrkv.nr4'],
  ['WARMWASSER', 5, true, 'VERBRAUCH', 'kosten_betrieb', 'betrkv.nr5'],
  ['AUFZUG', 7, true, 'FLAECHE', 'kosten_betrieb', 'betrkv.nr7'],
  ['MUELL', 8, true, 'FLAECHE', 'kosten_betrieb', 'betrkv.nr8'],
  ['REINIGUNG', 9, true, 'FLAECHE', 'kosten_betrieb', 'betrkv.nr9'],
  ['GARTEN', 10, true, 'FLAECHE', 'kosten_betrieb', 'betrkv.nr10'],
  ['STROM', 11, true, 'FLAECHE', 'kosten_betrieb', 'betrkv.nr11'],
  ['SCHORNSTEIN', 12, true, 'EINHEIT', 'kosten_betrieb', 'betrkv.nr12'],
  ['VERSICHERUNG', 13, true, 'FLAECHE', 'kosten_betrieb', 'betrkv.nr13'],
  ['HAUSWART', 14, true, 'FLAECHE', 'kosten_betrieb', 'betrkv.nr14'],
  ['ANTENNE', 15, true, 'EINHEIT', 'kosten_betrieb', 'betrkv.nr15'],
  ['WAESCHE', 16, true, 'VERBRAUCH', 'kosten_betrieb', 'betrkv.nr16'],
  ['SONSTIGE', 17, true, 'EINHEIT', 'kosten_betrieb', 'betrkv.nr17'],
  ['VERWALTUNG', null, false, 'MEA', 'kosten_verwaltung', 'nicht.verwaltung'],
  ['KONTOFUEHRUNG', null, false, 'MEA', 'kosten_verwaltung', 'nicht.kontofuehrung'],
  ['VERSAMMLUNG', null, false, 'MEA', 'kosten_verwaltung', 'nicht.versammlung'],
  ['VERWALTUNGSPAUSCHALE', null, false, 'FLAECHE', 'kosten_verwaltung', 'nicht.pauschale'],
  ['INSTANDHALTUNG', null, false, 'MEA', 'kosten_instandhaltung', 'nicht.instandhaltung'],
  ['MODERNISIERUNG', null, false, 'MEA', 'invest_modernisierung', 'nicht.modernisierung'],
  ['ANSCHAFFUNG', null, false, 'MEA', 'invest_anschaffung', 'nicht.anschaffung'],
  ['RUECKLAGE', null, false, 'MEA', 'hausgeld_ruecklage', 'nicht.ruecklage'],
  ['SONDERUMLAGE', null, false, 'MEA', 'sonderumlage', 'nicht.sonderumlage'],
  ['VERSICHERUNG_NU', null, false, 'FLAECHE', 'kosten_versicherung_nu', 'nicht.versicherung'],
  ['CO2_VERMIETER', null, false, 'FLAECHE', 'kosten_co2', 'nicht.co2'],
  ['KABEL_GRUNDGEBUEHR', null, false, 'EINHEIT', 'kosten_betrieb', 'nicht.kabel'],
  ['RAUCHMELDER_MIETE', null, false, 'EINHEIT', 'kosten_betrieb', 'nicht.rauchmelderMiete'],
  ['LEERSTAND', null, false, 'FLAECHE', 'kosten_leerstand', 'nicht.leerstand'],
];

export const BETRKV_KATALOG: Readonly<Record<KostenArt, BetrkvKatalogEintrag>> = Object.fromEntries(
  ZEILEN.map(([art, nr, umlagefaehig, schluessel, konto, grund]) => [
    art,
    { art, nr, umlagefaehig, schluessel, konto, grund },
  ]),
) as Record<KostenArt, BetrkvKatalogEintrag>;

/** Parameter, der die Regel einer Stufe trägt (Verweis der Erklär-Karte). */
export const KATALOG_REGEL: ParameterId = 'opex.betrkv.katalog';

/** Stichtag `JJJJMM` eines `opex.stichtag.*`-Parameters als Monatsindex. */
export function stichtagMonat(
  id: 'opex.stichtag.kabelGrundgebuehr' | 'opex.stichtag.fernablesung' | 'opex.stichtag.co2Paragraf5a',
): MonthIndex {
  const w = pw(id);
  return monthIndex(Math.floor(w / 100), w % 100);
}

/** Eigentümerkonto, auf dem eine nicht umlagefähige Position bleibt. */
export function eigentuemerKonto(art: KostenArt): string {
  return BETRKV_KATALOG[art].konto;
}
