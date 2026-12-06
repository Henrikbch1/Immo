/**
 * Musterprüfung (03 §3.8.2): fünf Schritte mit den echten Werten eines Angebots, gerechnet mit demselben
 * `kalkuliere` und denselben Kennzahl-Schlüsseln wie der Kalkulator (AK-K2-2). Stufe 1 zeigt jede Lösung, Stufe 2 lässt
 * zwei Schritte selbst rechnen und antwortet sofort konkret, Stufe 3 gibt nur die Prüfliste.
 */
import type { Kalkulation, Kennzahl } from '@immo/sim-core';
import { formatEuro } from '@immo/ui';
import { formatWert } from '../texte/kennzahlen.ts';

export type Stufe = 1 | 2 | 3;

export interface MusterSchritt {
  nr: 1 | 2 | 3 | 4 | 5;
  titel: string;
  aufgabe: string;
  /** Lösung als Satz mit echten Werten. */
  loesung: string;
  /** Kennzahl, die der Schritt lehrt und die in der Erklär-Karte aufgeht. */
  schluessel: string;
  /** Wert der Lösung in Cent (Schritte, die selbst gerechnet werden können), sonst `null`. */
  loesungCent: number | null;
  warum: string;
}

const euro = (cent: number) => formatEuro(cent, { ganz: true });

function monat(k: Kennzahl): number {
  return Math.round(k.wert / 12);
}

/** Die fünf Schritte zu einer Kalkulation. */
export function musterSchritte(r: Kalkulation): MusterSchritt[] {
  const jahresmiete = r.bierdeckel.jahresmiete;
  const rate = Math.round((r.zinsJahr1.wert + r.tilgungJahr1.wert) / 12);
  const nu = r.nuKostenJahr;
  return [
    {
      nr: 1,
      titel: 'Bierdeckel',
      aufgabe: 'Wie hoch ist die Bruttomietrendite, und wie viele Jahresmieten kostet das Objekt?',
      loesung: `Kaltmiete ${euro(monat(jahresmiete))} im Monat mal zwölf sind ${euro(jahresmiete.wert)} im Jahr. Geteilt durch den Kaufpreis ergibt das ${formatWert(r.bierdeckel.bruttorendite.wert, 'BP')}. Das Objekt kostet das ${formatWert(r.bierdeckel.faktor.wert, 'FAKTOR')}-Fache der Jahresmiete.`,
      schluessel: 'rendite.brutto',
      loesungCent: null,
      warum: 'Der Bierdeckel sortiert in Sekunden aus. Er kennt weder Nebenkosten noch Zinsen.',
    },
    {
      nr: 2,
      titel: 'Nebenkosten',
      aufgabe: 'Was kostet der Kauf wirklich, wenn du die Kaufnebenkosten dazurechnest?',
      loesung: `Zum Kaufpreis kommen ${euro(r.knk.summe.wert)} Kaufnebenkosten (Grunderwerbsteuer, Notar und Grundbuch, Makler). Insgesamt brauchst du ${euro(r.gesamtkosten.wert)}.`,
      schluessel: 'knk.summe',
      loesungCent: r.gesamtkosten.wert,
      warum:
        'Die Nebenkosten bringst du in der Regel aus Eigenkapital auf. Die Bank finanziert sie meist nicht mit.',
    },
    {
      nr: 3,
      titel: 'Laufende Kosten',
      aufgabe: 'Was bleibt von der Miete im Monat, wenn du die nicht umlagefähigen Kosten abziehst?',
      loesung: `Von ${euro(monat(jahresmiete))} Miete gehen ${euro(monat(nu))} nicht umlagefähige Kosten im Monat ab. Es bleiben ${euro(monat(r.kaskade.operativ))} vor Zinsen und Tilgung.`,
      schluessel: r.kaskade.operativ.schluessel,
      loesungCent: monat(r.kaskade.operativ),
      warum: 'Hausgeld, Verwaltung und Rücklage trägst du auch dann, wenn die Wohnung leer steht.',
    },
    {
      nr: 4,
      titel: 'Finanzierung',
      aufgabe: 'Wie hoch ist die Monatsrate für das Darlehen aus Zins und Tilgung?',
      loesung: `Bei einem Darlehen von ${euro(r.darlehen.wert)} zahlst du im ersten Jahr im Schnitt ${euro(rate)} im Monat an die Bank.`,
      schluessel: r.zinsJahr1.schluessel,
      loesungCent: rate,
      warum:
        'Zins und Tilgung zusammen ergeben die Rate. Die Tilgung baut Vermögen auf, kostet aber Liquidität.',
    },
    {
      nr: 5,
      titel: 'Ergebnis',
      aufgabe: 'Was bleibt im Monat nach der Finanzierung? Reicht deine Reserve, wenn es negativ ist?',
      loesung: `Nach Zinsen und Tilgung bleiben ${euro(monat(r.kaskade.nachFinanzierung))} im Monat. Ist die Zahl negativ, legst du jeden Monat zu und brauchst dafür Reserve.`,
      schluessel: r.kaskade.nachFinanzierung.schluessel,
      loesungCent: monat(r.kaskade.nachFinanzierung),
      warum: 'Diese Zahl entscheidet, ob du das Objekt halten kannst, wenn etwas schiefgeht.',
    },
  ];
}

/** Die Schritte, die in Stufe 2 selbst gerechnet werden (3 und 5 laut 03 §3.8.2: Laufende Kosten und Ergebnis). */
export const SELBST_SCHRITTE: readonly MusterSchritt['nr'][] = [3, 5];

export const PRUEFLISTE: readonly string[] = [
  'Bruttomietrendite und Faktor: Wie teuer ist das Objekt im Verhältnis zur Miete?',
  'Kaufnebenkosten: Reicht das Eigenkapital für den ganzen Kauf?',
  'Laufende Kosten: Was bleibt vor Zinsen von der Miete?',
  'Rate und Zinsbindung: Was zahlst du der Bank, und was kommt nach der Bindung?',
  'Cashflow nach Finanzierung: Kannst du das Objekt auch mit Leerstand halten?',
];

export type Rueckmeldung = { art: 'richtig' | 'fast' | 'falsch'; text: string };

/** Sofortige, konkrete Rückmeldung zur eigenen Antwort (in Cent); Toleranz 1 Prozent der Lösung, mindestens 1 Euro. */
export function pruefeAntwort(schritt: MusterSchritt, antwortCent: number): Rueckmeldung {
  const soll = schritt.loesungCent;
  if (soll === null) return { art: 'falsch', text: 'Dieser Schritt hat keine Zahl zum Prüfen.' };
  const abstand = Math.abs(antwortCent - soll);
  const toleranz = Math.max(100, Math.round(Math.abs(soll) / 100));
  if (abstand <= toleranz) return { art: 'richtig', text: `Richtig: ${euro(soll)}.` };
  const richtung = antwortCent > soll ? 'zu hoch' : 'zu niedrig';
  const hinweis =
    schritt.nr === 3
      ? ' Hast du die nicht umlagefähigen Kosten abgezogen?'
      : schritt.nr === 5
        ? ' Hast du Zins und Tilgung abgezogen?'
        : '';
  if (abstand <= Math.abs(soll) / 4 + 100)
    return {
      art: 'fast',
      text: `Fast: Deine Antwort ist um ${euro(abstand)} ${richtung}. Richtig sind ${euro(soll)}.${hinweis}`,
    };
  return {
    art: 'falsch',
    text: `Das weicht um ${euro(abstand)} ab (${richtung}). Richtig sind ${euro(soll)}.${hinweis}`,
  };
}
