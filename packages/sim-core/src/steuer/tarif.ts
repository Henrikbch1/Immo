/**
 * Einkommensteuer 2026 und Steuerwirkung (02 §2.13, Z12). `est` liefert die Steuer auf ein zu versteuerndes Einkommen:
 * Variante A als Grenzsteuersatz mal Einkommen, `TARIF` nach § 32a EStG (fünf Zonen). Alle Rechnungen laufen mit ganzen
 * Zahlen (Euro, Koeffizienten mal 100) und werden an der Buchungsstelle auf volle Euro abgerundet (`tax.est.rundung`).
 * Ohne Solidaritätszuschlag und Kirchensteuer; die Tabelle der Zonen lebt in der Registry, nicht im Code (ADR 0009).
 */
import { abgeleitet, eingabe, type Kennzahl, type Posten } from '../kalkulation/kennzahl.ts';
import { type Bp, bp, type Cents, cents } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import type { SteuerHinweis, TarifJahrgang, Variante } from './typen.ts';

const CENT_JE_EURO = 100;
const BP_JE_EINS = 10_000;
/** Teiler der Zonen 2 und 3: (k1 mal 100 · z + k2 mal 100 · 10⁴) · z geteilt durch 100 · 10⁴ · 10⁴. */
const ZONE_TEILER = 10_000_000_000;

export type Zone = 0 | 1 | 2 | 3 | 4 | 5;

export interface EstErgebnis {
  /** Steuer in Cent, immer ein Vielfaches von 100 (volle Euro). */
  steuerCent: Cents;
  /** Angewandte Zone des Tarifs (0 bei Variante A). 1 Grundfreibetrag, 2 und 3 Progression, 4 und 5 linear. */
  zone: Zone;
  erklaerung: Kennzahl;
}

interface Tarif {
  gfbEuro: number;
  zone3Euro: number;
  zone4Euro: number;
  zone5Euro: number;
  z2k1: number;
  z2k2: number;
  z3k1: number;
  z3k2: number;
  z3c: number;
  z4satz: number;
  z4c: number;
  z5satz: number;
  z5c: number;
}

function euro(c: number): number {
  return c / CENT_JE_EURO;
}

function tarif(j: TarifJahrgang): Tarif {
  // Nur DE-2026 ist belegt (LR-22); weitere Jahrgänge bräuchten eigene Parameter-IDs.
  if (j !== 'DE-2026') throw new RangeError(`Unbekannter Tarifjahrgang: ${j}`);
  return {
    gfbEuro: euro(pw('tax.est.tarif.DE-2026.gfb')),
    zone3Euro: euro(pw('tax.est.tarif.DE-2026.zone3Beginn')),
    zone4Euro: euro(pw('tax.est.tarif.DE-2026.zone4Beginn')),
    zone5Euro: euro(pw('tax.est.tarif.DE-2026.zone5Beginn')),
    z2k1: pw('tax.est.tarif.DE-2026.zone2.k1'),
    z2k2: pw('tax.est.tarif.DE-2026.zone2.k2'),
    z3k1: pw('tax.est.tarif.DE-2026.zone3.k1'),
    z3k2: pw('tax.est.tarif.DE-2026.zone3.k2'),
    z3c: pw('tax.est.tarif.DE-2026.zone3.c'),
    z4satz: pw('tax.est.tarif.DE-2026.zone4.satz'),
    z4c: pw('tax.est.tarif.DE-2026.zone4.c'),
    z5satz: pw('tax.est.tarif.DE-2026.zone5.satz'),
    z5c: pw('tax.est.tarif.DE-2026.zone5.c'),
  };
}

/** Ganzzahlige Division mit Abrunden für nicht negative Zähler (kein Gleitkomma-Rest). */
function abgerundet(zaehler: number, nenner: number): number {
  return (zaehler - (zaehler % nenner)) / nenner;
}

/** Einkommensteuer in vollen Euro für ein zu versteuerndes Einkommen in vollen Euro (nicht negativ). */
export function tarifSteuerEuro(zvEuro: number, t: Tarif): { steuerEuro: number; zone: Zone } {
  if (zvEuro <= t.gfbEuro) return { steuerEuro: 0, zone: 1 };
  if (zvEuro < t.zone3Euro) {
    const y = zvEuro - t.gfbEuro;
    return { steuerEuro: abgerundet(y * (t.z2k1 * y + t.z2k2 * BP_JE_EINS), ZONE_TEILER), zone: 2 };
  }
  if (zvEuro < t.zone4Euro) {
    const z = zvEuro - (t.zone3Euro - 1);
    // Der konstante Summand steht in Cent; 10¹⁰ / 100 = 10⁸ rechnet ihn auf den gemeinsamen Teiler um.
    const zaehler = z * (t.z3k1 * z + t.z3k2 * BP_JE_EINS) + t.z3c * (ZONE_TEILER / CENT_JE_EURO);
    return { steuerEuro: abgerundet(zaehler, ZONE_TEILER), zone: 3 };
  }
  if (zvEuro < t.zone5Euro) {
    const zaehler = zvEuro * t.z4satz * CENT_JE_EURO - t.z4c * BP_JE_EINS;
    return { steuerEuro: abgerundet(zaehler, BP_JE_EINS * CENT_JE_EURO), zone: 4 };
  }
  const zaehler = zvEuro * t.z5satz * CENT_JE_EURO - t.z5c * BP_JE_EINS;
  return { steuerEuro: abgerundet(zaehler, BP_JE_EINS * CENT_JE_EURO), zone: 5 };
}

