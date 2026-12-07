/**
 * Steuerliche Annahmen des Spielers (Z12): Das Spiel kennt kein Brutto. Das übrige zu versteuernde Einkommen ist dein
 * Jahresnetto (Vereinfachung `VEREINFACHUNG_OHNE_BRUTTO_NETTO`), der Grenzsteuersatz der Variante A kommt aus der Registry.
 */
import { pw } from '../parameter/parameter.ts';
import type { SpielerSteuer } from './typen.ts';

const MONATE = 12;

export function standardSpielerSteuer(nettoMonatCent: number): SpielerSteuer {
  return {
    variante: 'A_GRENZSTEUERSATZ',
    grenzsteuersatzBp: pw('tax.est.grenzsteuersatz.standard'),
    zveUebrigJahrCent: nettoMonatCent * MONATE,
  };
}
