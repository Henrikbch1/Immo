/**
 * Texte zum Spielzustand (03 §3.1: der Rechenkern liefert Codes und Zahlen, die UI formuliert).
 * Du-Form, keine Gedankenstriche, keine Mittelpunkte als Trenner. Beträge nur über `@immo/ui`.
 */
import {
  type Beschaeftigung,
  type BuchungsArt,
  type FehlerCode,
  type Haushalt,
  jahrVon,
  type MonthIndex,
  monatVon,
  type Nachricht,
  type NachrichtCode,
  type NachrichtStatus,
  plusMonate,
  type Spielstand,
  type StartprofilId,
} from '@immo/sim-core';
import { formatEuro, formatMonat, formatMonatLang, formatZahl } from '@immo/ui';
import type { WeiterMeldung } from './store.ts';

const NBSP = ' ';

export function monatLang(m: MonthIndex): string {
  return formatMonatLang(jahrVon(m), monatVon(m));
}

export function monatKurz(m: MonthIndex): string {
  return formatMonat(jahrVon(m), monatVon(m));
}

/** Betrag mit Vorzeichen: „+750,00 €“ bzw. „−120,00 €“ (echtes Minuszeichen). */
export function euroMitVorzeichen(cent: number): string {
  if (cent === 0) return formatEuro(0);
  return `${cent > 0 ? '+' : '−'}${formatEuro(Math.abs(cent))}`;
}

/** Betrag, negativ mit echtem Minuszeichen. */
export function euro(cent: number, ganz = false): string {
  return cent < 0 ? `−${formatEuro(-cent, { ganz })}` : formatEuro(cent, { ganz });
}

export function anzahlMonate(n: number): string {
  return n === 1 ? `1${NBSP}Monat` : `${formatZahl(n)}${NBSP}Monate`;
}

export const PROFIL_TEXTE: Readonly<Record<StartprofilId, { name: string; kurz: string }>> = {
  S1: {
    name: 'Einsteiger 2026',
    kurz: 'Angestellt und unbefristet. Die erste Wohnung mit genug Puffer.',
  },
  S2: {
    name: 'Paar mit zwei Einkommen',
    kurz: 'Zwei Gehälter und mehr Eigenkapital. Größere Objekte sind früher erreichbar.',
  },
  S3: {
    name: 'Wenig Eigenkapital, gutes Einkommen',
    kurz: 'Das Eigenkapital reicht kaum für die Kaufnebenkosten. Hier lernst du Kreditrahmen und Hebel.',
  },
  S4: {
    name: 'Selbständig',
    kurz: 'Das Netto schwankt von Monat zu Monat. Banken prüfen strenger, ein Puffer zählt doppelt.',
  },
  S5: {
    name: 'Mit Bestand',
    kurz: 'Ihr habt eine schuldenfreie Eigentumswohnung geerbt. Sie kommt mit Sprint Z8 in den Bestand.',
  },
  S6: {
    name: 'Mein echtes Profil',
    kurz: 'Du trägst deine eigenen Zahlen ein. Sie bleiben auf diesem Gerät.',
  },
};

export const HAUSHALT_TEXT: Readonly<Record<Haushalt, string>> = { SINGLE: 'Single', PAAR: 'Paar' };
export const BESCHAEFTIGUNG_TEXT: Readonly<Record<Beschaeftigung, string>> = {
  ANGESTELLT: 'angestellt',
  SELBSTAENDIG: 'selbständig',
};

export const BUCHUNG_TEXT: Readonly<Record<BuchungsArt, string>> = {
  START: 'Startkapital',
  GEHALT: 'Gehalt',
  LEBENSHALTUNG: 'Lebenshaltung',
  KORREKTUR: 'Korrektur',
};

type Param = Nachricht['params'];
const zahl = (p: Param, k: string): number => {
  const v = p[k];
  return typeof v === 'number' ? v : 0;
};

function startkapital(stand: Spielstand): number {
  return stand.journal.find((b) => b.art === 'START')?.betragCent ?? 0;
}