const HINWEISE: readonly SteuerHinweis[] = ['VEREINFACHUNG_OHNE_SOLI', 'VEREINFACHUNG_OHNE_BRUTTO_NETTO'];

/** Hinweise einer Steuerzahl je Variante (Schlüssel für die Erklär-Karte). */
export function steuerHinweise(variante: Variante, splitting = false): SteuerHinweis[] {
  if (variante === 'A_GRENZSTEUERSATZ') return [...HINWEISE, 'VEREINFACHUNG_GRENZSTEUERSATZ'];
  return splitting ? [...HINWEISE, 'VEREINFACHUNG_SPLITTING_PAAR'] : [...HINWEISE];
}

/**
 * Steuer auf ein zu versteuerndes Einkommen. Negatives Einkommen zählt als 0. Variante A: `floorToEuro(zvE × Satz)`;
 * Variante TARIF: § 32a, `zvE` zuerst auf volle Euro abgerundet; mit `splitting` (Paar, § 32a Abs. 5) das Zweifache der Steuer auf
 * die Hälfte (IC-Vault [[Ehegattensplitting]]). Variante A bleibt beim angenommenen Grenzsteuersatz.
 */
export function est(
  zvECent: Cents,
  jahrgang: TarifJahrgang,
  variante: Variante,
  grenzsteuersatzBp: Bp = bp(pw('tax.est.grenzsteuersatz.standard')),
  splitting = false,
): EstErgebnis {
  const zvEuro = abgerundet(Math.max(0, zvECent), CENT_JE_EURO);
  const herleitungZve: Posten = eingabe('zvE', zvEuro * CENT_JE_EURO, 'EUR', '×');
  if (variante === 'A_GRENZSTEUERSATZ') {
    const steuer =
      abgerundet(zvEuro * CENT_JE_EURO * grenzsteuersatzBp, BP_JE_EINS * CENT_JE_EURO) * CENT_JE_EURO;
    return {
      steuerCent: cents(steuer),
      zone: 0,
      erklaerung: abgeleitet({
        schluessel: 'steuer.est.grenzsteuersatz',
        einheit: 'EUR',
        zeitbezug: 'JAHR',
        rechenart: 'produkt',
        rundung: 'euroAb',
        herleitung: [
          herleitungZve,
          { schluessel: 'eingabe.grenzsteuersatz', op: '×', wert: grenzsteuersatzBp, einheit: 'BP' },
        ],
        vereinfachungen: steuerHinweise(variante),
      }),
    };
  }
  const halbieren = splitting ? 2 : 1;
  const { steuerEuro, zone } = tarifSteuerEuro(abgerundet(zvEuro, halbieren), tarif(jahrgang));
  const steuer = steuerEuro * halbieren * CENT_JE_EURO;
  return {
    steuerCent: cents(steuer),
    zone,
    erklaerung: abgeleitet({
      schluessel: `steuer.est.tarif.${jahrgang}`,
      einheit: 'EUR',
      zeitbezug: 'JAHR',
      rechenart: 'summe',
      herleitung: [eingabe(`zone${zone}`, steuer, 'EUR')],
      vereinfachungen: steuerHinweise(variante, splitting),
    }),
  };
}

export interface Steuerwirkung {
  /** Positiv: Nachzahlung, negativ: Erstattung. Vielfaches von 100. */
  wirkungCent: Cents;
  steuerMitErgebnisCent: Cents;
  steuerOhneErgebnisCent: Cents;
  /** Ein Verlust war größer als das übrige Einkommen: die Erstattung ist auf dessen Steuer begrenzt (MVP, LR-27). */
  verlustUeberschuss: boolean;
  erklaerung: Kennzahl;
}

/**
 * Wirkung des Ergebnisses aus Vermietung auf die Steuer: `est(zvE + Σ VV) − est(zvE)`. Ein Verlust mindert die Steuer auf das
 * übrige Einkommen, höchstens bis zu dessen Steuer (die Differenz ist nach unten durch `est(zvE)` begrenzt).
 */
export function steuerwirkung(
  zveUebrigCent: Cents,
  summeVvCent: Cents,
  jahrgang: TarifJahrgang,
  variante: Variante,
  grenzsteuersatzBp: Bp = bp(pw('tax.est.grenzsteuersatz.standard')),
  splitting = false,
): Steuerwirkung {
  const ohne = est(zveUebrigCent, jahrgang, variante, grenzsteuersatzBp, splitting);
  const mit = est(cents(zveUebrigCent + summeVvCent), jahrgang, variante, grenzsteuersatzBp, splitting);
  const hinweise: SteuerHinweis[] = [
    ...steuerHinweise(variante, splitting),
    'VEREINFACHUNG_OHNE_VERLUSTVORTRAG',
  ];
  const verlustUeberschuss = zveUebrigCent + summeVvCent < 0;
  return {
    wirkungCent: cents(mit.steuerCent - ohne.steuerCent),
    steuerMitErgebnisCent: mit.steuerCent,
    steuerOhneErgebnisCent: ohne.steuerCent,
    verlustUeberschuss,
    erklaerung: abgeleitet({
      schluessel: 'steuer.wirkung',
      einheit: 'EUR',
      zeitbezug: 'JAHR',
      rechenart: 'summe',
      herleitung: [
        eingabe('steuerMitErgebnis', mit.steuerCent, 'EUR'),
        eingabe('steuerOhneErgebnis', ohne.steuerCent, 'EUR', '−'),
      ],
      aus: [mit.erklaerung, ohne.erklaerung],
      vereinfachungen: hinweise,
    }),
  };
}
