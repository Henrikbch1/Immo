/** Reiter „Wertentwicklung“ (Z26 T5): Texte und Zeilen zur Zerlegung des Ertrags. Reine Funktionen, ohne React. */
import type { ErtragTeil, ErtragZerlegung, Objektart } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, euroMitVorzeichen, monatLang } from '../../spiel/texte.ts';

/** Kurzer Name für Diagramm und Tabelle, dazu ein Satz, was darin steckt. */
export const TEIL_TEXT: Readonly<Record<ErtragTeil, { titel: string; was: string; artikel: string }>> = {
  EINKAUF: { titel: 'Einkauf', artikel: 'der Einkauf', was: 'Wert beim Kauf minus Preis, geschätzt' },
  NEBENKOSTEN: {
    titel: 'Kaufnebenkosten',
    artikel: 'die Kaufnebenkosten',
    was: 'Grunderwerbsteuer, Notar, Makler und Prüfungen',
  },
  MIETE: { titel: 'Kaltmiete', artikel: 'die Miete', was: 'alles, was an Kaltmiete eingegangen ist' },
  KOSTEN: {
    titel: 'Laufende Kosten',
    artikel: 'die laufenden Kosten',
    was: 'Hausgeld oder Betriebskosten, Verwaltung und Versicherung, abzüglich dessen, was Mieter dafür zahlen',
  },
  ARBEITEN: {
    titel: 'Arbeiten am Haus',
    artikel: 'die Arbeiten am Haus',
    was: 'Reparaturen, Erneuerungen und Sonderumlagen, abzüglich Förderung und Versicherung',
  },
  ZINS: { titel: 'Zinsen', artikel: 'die Zinsen', was: 'Zinsen deiner Darlehen, ohne Tilgung' },
  MARKT: {
    titel: 'Preise in der Region',
    artikel: 'der Markt',
    was: 'was der Markt seit dem Kauf verändert hat, geschätzt',
  },
  ZUSTAND: {
    titel: 'Behobene Mängel',
    artikel: 'die behobenen Mängel',
    was: 'Wert, der durch Reparaturen zurückkam, geschätzt',
  },
};

/** Teile, die etwas ausmachen, in der Reihenfolge des Kerns. */
export function sichtbareTeile(z: ErtragZerlegung) {
  return z.teile.filter((t) => t.cent !== 0);
}

function groesster(z: ErtragZerlegung, richtung: 1 | -1) {
  const t = [...z.teile].sort((a, b) => richtung * (b.cent - a.cent))[0];
  return t && t.cent * richtung > 0 ? t : null;
}

/** Ein bis zwei Sätze: was das Objekt bisher gebracht hat, auf dein eingesetztes Geld bezogen, wenn das schon etwas sagt. */
export function ertragText(z: ErtragZerlegung, art: Objektart): string {
  const was = art === 'MFH' ? 'dieses Haus' : 'diese Wohnung';
  const seit = `Seit der Übergabe im ${monatLang(z.ab)} hat dir ${was}`;
  const haupt =
    z.ertragCent >= 0
      ? `${seit} ${euro(z.ertragCent, true)} gebracht, vor Steuern.`
      : `${seit} noch nichts gebracht. Du liegst ${euro(-z.ertragCent, true)} im Minus, vor Steuern.`;
  if (z.schnittJeJahrBp === null)
    return z.ertragCent < 0
      ? `${haupt} Am Anfang ist das normal: Die Kaufnebenkosten müssen erst wieder hereinkommen.`
      : haupt;
  return `${haupt} Im Schnitt sind das ${formatProzentAusBp(z.schnittJeJahrBp, 1)} im Jahr auf die ${euro(z.eingesetztCent, true)}, die du beim Kauf selbst gezahlt hast.`;
}

/** Was am meisten geholfen und am meisten gekostet hat. */
export function treiberText(z: ErtragZerlegung): string {
  const gut = groesster(z, 1);
  const schlecht = groesster(z, -1);
  const mehrzahl = (t: ErtragTeil) => TEIL_TEXT[t].artikel.startsWith('die ') && t !== 'MIETE';
  const saetze: string[] = [];
  if (gut)
    saetze.push(
      `Am meisten ${mehrzahl(gut.teil) ? 'haben' : 'hat'} ${TEIL_TEXT[gut.teil].artikel} gebracht (${euroMitVorzeichen(gut.cent, true)}).`,
    );
  if (schlecht)
    saetze.push(
      `Am meisten gekostet ${mehrzahl(schlecht.teil) ? 'haben' : 'hat'} ${TEIL_TEXT[schlecht.teil].artikel} (${euroMitVorzeichen(schlecht.cent, true)}).`,
    );
  return saetze.join(' ');
}