interface NachrichtText {
  titel: (n: Nachricht) => string;
  /** Absätze. `stand` liefert Zusammenhang, den die Nachricht nicht selbst trägt (Profil, Region). */
  text: (n: Nachricht, stand: Spielstand) => string[];
}

export const NACHRICHT_TEXTE: Readonly<Record<NachrichtCode, NachrichtText>> = {
  WILLKOMMEN: {
    titel: () => 'Dein Spiel beginnt',
    text: (n, s) => [
      `Es ist ${monatLang(n.monat)}. Du startest als ${PROFIL_TEXTE[s.meta.profilId].name} in ${s.spieler.regionName}. Auf deinem Konto liegen ${formatEuro(startkapital(s))}.`,
      'Jeden Monat geht dein Gehalt ein und die Lebenshaltung ab. Mit „Weiter“ schließt du einen Monat ab, das Kalenderblatt oben zeigt, wo du stehst.',
      'Den Markt mit echten Angeboten gibt es ab Sprint Z6. Bis dahin kannst du Monate vorspulen und mit dem Kalkulator üben.',
    ],
  },
  ERBE_ETW_FOLGT: {
    titel: () => 'Eure geerbte Wohnung',
    text: () => [
      'Ihr habt eine Eigentumswohnung geerbt, ohne Schulden darauf.',
      'Sie kommt mit Sprint Z8 in deinen Bestand. Bis dahin bringt sie keine Miete und zählt nicht im Kontostand.',
    ],
  },
  MONATSABSCHLUSS: {
    titel: (n) => `Monatsabschluss ${monatLang(n.monat)}`,
    text: (n) => {
      const saldo = zahl(n.params, 'saldoCent');
      return [
        `Eingegangen sind ${formatEuro(zahl(n.params, 'einnahmenCent'))}, ausgegeben ${formatEuro(zahl(n.params, 'ausgabenCent'))}.`,
        saldo >= 0
          ? `Am Ende des Monats bleiben ${formatEuro(saldo)} übrig. Dein Konto steht bei ${euro(zahl(n.params, 'kontostandCent'))}.`
          : `Du hast ${formatEuro(-saldo)} mehr ausgegeben als eingenommen. Dein Konto steht bei ${euro(zahl(n.params, 'kontostandCent'))}.`,
      ];
    },
  },
  NEUES_JAHR: {
    titel: (n) => `Das Jahr ${zahl(n.params, 'jahr')} beginnt`,
    text: (n) => [
      `Mit dem Januar beginnt ${zahl(n.params, 'jahr')}. Für dein Konto ändert sich dadurch noch nichts.`,
      'Sobald du vermietest, kommen zum Jahreswechsel Nebenkostenabrechnung und Steuererklärung dazu.',
    ],
  },
  KONTO_NEGATIV: {
    titel: () => 'Dein Konto ist im Minus',
    text: (n) => [
      `Nach dem Monatsabschluss ${monatLang(zahl(n.params, 'monat') as MonthIndex)} steht dein Konto bei ${euro(zahl(n.params, 'saldoCent'))}.`,
      'Deine Lebenshaltung ist höher als dein Netto. Einen Dispokredit gibt es im Spiel noch nicht, das Minus wächst also jeden Monat weiter.',
    ],
  },
};

/** Beschriftung der Antwortmöglichkeiten (Options-IDs des Kerns). */
export const OPTION_TEXTE: Readonly<Record<string, string>> = {
  verstanden: 'Verstanden, ich spiele weiter',
};

export function optionText(id: string): string {
  return OPTION_TEXTE[id] ?? id;
}

/** Status als Wort (das Icon steht daneben, nie Farbe allein). */
export function statusText(n: Nachricht): string {
  const t: Record<NachrichtStatus, string> = {
    OFFEN: 'offen',
    INFO: n.gelesen ? 'gelesen' : 'neu',
    ENTSCHIEDEN: 'entschieden',
    VERFALLEN: 'verpasst',
  };
  return t[n.status];
}

