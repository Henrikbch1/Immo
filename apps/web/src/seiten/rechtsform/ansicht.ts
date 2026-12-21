/**
 * Ansicht des Rechners „Privat oder GmbH“ (Z22): Namen der Formen, Schlüssel der Erklär-Karten und die Aussage über dem
 * Vergleich. Reine Funktionen, damit sie ohne DOM testbar sind.
 */
import type { Rechtsform, RechtsformErgebnis } from '@immo/sim-core';

export const FORM_NAME: Record<Rechtsform, string> = {
  PRIVAT: 'Privat',
  GMBH: 'GmbH',
  HOLDING: 'Holding mit GmbH',
};

/** Kennzahl hinter der Zeile „Steuern“ je Form (Erklär-Karte). */
export const STEUER_SCHLUESSEL: Record<Rechtsform, string> = {
  PRIVAT: 'rechtsform.privat.steuer',
  GMBH: 'rechtsform.gmbh.steuerGesamt',
  HOLDING: 'rechtsform.holding.steuerGesamt',
};

/** Form mit dem höchsten Wert; bei Gleichstand die erste (privat vor GmbH vor Holding). */
export function beste(
  ergebnisse: readonly RechtsformErgebnis[],
  wert: (r: RechtsformErgebnis) => number,
): Rechtsform | null {
  let top: RechtsformErgebnis | null = null;
  for (const r of ergebnisse) if (!top || wert(r) > wert(top)) top = r;
  return top?.form ?? null;
}

/** Ein oder zwei Sätze über dem Vergleich, ohne Empfehlung. */
export function aussage(ergebnisse: readonly RechtsformErgebnis[]): string {
  const meist = beste(ergebnisse, (r) => r.nachSteuerCent);
  const privat = beste(ergebnisse, (r) => r.davonPrivatCent);
  if (!meist) return '';
  const satz1 =
    meist === 'PRIVAT'
      ? 'Bei diesen Annahmen bleibt privat am meisten nach Steuern und Kosten.'
      : `Bei diesen Annahmen bleibt mit der Form „${FORM_NAME[meist]}“ am meisten nach Steuern und Kosten.`;
  const holding =
    meist === 'HOLDING' ? ' Die Steuer auf dem Weg aus der Holding zu dir ist dabei nicht gerechnet.' : '';
  if (meist === 'PRIVAT' || !privat || privat === meist) return `${satz1}${holding}`;
  return `${satz1} Bei dir privat kommt aber mit der Form „${FORM_NAME[privat]}“ am meisten an, weil das Geld sonst in der Gesellschaft bleibt.${holding}`;
}

/** Überschüsse für die Tabelle „Ab welchem Überschuss?“ in Cent. */
export const STUFEN_CENT = [1_000_000, 2_500_000, 5_000_000, 10_000_000, 20_000_000] as const;
