/** Geschlossene Akte (Z27 T5): Texte zu einem verkauften Objekt. Reine Funktionen, ohne React. */
import type { AkteTeil, GeschlosseneAkte } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro } from '../../spiel/texte.ts';

export const AKTE_TEXT: Readonly<Record<AkteTeil, { titel: string; was: string }>> = {
  NEBENKOSTEN: { titel: 'Kaufnebenkosten', was: 'Grunderwerbsteuer, Notar, Makler und Prüfungen' },
  MIETE: { titel: 'Kaltmiete', was: 'alles, was an Kaltmiete eingegangen ist' },
  KOSTEN: {
    titel: 'Laufende Kosten',
    was: 'Hausgeld oder Betriebskosten, Verwaltung und Versicherung, abzüglich dessen, was Mieter dafür zahlten',
  },
  ARBEITEN: {
    titel: 'Arbeiten am Haus',
    was: 'Reparaturen, Erneuerungen und Sonderumlagen, abzüglich Förderung und Versicherung',
  },
  ZINS: { titel: 'Zinsen', was: 'Zinsen deiner Darlehen, ohne Tilgung' },
  PREIS: {
    titel: 'Verkaufspreis minus Einkauf',
    was: 'was sich der Preis zwischen Kauf und Verkauf verändert hat',
  },
  VERKAUF: {
    titel: 'Verkaufskosten',
    was: 'Makler oder Inserat, Löschung im Grundbuch und Entschädigung der Bank',
  },
  STEUER: { titel: 'Steuer auf den Gewinn', was: 'beim Verkauf geschätzt, der Steuerbescheid rechnet genau' },
};

/** „7 Jahren und 3 Monaten“, „1 Jahr“, „8 Monaten“ (Dativ nach „nach“). */
export function dauerDativ(monate: number): string {
  const j = Math.floor(monate / 12);
  const m = monate % 12;
  const jahre = j === 0 ? '' : `${j}\u00a0${j === 1 ? 'Jahr' : 'Jahren'}`;
  const rest = m === 0 && j > 0 ? '' : `${m}\u00a0${m === 1 ? 'Monat' : 'Monaten'}`;
  return [jahre, rest].filter(Boolean).join(' und ');
}

/** Das Ergebnis in ein bis zwei Sätzen. */
export function akteText(a: GeschlosseneAkte): string {
  const nach = `Nach ${dauerDativ(a.monate)}`;
  const haupt =
    a.gewinnCent >= 0
      ? `${nach} bleiben dir ${euro(a.gewinnCent, true)} Gewinn.`
      : `${nach} hast du ${euro(-a.gewinnCent, true)} verloren.`;
  return a.schnittJeJahrBp === null
    ? haupt
    : `${haupt} Im Schnitt sind das ${formatProzentAusBp(a.schnittJeJahrBp, 1)} im Jahr auf die ${euro(a.eingesetztCent, true)}, die du beim Kauf selbst gezahlt hast.`;
}

/** Was der Markt seit dem Verkauf gemacht hat; `null`, solange es nichts zu sagen gibt. */
export function marktSeither(a: GeschlosseneAkte, ort: string): string | null {
  const bp = a.marktSeitherBp;
  if (bp === null) return null;
  // Unter einem Prozent ist es Rauschen.
  if (Math.abs(bp) < 100) return `Seit dem Verkauf haben sich die Preise in ${ort} kaum verändert.`;
  return `Seit dem Verkauf sind die Preise in ${ort} um ${formatProzentAusBp(Math.abs(bp), 0)} ${bp > 0 ? 'gestiegen' : 'gefallen'}.`;
}
