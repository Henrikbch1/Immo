/** Texte des Jahresberichts (S-31) und des Debriefs (S-36): Posten des Wasserfalls, Raster, Vorschläge. Aufgabenebene, nie über die Person. */
import type { KernkennzahlId, RasterId, RasterStufe, RasterZeile, WasserfallId } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro } from '../../spiel/texte.ts';

export const WASSERFALL_LABEL: Readonly<Record<WasserfallId, string>> = {
  anfang: 'Vermögen am Jahresanfang',
  tilgung: 'Getilgte Schulden',
  wertaenderung: 'Wertänderung deiner Objekte',
  cashflow: 'Geld, das dir zufloss oder fehlte',
  sonstiges: 'Kaufnebenkosten',
  ende: 'Vermögen am Jahresende',
};

export const WASSERFALL_HINWEIS: Readonly<Record<WasserfallId, string>> = {
  anfang: 'Konto plus Marktwert minus Restschulden zu Jahresbeginn.',
  tilgung:
    'Tilgung senkt deine Schulden. Das Geld dafür steckt schon im Cashflow, deshalb steht sie hier als Aufbau.',
  wertaenderung: 'Veränderung der Marktwertspanne, ohne den Kaufpreis neuer Objekte.',
  cashflow: 'Gehalt, Lebenshaltung, Mieten, Kosten, Zinsen und Tilgung zusammen.',
  sonstiges: 'Grunderwerbsteuer, Notar und Makler der Käufe im Jahr.',
  ende: 'Konto plus Marktwert minus Restschulden zu Jahresende.',
};

export const KERN_TITEL: Readonly<Record<KernkennzahlId, string>> = {
  VERMOEGEN: 'Vermögen',
  CASHFLOW_MONAT: 'Cashflow im Monat',
  RESTSCHULD: 'Restschuld',
  MARKTWERT: 'Marktwert der Objekte',
};

export const RASTER_TITEL: Readonly<Record<RasterId, string>> = {
  LIQUIDITAET: 'Liquiditätsvorsorge',
  PRUEFUNG: 'Prüfung vor dem Kauf',
  FINANZIERUNG: 'Finanzierungsstruktur',
  STREUUNG: 'Risikostreuung',
  ERTRAG: 'Ertrag',
};

export const STUFE_TEXT: Readonly<Record<RasterStufe, string>> = {
  GUT: 'Solide',
  MITTEL: 'Ausbaufähig',
  SCHWACH: 'Hier steckt Luft',
  OFFEN: 'Noch nicht bewertbar',
};

const kaeufe = (n: number) => (n === 1 ? '1 Kauf' : `${n} Käufe`);
const objekte = (n: number) => (n === 1 ? '1 Objekt' : `${n} Objekte`);
const regionen = (n: number) => (n === 1 ? '1 Region' : `${n} Regionen`);