export const FEHLER_TEXTE: Readonly<Record<FehlerCode, string>> = {
  MONAT_FALSCH: 'Der Monat hat sich inzwischen geändert. Öffne die Nachricht bitte noch einmal.',
  ID_FALSCH: 'Der Spielstand hat sich inzwischen geändert. Versuch es bitte noch einmal.',
  NACHRICHT_UNBEKANNT: 'Diese Nachricht gibt es in deinem Spiel nicht.',
  NICHT_OFFEN: 'Diese Entscheidung ist schon erledigt.',
  OPTION_UNBEKANNT: 'Wähle bitte eine der angebotenen Möglichkeiten.',
  BETRAG_UNGUELTIG: 'Bitte einen Betrag größer als 0 eingeben.',
  BETRAG_ZU_HOCH: 'Der Betrag ist höher, als das Spiel zulässt.',
};

export const LADEFEHLER_TEXTE: Readonly<Record<'PRUEFSUMME' | 'SCHEMA' | 'REGELSTAND' | 'LESEN', string>> = {
  PRUEFSUMME:
    'Dein gespeichertes Spiel ließ sich nicht laden: Die Prüfsumme passt nicht zum Inhalt, die Daten sind beschädigt.',
  SCHEMA: 'Dein gespeichertes Spiel stammt aus einer älteren Version und lässt sich nicht mehr öffnen.',
  REGELSTAND:
    'Dein gespeichertes Spiel wurde mit einem anderen Regelstand gerechnet, zum Beispiel mit anderen Steuer- oder Mietregeln. Mit den Regeln dieser Version lässt es sich nicht sauber weiterspielen.',
  LESEN:
    'Der Speicher des Browsers ließ sich nicht lesen. Im privaten Modus speichern manche Browser nichts.',
};

/** Meldung, wenn das Löschen des Slots scheiterte (`SpielZustand.loeschfehler`), mit dem nächsten Schritt. */
export const LOESCHFEHLER_TEXT =
  'Der Spielstand ließ sich nicht löschen. Du kannst trotzdem ein neues Spiel beginnen: Es läuft im Speicher und ersetzt den alten Stand, sobald das Speichern klappt. Bleibt die Meldung, lösche die Daten dieser Seite in den Einstellungen deines Browsers.';

/** Satz zum Ergebnis von „Weiter“; `link` zeigt auf eine offene Entscheidung. */
export function weiterMeldungText(m: WeiterMeldung): { text: string; sichtbar: boolean } {
  if (m.simulierteMonate === 0 && m.stoppGrund === 'ENTSCHEIDUNG') {
    return { text: 'Weiter geht es erst, wenn du entschieden hast.', sichtbar: true };
  }
  if (m.modus === 'MONAT') {
    const abgeschlossen = monatLang(plusMonate(m.monat, -1));
    if (m.entscheidungId) {
      return { text: `${abgeschlossen} abgeschlossen. Eine Entscheidung wartet auf dich.`, sichtbar: true };
    }
    return { text: `${abgeschlossen} abgeschlossen. Kontostand ${euro(m.kontostandCent)}.`, sichtbar: false };
  }
  const n = `${anzahlMonate(m.simulierteMonate)} simuliert.`;
  switch (m.stoppGrund) {
    case 'ENTSCHEIDUNG':
      return { text: `${n} Gestoppt, weil eine Entscheidung auf dich wartet.`, sichtbar: true };
    case 'ZIEL':
      return { text: `${n} Gestoppt, weil ${monatLang(m.monat)} erreicht ist.`, sichtbar: true };
    case 'LIMIT':
      return {
        text: `${n} Gestoppt, weil in dieser Zeit nichts zu entscheiden war. Mehr Monate am Stück rechnet das Spiel nicht.`,
        sichtbar: true,
      };
    default:
      return { text: n, sichtbar: true };
  }
}

export function offenText(n: number): string {
  return n === 1 ? '1 Entscheidung offen' : `${n} Entscheidungen offen`;
}