/** Ein Satz Begründung je Zeile des Rasters; die Zahlen stammen aus dem Kern. */
export function rasterBegruendung(z: RasterZeile): string {
  const p = z.params;
  const n = (k: string) => p[k] ?? 0;
  switch (z.id) {
    case 'LIQUIDITAET':
      if (z.stufe === 'GUT')
        return `Dein Konto blieb das ganze Jahr über deiner Reserve-Schwelle von ${euro(n('schwelleCent'), true)}. Am Jahresende waren es ${euro(n('endeCent'), true)}.`;
      if (z.stufe === 'MITTEL')
        return `Am Jahresende lagen ${euro(n('endeCent'), true)} auf dem Konto, im Lauf des Jahres fiel es aber bis auf ${euro(n('tiefsterCent'), true)}, unter deine Reserve-Schwelle von ${euro(n('schwelleCent'), true)}.`;
      return n('tiefsterCent') < 0
        ? `Dein Konto war im Jahr im Minus, der tiefste Stand lag bei ${euro(n('tiefsterCent'), true)}. Eine Reserve fängt Ausfälle ab, bevor Kosten fällig werden.`
        : `Am Jahresende lagen ${euro(n('endeCent'), true)} auf dem Konto, unter deiner Reserve-Schwelle von ${euro(n('schwelleCent'), true)}.`;
    case 'PRUEFUNG':
      if (z.stufe === 'OFFEN')
        return 'Du hast in diesem Jahr kein Objekt übernommen, deshalb gibt es hier nichts zu bewerten.';
      if (z.stufe === 'GUT')
        return `Vor ${n('kaeufe') === 1 ? 'dem Kauf' : `allen ${kaeufe(n('kaeufe'))}`} hast du besichtigt und Unterlagen angefordert.`;
      if (z.stufe === 'MITTEL')
        return `Bei ${n('mitBeidem')} von ${kaeufe(n('kaeufe'))} hast du besichtigt und Unterlagen angefordert, bei den anderen fehlte einer der beiden Schritte.`;
      return 'Vor dem Kauf gab es weder eine Besichtigung noch angeforderte Unterlagen. Beides deckt Mängel auf, bevor sie Geld kosten.';
    case 'FINANZIERUNG':
      if (z.stufe === 'OFFEN') return 'Ohne Objekt gibt es keine Finanzierung zu bewerten.';
      if (z.stufe === 'GUT')
        return `Deine Darlehen machen ${formatProzentAusBp(n('beleihungBp'), 0)} des Marktwerts aus, darunter bleibt viel Abstand bei sinkenden Preisen.`;
      if (z.stufe === 'MITTEL')
        return `Deine Darlehen machen ${formatProzentAusBp(n('beleihungBp'), 0)} des Marktwerts aus. Der Abstand bei sinkenden Preisen wird kleiner.`;
      return `Deine Darlehen machen ${formatProzentAusBp(n('beleihungBp'), 0)} des Marktwerts aus. Fällt der Marktwert, bleibt wenig Abstand zur Restschuld.`;
    case 'STREUUNG':
      if (z.stufe === 'OFFEN') return 'Ohne Objekt gibt es nichts zu streuen.';
      if (z.stufe === 'GUT')
        return `Du hast ${objekte(n('objekte'))} in ${regionen(n('regionen'))}. Leerstand oder ein Preisrückgang trifft nicht alles zugleich.`;
      return n('objekte') === 1
        ? 'Dein Bestand besteht aus einem Objekt. Fällt die Miete aus, fehlt der ganze Ertrag. Am Anfang ist das normal.'
        : `Du hast ${objekte(n('objekte'))}, aber alle in einer Region. Eine Marktlage trifft sie dann gemeinsam.`;
    case 'ERTRAG':
      if (z.stufe === 'OFFEN') return 'Ohne Objekt gibt es keinen Ertrag zu bewerten.';
      if (z.stufe === 'GUT')
        return `Deine Objekte brachten ${euro(n('cashflowCent'), true)} nach Zins, Tilgung und Rücklage.`;
      if (z.stufe === 'MITTEL')
        return 'Deine Objekte trugen sich genau: nach Zins, Tilgung und Rücklage blieb nichts übrig.';
      return `Deine Objekte kosteten ${euro(-n('cashflowCent'), true)} mehr, als sie einbrachten, nach Zins, Tilgung und Rücklage. Im Kaufjahr kann das daran liegen, dass nur ein Teil des Jahres vermietet war.`;
  }
}

/** Reflexionsfrage des Jahresberichts: je Dimension eine, genau eine wird gestellt. */
export const REFLEXION: Readonly<Record<RasterId | 'ALLGEMEIN', string>> = {
  LIQUIDITAET: 'Wie viele Monate ohne Miete würdest du mit deiner heutigen Reserve überbrücken?',
  PRUEFUNG: 'Welche Prüfung machst du vor dem nächsten Kauf als Erstes?',
  FINANZIERUNG: 'Wie ändert sich deine Rate, wenn die Anschlussfinanzierung deutlich teurer wird?',
  STREUUNG: 'Was passiert mit deinem Ertrag, wenn dein wichtigstes Objekt ein halbes Jahr leer steht?',
  ERTRAG:
    'Welche Miete oder welche Kosten prüfst du zuerst, damit nach Zins, Tilgung und Rücklage etwas bleibt?',
  ALLGEMEIN:
    'Welche Entscheidung dieses Jahres würdest du mit dem heutigen Wissen noch einmal gleich treffen?',
};

export const VORSCHLAG: Readonly<Record<RasterId, string>> = {
  LIQUIDITAET: 'Vor dem nächsten Kauf meine Reserve aufstocken.',
  PRUEFUNG: 'Vor jedem Kauf besichtigen und Unterlagen anfordern.',
  FINANZIERUNG: 'Beim nächsten Darlehen mehr Eigenkapital einsetzen.',
  STREUUNG: 'Beim nächsten Kauf eine andere Region prüfen.',
  ERTRAG: 'Vor dem Kauf Miete und Kosten noch einmal nachrechnen.',
};

export const KARTEN_TITEL: readonly string[] = [
  'Dein Jahr in Zahlen',
  'Was war geplant?',
  'Was ist passiert?',
  'Wie sah es in fünf Bereichen aus?',
  'Was machst du anders?',
];
