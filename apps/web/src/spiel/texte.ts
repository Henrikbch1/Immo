/**
 * Texte zum Spielzustand (03 §3.1: der Rechenkern liefert Codes und Zahlen, die UI formuliert).
 * Du-Form, keine Gedankenstriche, keine Mittelpunkte als Trenner. Beträge nur über `@immo/ui`.
 */

import { politikPerId } from '@immo/data';
import {
  type BefehlTyp,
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
  pw,
  type Spielstand,
} from '@immo/sim-core';
import { formatEuro, formatProzentAusBp, formatZahl } from '@immo/ui';
import { objektName } from '../spiel/namen.ts';
import { EREIGNIS_TEXTE } from '../texte/ereignisse.ts';
import { anzahlMonate, euro, monatKurz, monatLang } from './anzeige.ts';
import { katalogDerApp } from './ereigniskatalog.ts';
import { gewerkText } from './gewerk.ts';
import { PROFIL_TEXTE } from './profilTexte.ts';
import { stellenAufzaehlung } from './stellen.ts';
import type { WeiterMeldung } from './store.ts';
import { suchText } from './suchText.ts';

export {
  anzahlMonate,
  anzahlMonaten,
  euro,
  euroMitVorzeichen,
  monatKurz,
  monatLang,
} from './anzeige.ts';
export { PROFIL_TEXTE };

const NBSP = ' ';

function katalogEintragZu(n: Nachricht) {
  return katalogDerApp().find((e) => e.id === n.params.katalogId);
}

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
  BESICHTIGUNG: 'Besichtigung',
  UNTERLAGEN: 'Unterlagen zur Wohnung',
  GUTACHTER: 'Gutachter vor dem Kauf',
  KAUFPREIS: 'Kaufpreis',
  GREST: 'Grunderwerbsteuer',
  NOTAR_GRUNDBUCH: 'Notar und Grundbuch',
  MAKLER_KAUF: 'Maklerprovision beim Kauf',
  DARLEHEN_AUSZAHLUNG: 'Auszahlung des Darlehens',
  ZINS_DARLEHEN: 'Darlehenszinsen',
  TILGUNG: 'Tilgung',
  BEWERBERPRUEFUNG: 'Prüfung von Bewerbern',
  MIETE_KALT: 'Kaltmiete',
  BK_VORAUSZAHLUNG: 'Vorauszahlung Betriebskosten',
  HAUSGELD_UMLAGEF: 'Hausgeld, umlagefähig',
  HAUSGELD_NICHT_UMLAGEF: 'Hausgeld, nicht umlagefähig',
  HAUSGELD_RUECKLAGE_ZUFUEHRUNG: 'Hausgeld, Zuführung zur Rücklage',
  HAUSGELD_SPITZE: 'Abrechnungsspitze der Hausgeldabrechnung',
  GRUNDSTEUER: 'Grundsteuer',
  SONDERUMLAGE: 'Sonderumlage',
  NKA_SALDO: 'Nachzahlung oder Guthaben der Nebenkostenabrechnung',
  VERMARKTUNG: 'Vermarktung der Wohnung',
  RECHTSKOSTEN_MIETER: 'Mahn-, Anwalts- und Gerichtskosten',
  VERWALTER_HONORAR: 'Honorar deiner Verwaltung',
  VERSICHERUNG_PRAEMIE: 'Versicherungsprämie',
  VERSICHERUNG_LEISTUNG: 'Leistung der Versicherung',
  INSTANDHALTUNG: 'Instandhaltung und Reparatur',
  MODERNISIERUNG: 'Modernisierung',
  FOERDERZUSCHUSS: 'Fördermittel',
  EST_BESCHEID: 'Einkommensteuerbescheid',
  GUTACHTEN: 'Gutachten',
  VERKAUF_ERLOES: 'Verkaufspreis',
  VERKAUF_MAKLER: 'Maklerkosten beim Verkauf',
  VERKAUF_NOTAR: 'Notar und Löschung beim Verkauf',
  SPEK_STEUER: 'Steuer auf den Veräußerungsgewinn',
  NEBENJOB: 'Nebenjob',
  FAMILIENDARLEHEN: 'Familiendarlehen',
  FAMILIENDARLEHEN_RATE: 'Rate für das Familiendarlehen',
  NETZWERK: 'Treffen mit einem Kontakt',
  UMZUG: 'Umzug',
};

type Param = Nachricht['params'];
const zahl = (p: Param, k: string): number => {
  const v = p[k];
  return typeof v === 'number' ? v : 0;
};

const BEWERBER_PRUEFUNG_TEXT: Readonly<Record<string, string>> = {
  GEHALT: 'Gehaltsprüfung',
  SCHUFA: 'SCHUFA-Prüfung',
  VORVERMIETER: 'Auskunft des Vorvermieters',
};

const hat = (p: Param, k: string): boolean => typeof p[k] === 'number';

/** Fläche aus m² × 100: „64 m²“, „61,2 m²“ (Nachkommastellen nur, wenn nötig). */
export function flaeche(m2x100: number): string {
  const nachkomma = m2x100 % 10 !== 0 ? 2 : m2x100 % 100 !== 0 ? 1 : 0;
  return `${formatZahl(m2x100 / 100, nachkomma)}${NBSP}m²`;
}

/** „die Wohnung mit 64 m² laut Exposé“ (Prüfnachrichten tragen die Exposé-Fläche). */
function wohnung(p: Param): string {
  return hat(p, 'EXPOSE_WOHNFLAECHE')
    ? `die Wohnung mit ${flaeche(zahl(p, 'EXPOSE_WOHNFLAECHE'))} laut Exposé`
    : 'die Wohnung';
}

const PRUEF_ART_TEXT: Readonly<Record<string, string>> = {
  BESICHTIGUNG: 'Besichtigung',
  UNTERLAGEN: 'Anforderung der Unterlagen',
  GUTACHTER: 'Bestellung des Gutachters',
};

function besichtigungText(p: Param): string[] {
  const haus = p.objektart === 'MFH';
  // Seit ZR nennt die Nachricht die Stellen mit Zeichen; ältere Nachrichten kennen nur die Spannen.
  const checkliste = typeof p.zeichen === 'string';
  const absaetze = [
    checkliste
      ? `Du hast ${haus ? 'das Haus' : wohnung(p)} nach deiner Checkliste besichtigt.`
      : `Du hast ${wohnung(p)} besichtigt.`,
  ];
  if (checkliste) {
    const stellen = stellenAufzaehlung(String(p.zeichen));
    absaetze.push(
      stellen
        ? `Aufgefallen ist dir etwas an diesen Stellen: ${stellen}. Ob es harmlos ist, hast du nicht genauer geprüft.`
        : 'Aufgefallen ist dir nichts. Sicher weißt du es damit nicht, denn nicht jeder Schaden ist zu sehen.',
    );
  }
  if (hat(p, 'WOHNFLAECHE_VON')) {
    const von = zahl(p, 'WOHNFLAECHE_VON');
    const bis = zahl(p, 'WOHNFLAECHE_BIS');
    const expose = zahl(p, 'EXPOSE_WOHNFLAECHE');
    absaetze.push(
      `Beim Abschreiten schätzt du die Wohnfläche auf ${formatZahl(Math.floor(von / 100))} bis ${flaeche(Math.ceil(bis / 100) * 100)}, im Exposé stehen ${flaeche(expose)}.${expose > bis ? ` ${haus ? 'Das Haus' : 'Die Wohnung'} wirkt kleiner als angegeben.` : ''}`,
    );
  }
  if (hat(p, 'MIKROLAGE')) {
    absaetze.push(
      `Die direkte Umgebung liegt bei ${formatProzentAusBp(zahl(p, 'MIKROLAGE'), 0)} des Schnitts der Region.`,
    );
  }
  if (hat(p, 'GEWERKE_VON') && zahl(p, 'GEWERKE_BIS') > 0) {
    absaetze.push(
      `Möglicher Sanierungsbedarf an ${checkliste && !haus ? 'Heizung oder Elektrik' : 'Heizung, Fenstern, Elektrik oder Dach'}: geschätzt ${euro(zahl(p, 'GEWERKE_VON'), true)} bis ${euro(zahl(p, 'GEWERKE_BIS'), true)}.`,
    );
  }
  if (hat(p, 'WEG_VON')) {
    absaetze.push(
      `Am Gemeinschaftseigentum könnte eine Sonderumlage drohen, geschätzt ${euro(zahl(p, 'WEG_VON'), true)} bis ${euro(zahl(p, 'WEG_BIS'), true)} für dich. Das zahlt die Gemeinschaft, lies die Protokolle.`,
    );
  }
  if (hat(p, 'FEUCHTE_VON')) {
    absaetze.push(
      `Du hast einen Verdacht auf Feuchte. Die Beseitigung könnte ${euro(zahl(p, 'FEUCHTE_VON'), true)} bis ${euro(zahl(p, 'FEUCHTE_BIS'), true)} kosten. Die Ursache klärt erst ein Gutachter.`,
    );
  }
  return absaetze;
}

const EINBAU_TEXT = [
  ['HEIZUNG', 'die Heizung'],
  ['ELEKTRIK', 'die Elektrik'],
  ['DACH', 'das Dach'],
  ['FENSTER', 'die Fenster'],
] as const;

/** „die Heizung von 1998, die Elektrik von 1974“, dazu der mögliche Aufwand allein aus dem Alter (ZR). */
function einbauText(p: Param): string[] {
  const bis = zahl(p, 'GEWERKE_BIS');
  // Nachrichten von vor ZR kennen kein Einbaujahr, nur die Spanne für die Heizung.
  if (!EINBAU_TEXT.some(([k]) => hat(p, `EINBAU_${k}`)))
    return [
      bis > 0
        ? `Laut Energieausweis und Rechnungen ist die Heizung alt. Ein Austausch dürfte ${euro(zahl(p, 'GEWERKE_VON'), true)} bis ${euro(bis, true)} kosten. Wie es ihr wirklich geht, steht nicht in den Papieren.`
        : 'Energieausweis und Rechnungen nennen keinen großen Sanierungsbedarf.',
    ];
  const teile = EINBAU_TEXT.filter(([k]) => hat(p, `EINBAU_${k}`)).map(
    ([k, name]) => `${name} von ${zahl(p, `EINBAU_${k}`)}`,
  );
  return [
    `Energieausweis und Rechnungen nennen das Alter: ${teile.join(', ')}. Nach dem Alter geschätzt kann ein Austausch bis zu ${euro(bis, true)} kosten. Wie es den Bauteilen wirklich geht, steht nicht in den Papieren.`,
  ];
}

function unterlagenText(p: Param): string[] {
  const haus = p.objektart === 'MFH';
  const absaetze = [`Es geht um ${haus ? 'das Haus' : wohnung(p)}.`];
  const wf = zahl(p, 'WOHNFLAECHE');
  const wfExpose = zahl(p, 'EXPOSE_WOHNFLAECHE');
  absaetze.push(
    wf === wfExpose
      ? `Wohnfläche laut Unterlagen (Aufmaß nach WoFlV) ${flaeche(wf)}, wie im Exposé.`
      : `Wohnfläche laut Unterlagen (Aufmaß nach WoFlV) ${flaeche(wf)} statt ${flaeche(wfExpose)} im Exposé.`,
  );
  const miete = zahl(p, 'IST_MIETE');
  const mieteExpose = zahl(p, 'EXPOSE_IST_MIETE');
  absaetze.push(
    miete === mieteExpose
      ? `Die Mietverträge bestätigen die Ist-Miete von ${euro(miete)} im Monat.`
      : `Ist-Miete laut Mietvertrag ${euro(miete)} im Monat statt ${euro(mieteExpose)} im Exposé.`,
  );
  if (zahl(p, 'MANGEL_MIETRUECKSTAND') > 0) {
    absaetze.push(
      `Laut Zahlungseingängen ist der Mieter mit ${euro(zahl(p, 'MANGEL_MIETRUECKSTAND'))} im Rückstand.`,
    );
  }
  if (hat(p, 'GEWERKE_BIS')) {
    absaetze.push(...einbauText(p));
  } else {
    // Nachrichten aus Spielständen vor ZF: Damals belegten die Unterlagen den Sanierungsbedarf.
    const gewerke = zahl(p, 'GEWERKE');
    absaetze.push(
      gewerke > 0
        ? `Die Nachweise zeigen Sanierungsbedarf an Heizung, Fenstern, Elektrik oder Dach von rund ${euro(gewerke, true)}.`
        : 'Die Nachweise zu Heizung, Fenstern, Elektrik und Dach zeigen keinen großen Sanierungsbedarf.',
    );
  }
  const weg = zahl(p, 'WEG');
  // Ein Haus im Alleineigentum hat keine Eigentümerversammlung.
  if (!haus)
    absaetze.push(
      weg > 0
        ? `Laut Protokollen der Eigentümerversammlung ist eine Sonderumlage von rund ${euro(weg, true)} beschlossen oder angekündigt.`
        : 'Die Protokolle der Eigentümerversammlung zeigen keine Sonderumlage.',
    );
  const grundbuch = zahl(p, 'GRUNDBUCH');
  absaetze.push(
    grundbuch > 0
      ? `Im Baulastenverzeichnis ist eine Baulast eingetragen. Sie mindert den Wert um rund ${euro(grundbuch, true)}.`
      : 'Zu Grundbuch und Baulasten gibt es keinen Befund.',
  );
  return absaetze;
}

function gutachterText(p: Param): string[] {
  const gewerk = zahl(p, 'GEWERKE');
  const feuchte = zahl(p, 'FEUCHTE');
  const absaetze = [`Der Gutachter war in ${wohnung(p).replace(/^die /, 'der ')}. Sein Bericht liegt vor.`];
  absaetze.push(
    feuchte > 0
      ? `Er hat Feuchte gemessen und die Ursache gefunden. Die Sanierung kostet rund ${euro(feuchte, true)}.`
      : 'Die Messung zeigt keine Feuchte.',
  );
  absaetze.push(
    gewerk > 0
      ? `${gewerkText(p.BAUTEIL_GEWERK).bericht} Der Austausch kostet rund ${euro(gewerk, true)}.`
      : 'Heizung, Fenster, Elektrik und Dach machen in den nächsten Jahren voraussichtlich keine großen Sorgen.',
  );
  if (feuchte + gewerk > 0)
    absaetze.push(
      'Der Bericht ist ein Beleg. In der Verhandlung geht der Verkäufer deshalb mit dem Preis herunter, trägt die Kosten aber meist nicht ganz.',
    );
  return absaetze;
}

const MANGEL_TITEL: Readonly<Record<string, string>> = {
  FEUCHTE: 'Feuchte in der Wand',
  SONDERUMLAGE: 'Eine Sonderumlage kommt auf dich zu',
  BAULAST: 'Auf deinem Grundstück liegt eine Baulast',
  MIETRUECKSTAND: 'Dein Mieter war schon beim Verkäufer im Rückstand',
};

/** Hat sich das Gewerk nach der Übergabe gemeldet? Dann kennst du den Mangel schon, neu ist nur der Ärger. */
const meldetSich = (p: Param): boolean =>
  p.mangel === 'GEWERK' && (p.durch === 'MIETER' || p.durch === 'SELBST');

function gewerkSatz(p: Param): string {
  const t = gewerkText(p.bauteil);
  if (p.durch === 'MIETER') return t.aerger.mieter;
  return p.durch === 'SELBST' ? t.aerger.selbst : t.uebergabe;
}

function mangelTitel(p: Param): string {
  if (p.mangel === 'GEWERK') {
    const t = gewerkText(p.bauteil);
    return meldetSich(p) ? t.aerger.titel : t.titel;
  }
  return MANGEL_TITEL[String(p.mangel)] ?? 'Ein Mangel an deinem Objekt';
}

/** Wie der Mangel herauskam, in einem Satz mit den Kosten. */
function mangelText(p: Param): string {
  const kosten = euro(zahl(p, 'kostenCent'), true);
  const durch = String(p.durch);
  switch (p.mangel) {
    case 'GEWERK':
      return `${gewerkSatz(p)} Der Austausch kostet rund ${kosten}.`;
    case 'FEUCHTE':
      if (durch === 'MIETER')
        return `Dein Mieter meldet dunkle Flecken an der Außenwand. Es ist Feuchte. Er mindert ab jetzt die Miete, die Sanierung kostet rund ${kosten}.`;
      if (durch === 'SELBST')
        return `In deiner Wohnung riecht es muffig, an der Außenwand sind dunkle Flecken. Es ist Feuchte. Die Sanierung kostet rund ${kosten}.`;
      return durch === 'GUTACHTEN'
        ? `Der Gutachter, der den Verkehrswert ermittelt, hat Feuchte in der Wand gemessen. Die Sanierung kostet rund ${kosten}.`
        : `Zum Abschluss kommt alles auf den Tisch: In der Wand steckt Feuchte. Die Sanierung kostet rund ${kosten}.`;
    case 'SONDERUMLAGE':
      return durch === 'VERSAMMLUNG'
        ? `Die Eigentümergemeinschaft will ein Bauteil erneuern, das schon lange überfällig ist. Dein Anteil liegt bei rund ${kosten}.`
        : `Die Eigentümergemeinschaft schiebt eine überfällige Erneuerung vor sich her. Dein Anteil liegt bei rund ${kosten}.`;
    case 'BAULAST':
      return durch === 'KAEUFER'
        ? `Ein Kaufinteressent hat im Baulastenverzeichnis nachgesehen und eine Baulast gefunden. Sie mindert den Wert um rund ${kosten}.`
        : `Im Baulastenverzeichnis ist eine Baulast eingetragen. Sie mindert den Wert um rund ${kosten}.`;
    default:
      return `Der Verkäufer hat dir das Mietkonto übergeben. Dein Mieter zahlte schon bei ihm schleppend und war mit rund ${kosten} im Rückstand. Die alte Schuld bleibt beim Verkäufer, der Mieter bleibt bei dir. Kündigen kannst du nur wegen Mieten, die ab jetzt fehlen.`;
  }
}

const MANGEL_BELEG: Readonly<Record<string, string>> = {
  SONDERUMLAGE: 'Die Protokolle der Eigentümerversammlung hätten es gezeigt.',
  BAULAST: 'Die Unterlagen hätten es gezeigt.',
  MIETRUECKSTAND: 'Die Zahlungseingänge in den Unterlagen hätten es gezeigt.',
};

/** Rückblick auf die Prüfung vor dem Kauf: nur, was in deiner Akte steht, ohne Vorwurf. */
/** Was dein Rundgang zu dem Fund in deiner Akte hinterlassen hat (ZR). */
const RUNDGANG_RUECKBLICK: Readonly<Record<string, string>> = {
  NICHT_ANGESEHEN: 'Bei der Besichtigung hast du nicht jede Stelle angesehen, an der man es bemerken kann.',
  NICHTS_AUFGEFALLEN:
    'Bei der Besichtigung hast du nachgesehen, und es war nichts zu erkennen. Das hätte nur ein Gutachter gefunden.',
  AUFGEFALLEN:
    'Bei der Besichtigung ist dir dort etwas aufgefallen, angestrichen hast du es nicht. Ein Gutachter hätte die Kosten belegt.',
  ANGESTRICHEN:
    'Du hattest es bei der Besichtigung angestrichen. Ein Gutachter hätte die Kosten belegt, und mit dem Beleg hättest du den Preis drücken können.',
};

function alterRueckblick(p: Param): string {
  return hat(p, 'einbauJahr') ? ` Das Einbaujahr ${String(p.einbauJahr)} stand in deiner Akte.` : '';
}

/** Fundstelle im Papier als Satzteil, dazu das Dokument für den zweiten Satz. */
function papierOrt(p: Param): { ort: string; dokument: string } {
  const nr = zahl(p, 'papierNr');
  const stelle = String(p.papierStelle);
  if (stelle.startsWith('PROTOKOLL.'))
    return { ort: `im Protokoll unter Tagesordnungspunkt ${nr}`, dokument: 'das Protokoll' };
  if (stelle.startsWith('LASTEN.'))
    return { ort: 'im Baulastenverzeichnis', dokument: 'Grundbuch und Lasten' };
  if (stelle.startsWith('MIETVERTRAG.EINHEIT.'))
    return { ort: `in der Mieterliste bei Einheit ${nr}`, dokument: 'die Mieterliste' };
  return { ort: 'beim Mietvertrag unter Zahlungen', dokument: 'den Mietvertrag' };
}

/** Rückblick auf die Unterlagen (Z25): wo es stand und was du mit der Stelle gemacht hattest. Leer, wenn es nicht darin stand. */
function papierRueckblick(p: Param): string | null {
  if (p.papierStand === undefined) return null;
  const { ort, dokument } = papierOrt(p);
  const danach: Readonly<Record<string, string>> = {
    NICHT_GEOEFFNET: `Du hattest ${dokument} nicht geöffnet.`,
    UEBERLESEN: `Du hattest ${dokument} gelesen und die Stelle nicht angestrichen.`,
    NICHT_ABGESCHLOSSEN:
      'Du hattest die Stelle angestrichen, den Stapel aber nicht abgeschlossen. Deshalb zählte sie nicht.',
    ANGESTRICHEN: 'Du hattest die Stelle angestrichen.',
  };
  return `Es stand ${ort}. ${danach[String(p.papierStand)] ?? ''}`.trim();
}

/** `gekauft`: false für Angebote, die du nicht genommen hast (Z26). Was in der Akte steht, ist dasselbe. */
export function rueckblickText(p: Param, gekauft = true): string {
  const ja = (k: string) => zahl(p, k) === 1;
  if (p.mangel === 'GEWERK' || p.mangel === 'FEUCHTE') {
    if (ja('gutachter'))
      return gekauft
        ? 'Der Gutachter hatte es dir vor dem Kauf schon gesagt.'
        : 'Der Gutachter hatte es dir gesagt.';
    if (ja('hinweis'))
      return 'In deiner Akte stand vor dem Kauf ein Hinweis darauf. Ein Gutachter hätte die Kosten belegt, und mit dem Beleg hättest du den Preis drücken können.';
    const stand = RUNDGANG_RUECKBLICK[String(p.stellenStand)];
    if (stand) return `${stand}${alterRueckblick(p)}`;
    if (ja('besichtigt'))
      return 'Bei deiner Besichtigung ist es dir nicht aufgefallen. Einen Gutachter hattest du nicht bestellt.';
    return `${gekauft ? 'Du hast ohne Besichtigung gekauft.' : 'Besichtigt hattest du es nicht.'} Dort hättest du mindestens einen Hinweis bekommen können.`;
  }
  const papier = papierRueckblick(p);
  if (papier) return papier;
  if (ja('unterlagen'))
    return gekauft
      ? 'In den Unterlagen vor dem Kauf stand davon nichts.'
      : 'In den Unterlagen stand davon nichts.';
  const ohne = gekauft ? 'Du hast ohne Unterlagen gekauft.' : 'Die Unterlagen hattest du nicht angefordert.';
  return `${ohne} ${MANGEL_BELEG[String(p.mangel)] ?? ''}`.trim();
}

const MANGEL_WEITER: Readonly<Record<string, string>> = {
  FEUCHTE: 'Je länger du wartest, desto länger fehlt dir ein Teil der Miete.',
  SONDERUMLAGE: 'Du stimmst in der Versammlung mit ab. Halte das Geld bereit.',
  BAULAST: 'Eine Baulast lässt sich selten löschen. Rechne beim Verkauf mit einem niedrigeren Preis.',
  MIETRUECKSTAND: 'Behalte seine Zahlungen im Blick und mahne früh.',
};

function startkapital(stand: Spielstand): number {
  return stand.journal.find((b) => b.art === 'START')?.betragCent ?? 0;
}

interface NachrichtText {
  titel: (n: Nachricht) => string;
  /** Absätze. `stand` liefert Zusammenhang, den die Nachricht nicht selbst trägt (Profil, Region). */
  text: (n: Nachricht, stand: Spielstand) => string[];
}

const REGION_KIPPT_TEXT: Readonly<Record<string, string>> = {
  ERHOLUNG: 'Nach einer schwachen Zeit ziehen die Preise in deiner Region wieder an.',
  BOOM: 'Die Preise in deiner Region steigen spürbar. Angebote werden knapper, Käufer zahlen mehr.',
  UEBERHITZUNG:
    'Die Preise in deiner Region steigen schneller als die Mieten. Solche Phasen können enden, ohne dass es vorher jemand sagt.',
  KORREKTUR:
    'Die Preise in deiner Region fallen. Verkäufer müssen Abschläge hinnehmen, Käufer bekommen mehr Auswahl.',
  TAL: 'Die Preise in deiner Region haben den Boden erreicht. Es gibt viele Angebote und wenig Nachfrage.',
};

const KRISE_STUFE_TITEL: Readonly<Record<number, string>> = {
  0: 'Deine Liquidität ist wieder stabil',
  1: 'Dein Puffer wird knapp',
  2: 'Deine Liquidität ist angespannt',
  3: 'Du kannst nicht mehr alles bezahlen',
  4: 'Die Bank hat dein Darlehen gekündigt',
};

const KRISE_STUFE_TEXT: Readonly<Record<number, string[]>> = {
  0: [
    'Dein Konto und deine Reserve reichen wieder aus. Die Krisenansicht schließt sich, der Verlauf bleibt in der Chronik.',
  ],
  1: [
    'Deine Reserve reicht nur noch für wenige Monate, wenn die laufenden Zahlungen weiterlaufen und nichts Neues hinzukommt. Das ist noch kein Notfall.',
    'Sieh dir auf der Seite Liquidität an, welche Zahlungen kommen, und überlege, was du jetzt in Ruhe ändern kannst.',
  ],
  2: [
    'Du nutzt mehr als die Hälfte deines Dispos oder deine Reserve reicht für weniger als drei Monate. „Weiter“ hält an, damit du die Lage ansiehst.',
    'Auf der Krisenseite stehen deine Möglichkeiten mit Wirkungsbeginn und der Reichweite, die danach bleibt.',
  ],
  3: [
    'Dein Konto liegt über dem Rahmen, den die Bank dir einräumt. Was fehlt, bleibt bei den Gläubigern offen, zuerst bei denen, die du am niedrigsten eingestuft hast.',
    'Offene Rückstände führen zu Mahnungen. Entscheide jetzt über die Optionen oder lehne sie ausdrücklich ab.',
  ],
  4: [
    'Die Bank hat das Darlehen gekündigt, weil die Rückstände nicht beglichen wurden. Im Spiel leitet sie nun die Verwertung ein.',
    'Du kannst noch ein Objekt freihändig verkaufen. Im Spiel bringt das mehr als der Verkauf unter Zwang, braucht aber Zeit.',
  ],
};

const KRISE_BANK_TITEL: Readonly<Record<string, string>> = {
  MAHNUNG: 'Mahnung der Bank',
  NACHFRIST: 'Die Bank wartet noch',
  KUENDIGUNG: 'Kündigung des Darlehens',
  VERWERTUNG: 'Verwertung der Objekte',
  ENTSPANNUNG: 'Die Bank nimmt den Druck zurück',
};

const KRISE_BANK_TEXT: Readonly<Record<string, string[]>> = {
  MAHNUNG: [
    'Die Bank mahnt die offene Zahlung an. Nach der Frist kann sie das Darlehen kündigen, wenn die Lage so bleibt.',
  ],
  NACHFRIST: [
    'Die Bank setzt eine Nachfrist, bis du über deine Optionen entschieden hast. Entscheide oder lehne sie ausdrücklich ab.',
  ],
  KUENDIGUNG: [
    'Die Bank kündigt das Darlehen. Danach folgt die Verwertung, wenn die Schuld nicht anders beglichen wird.',
  ],
  VERWERTUNG: [
    'Die Bank lässt die beliehenen Objekte versteigern. In der Simulation liegt der Erlös unter dem Marktwert, die Abwicklung dauert mehrere Monate.',
  ],
  ENTSPANNUNG: ['Dein Konto ist wieder im grünen Bereich. Die Bank stellt die Schritte ein.'],
};

const POLITIK_PHASE_TEXT: Readonly<Record<string, string>> = {
  ANKUENDIGUNG: 'Angekündigt, nicht beschlossen',
  BESCHLUSS: 'Beschlossen',
  INKRAFT: 'In Kraft',
  UEBERGANG: 'Übergang',
  AUSLAUF: 'Läuft aus',
};

function quartalText(m: MonthIndex): string {
  return `${Math.ceil(monatVon(m) / 3)}. Quartal ${jahrVon(m)}`;
}

/** Marktlage im historischen Szenario: nur Werte bis zum laufenden Monat (INV-37), mit Quelle. */
export function marktlageText(p: Param): string[] {
  const zeilen: string[] = [];
  if (hat(p, 'bauzinsBp')) {
    const vorjahr = hat(p, 'bauzinsVorjahrBp')
      ? ` (vor einem Jahr ${formatProzentAusBp(zahl(p, 'bauzinsVorjahrBp'))})`
      : '';
    zeilen.push(
      `Bauzins bei 10 Jahren Zinsbindung: ${formatProzentAusBp(zahl(p, 'bauzinsBp'))} im ${monatLang(zahl(p, 'bauzinsMonat') as MonthIndex)}${vorjahr}.`,
    );
  }
  const veraenderung = (bp: number) => `${bp >= 0 ? 'plus' : 'minus'} ${formatProzentAusBp(Math.abs(bp), 1)}`;
  if (hat(p, 'vpiBp'))
    zeilen.push(`Verbraucherpreise gegenüber dem Vorjahr: ${veraenderung(zahl(p, 'vpiBp'))}.`);
  if (hat(p, 'mieteBp'))
    zeilen.push(`Bestandsmieten gegenüber dem Vorjahr: ${veraenderung(zahl(p, 'mieteBp'))}.`);
  if (hat(p, 'preisBp'))
    zeilen.push(
      `Preise für bestehende Wohnimmobilien im ${quartalText(zahl(p, 'preisMonat') as MonthIndex)} gegenüber dem Vorjahresquartal: ${veraenderung(zahl(p, 'preisBp'))}.`,
    );
  zeilen.push(`Quelle: ${String(p.quelle ?? 'Deutsche Bundesbank')}.`);
  return zeilen;
}

export const NACHRICHT_TEXTE: Readonly<Record<NachrichtCode, NachrichtText>> = {
  WILLKOMMEN: {
    titel: () => 'Dein Spiel beginnt',
    text: (n, s) => [
      `Es ist ${monatLang(n.monat)}. Du startest als ${PROFIL_TEXTE[s.meta.profilId].name} in ${s.spieler.regionName}. Auf deinem Konto liegen ${formatEuro(startkapital(s))}.`,
      'Jeden Monat geht dein Gehalt ein und die Lebenshaltung ab. Mit „Weiter“ schließt du einen Monat ab, das Kalenderblatt oben zeigt, wo du stehst.',
      'Im Markt findest du Angebote aus allen Bundesländern. Prüfe sie im Exposé und rechne sie im Kalkulator durch, bevor du etwas unternimmst.',
    ],
  },
  MARKTLAGE: {
    titel: (n) => `Marktlage ${monatLang(n.monat)}`,
    text: (n) => marktlageText(n.params),
  },
  POLITIK: {
    titel: (n) => politikPerId(String(n.params.id))?.titel ?? 'Politik',
    text: (n) => {
      const pol = politikPerId(String(n.params.id));
      const phase = pol?.phasen.find((p) => p.phase === n.params.phase);
      if (!pol || !phase) return ['Zu diesem Ereignis fehlen die Daten.'];
      return [`${POLITIK_PHASE_TEXT[phase.phase]}: ${phase.text}`, `Quelle: ${phase.quelle}.`];
    },
  },
  ERBE_ETW_FOLGT: {
    titel: () => 'Eure geerbte Wohnung',
    text: () => [
      'Ihr habt eine Eigentumswohnung geerbt, ohne Schulden darauf.',
      'In diesem Spielstand steht sie nicht im Bestand, er ist älter als diese Funktion. Sie bringt keine Miete und zählt nicht im Kontostand. In einem neuen Spiel mit diesem Profil ist sie dabei.',
    ],
  },
  ERBE_ETW: {
    titel: () => 'Eure geerbte Wohnung',
    text: (n) => [
      `Ihr habt eine Eigentumswohnung in ${String(n.params.regionName)} geerbt, ohne Schulden darauf. Sie ist vermietet und steht in deinem Bestand. Miete und Hausgeld laufen ab ${monatLang(n.monat)}.`,
      `Für die Steuer zählt, was der Erblasser bezahlt hat und wann: Er hat im ${monatLang(zahl(n.params, 'seit') as MonthIndex)} gekauft. Daraus rechnet das Spiel deine Abschreibung, und die Spekulationsfrist ist schon vorbei.`,
      'Erbschaftsteuer rechnet das Spiel nicht. Den Preis des Erblassers hat es aus dem Preisindex geschätzt.',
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
      ...(n.params.gehaltNeuCent === undefined
        ? [
            `Mit dem Januar beginnt ${zahl(n.params, 'jahr')}. Für dein Konto ändert sich dadurch noch nichts.`,
          ]
        : [
            zahl(n.params, 'gehaltNeuCent') > zahl(n.params, 'gehaltAltCent')
              ? `Dein Netto steigt von ${euro(zahl(n.params, 'gehaltAltCent'), true)} auf ${euro(zahl(n.params, 'gehaltNeuCent'), true)} im Monat.`
              : `Dein Netto bleibt bei ${euro(zahl(n.params, 'gehaltNeuCent'), true)} im Monat, eine Erhöhung gibt es dieses Jahr nicht.`,
            zahl(n.params, 'lebenNeuCent') > zahl(n.params, 'lebenAltCent')
              ? `Auch das Leben wird teurer: ${euro(zahl(n.params, 'lebenNeuCent'), true)} statt ${euro(zahl(n.params, 'lebenAltCent'), true)} im Monat.`
              : `Deine Lebenshaltung kostet weiter ${euro(zahl(n.params, 'lebenNeuCent'), true)} im Monat.`,
          ]),
      'Sobald du vermietest, kommen zum Jahreswechsel Nebenkostenabrechnung und Steuererklärung dazu.',
    ],
  },
  KONTO_NEGATIV: {
    titel: () => 'Dein Konto ist im Minus',
    text: (n) => [
      `Nach dem Monatsabschluss ${monatLang(zahl(n.params, 'monat') as MonthIndex)} steht dein Konto bei ${euro(zahl(n.params, 'saldoCent'))}.`,
      'Deine Lebenshaltung ist höher als dein Netto, das Minus wächst jeden Monat weiter. Die Bank gewährt dir nur einen begrenzten Rahmen. Auf der Seite Krise siehst du, wie weit er reicht und was du tun kannst.',
    ],
  },
  BESICHTIGUNG_TERMIN: {
    titel: () => 'Dein Termin ist diesen Monat',
    text: (n) => [
      `Du kannst ${n.params.objektart === 'MFH' ? 'das Haus' : wohnung(n.params)} diesen Monat besichtigen. Geh durch, sieh dir die 14 Stellen an und streiche an, was dir auffällt.`,
      'Gehst du nicht selbst, arbeitet deine Checkliste den Termin am Monatsende ab. Sie streicht jedes Zeichen an, auch die harmlosen.',
    ],
  },
  BESICHTIGUNG_ERGEBNIS: {
    titel: () => 'Ergebnis deiner Besichtigung',
    text: (n) => besichtigungText(n.params),
  },
  UNTERLAGEN_DA: {
    titel: () => 'Die Unterlagen sind da',
    text: (n) => [
      `Für ${n.params.objektart === 'MFH' ? 'das Haus' : wohnung(n.params)} sind ${zahl(n.params, 'dokumente')} Dokumente angekommen. Wie alt die Bauteile sind, findest du schon beim Angebot.`,
      `Lies sie selbst und streiche an, was für deinen Kauf zählt. ${n.params.objektart === 'MFH' ? 'Die laufenden Kosten findet' : 'Hausgeld, Rücklage und die letzte Mieterhöhung findet'} nur, wer selbst liest.`,
      'Öffnest du bis zum Monatsende kein Dokument, geht deine Checkliste sie durch und meldet Miete, Fläche und Belege für Mängel.',
    ],
  },
  UNTERLAGEN_ERGEBNIS: {
    titel: () => 'Deine Checkliste ist die Unterlagen durchgegangen',
    text: (n) => unterlagenText(n.params),
  },
  SUCHAUFTRAG_TREFFER: {
    titel: (n) => {
      const alle = zahl(n.params, 'neu') + zahl(n.params, 'gesenkt');
      return `${alle} Treffer: ${suchText(n.params)}`;
    },
    text: (n) => {
      const [neu, gesenkt] = [zahl(n.params, 'neu'), zahl(n.params, 'gesenkt')];
      const teile = [
        neu > 0 ? `${neu === 1 ? 'Ein Angebot ist' : `${neu} Angebote sind`} neu` : null,
        gesenkt > 0
          ? `${gesenkt === 1 ? 'ein Angebot passt' : `${gesenkt} Angebote passen`} erst seit einer Preissenkung`
          : null,
      ].filter((x) => x !== null);
      const satz = teile.join(', ');
      return [
        `${satz.charAt(0).toUpperCase()}${satz.slice(1)}. Gute Angebote sind schnell weg, sieh sie dir bald an.`,
      ];
    },
  },
  GUTACHTER_ERGEBNIS: {
    titel: () => 'Der Bericht des Gutachters ist da',
    text: (n) => gutachterText(n.params),
  },
  MANGEL_ENTDECKT: {
    titel: (n) => mangelTitel(n.params),
    text: (n, s) => [
      `Es geht um „${objektName(s, String(n.params.objektId))}“. ${mangelText(n.params)}`,
      ...(meldetSich(n.params)
        ? ['Dass es so kommen kann, wusstest du seit der Übergabe. Der Austausch beendet den Ärger.']
        : [
            rueckblickText(n.params),
            n.params.mangel === 'GEWERK'
              ? gewerkText(n.params.bauteil).weiter
              : (MANGEL_WEITER[String(n.params.mangel)] ?? ''),
          ]),
    ],
  },
  MANGEL_BEHOBEN: {
    titel: () => 'Die Wand ist trocken',
    text: (n, s) => [
      `Die Feuchte in „${objektName(s, String(n.params.objektId))}“ ist saniert. Sie mindert weder die Miete noch den Wert.`,
    ],
  },
  BANK_ANTWORT: {
    titel: () => 'Antwort deiner Bank',
    text: () => [
      'Deine Bank hat über die Finanzierung entschieden. Die Entscheidung mit Begründung findest du unter Finanzen.',
    ],
  },
  BANK_RUECKFRAGE: {
    titel: () => 'Rückfrage der Bank',
    text: () => ['Der Bank fehlen Unterlagen. Reiche sie nach, dann läuft die Prüfung weiter.'],
  },
  ANSCHLUSS_FENSTER: {
    titel: (n) => `Zinsbindung endet in ${n.params.monateBisEnde} Monaten`,
    text: (n) => {
      const ende = monatLang(Number(n.params.bindungEnde) as MonthIndex);
      return [
        `Die Zinsbindung deines Darlehens endet im ${ende}. Die Restschuld liegt dann bei etwa ${euro(Number(n.params.restschuldCent), true)}.`,
        `Wählst du bis dahin nichts, gilt die Standardfolge: die variable Anschlusskondition deiner Bank, derzeit rund ${formatProzentAusBp(Number(n.params.standardZinsBp), 2)} Zins. Deine Rate wäre dann ${euro(Number(n.params.standardRateCent))} statt ${euro(Number(n.params.rateAltCent))} im Monat. Im Anschluss-Assistenten vergleichst du Prolongation, Umschuldung und Forward.`,
      ];
    },
  },
  ANSCHLUSS_STANDARDFOLGE: {
    titel: () => 'Standardfolge nach Ende der Zinsbindung',
    text: (n) => [
      `${n.params.abloesungGescheitert ? 'Für die gewählte Ablösung reichte dein Girokonto zum Ende der Zinsbindung nicht.' : 'Du hattest keinen Anschluss gewählt.'} Dein Darlehen läuft jetzt zur variablen Kondition mit ${formatProzentAusBp(Number(n.params.zinsBp), 2)} Zins (im Spiel geschätzt). Die Rate beträgt ${euro(Number(n.params.rateNeuCent))} statt ${euro(Number(n.params.rateAltCent))} im Monat. Du kannst jederzeit eine feste Zinsbindung wählen.`,
    ],
  },
  ANSCHLUSS_WIRKT: {
    titel: () => 'Dein Anschluss gilt jetzt',
    text: (n) => [
      `${ANSCHLUSS_OPTION_TEXT[String(n.params.option)] ?? 'Dein Anschluss'} gilt ab diesem Monat mit ${formatProzentAusBp(Number(n.params.zinsBp), 2)} Zins. Die Rate beträgt ${euro(Number(n.params.rateNeuCent))} statt ${euro(Number(n.params.rateAltCent))} im Monat.`,
    ],
  },
  ZUSAGE_LAEUFT_AB: {
    titel: () => 'Eine Kreditzusage läuft ab',
    text: () => [
      'Eine Zusage deiner Bank gilt nur noch bis Ende dieses Monats. Danach musst du neu anfragen.',
    ],
  },
  VERKAEUFER_ANTWORT: {
    titel: () => 'Antwort des Verkäufers',
    text: () => ['Der Verkäufer hat auf dein Gebot geantwortet. Details stehen im Kauf.'],
  },
  NOTARENTWURF: {
    titel: () => 'Der Kaufvertragsentwurf liegt vor',
    text: () => ['Der Notar hat den Entwurf geschickt. Du kannst den Termin zur Beurkundung wahrnehmen.'],
  },
  KAUFPREIS_FAELLIG: {
    titel: () => 'Der Kaufpreis ist fällig',
    text: () => ['Der Kaufpreis wird jetzt fällig und von deinem Konto gebucht.'],
  },
  UEBERGABE: {
    titel: () => 'Das Objekt gehört dir',
    text: () => [
      'Nutzen und Lasten sind auf dich übergegangen: Ab jetzt bekommst du die Miete und zahlst die Kosten.',
    ],
  },
  DEAL_VERLOREN: {
    titel: () => 'Der Kauf ist geplatzt',
    text: () => ['Der Kauf kommt nicht zustande. Bereits gezahlte Kosten bleiben.'],
  },
  BEWERBER_EINGANG: {
    titel: (n) => (zahl(n.params, 'anzahl') === 1 ? 'Ein neuer Bewerber' : 'Neue Bewerber'),
    text: (n) => [
      zahl(n.params, 'anzahl') === 1
        ? 'Auf dein Inserat hat sich ein Bewerber gemeldet.'
        : `Auf dein Inserat haben sich ${zahl(n.params, 'anzahl')} Bewerber gemeldet.`,
      'Gesehen hast du nur ihre Angaben. Gehalt, SCHUFA und Vorvermieter kannst du prüfen, das kostet Zeit.',
    ],
  },
  BEWERBER_PRUEFUNG_ERGEBNIS: {
    titel: (n) => `${BEWERBER_PRUEFUNG_TEXT[String(n.params.art)] ?? 'Prüfung'}: Ergebnis`,
    text: (n) => {
      const art = String(n.params.art);
      const wert = zahl(n.params, 'wert');
      const genau = formatProzentAusBp(zahl(n.params, 'genauigkeitBp'));
      const beschreibung =
        art === 'GEHALT'
          ? `Das Netto-Einkommen liegt bei etwa ${euro(wert, true)} im Monat.`
          : art === 'SCHUFA'
            ? `Die Zahlungsfähigkeit liegt bei etwa ${formatProzentAusBp(wert)}.`
            : `Der Vorvermieter bewertet die Zahlungsmoral mit etwa ${formatProzentAusBp(wert)}.`;
      return [beschreibung, `Die Auskunft ist auf etwa ${genau} genau. Ein Rest Unsicherheit bleibt.`];
    },
  },
  MIETVERTRAG_BEGINNT: {
    titel: () => 'Der Mietvertrag beginnt',
    text: (n) => [
      `Die Wohnung ist vermietet. Die Kaltmiete beträgt ${euro(zahl(n.params, 'kaltmieteCent'), true)} im Monat.`,
    ],
  },
  /** Katalog-Ereignis (02 §2.15): Titel und Text stehen im Katalog, die Nachricht trägt nur die Katalog-ID. */
  EREIGNIS: {
    titel: (n) => EREIGNIS_TEXTE[katalogEintragZu(n)?.text.titel ?? ''] ?? 'Ereignis',
    text: (n) => {
      const t = EREIGNIS_TEXTE[katalogEintragZu(n)?.text.koerper ?? ''];
      return t ? [t] : [];
    },
  },
  NKA_ERSTELLEN: {
    titel: (n) => `Nebenkostenabrechnung ${zahl(n.params, 'jahr')} erstellen`,
    text: (n) => [
      `Das Abrechnungsjahr ${zahl(n.params, 'jahr')} ist vorbei. Du musst deinem Mieter die Abrechnung der Nebenkosten schicken.`,
      `Sie muss ihm spätestens im ${monatLang(zahl(n.params, 'frist') as MonthIndex)} zugehen. Danach kannst du in der Regel keine Nachzahlung mehr verlangen. Ein Guthaben musst du auch dann auszahlen.`,
    ],
  },
  NKA_FRIST_DROHT: {
    titel: () => 'Die Frist für die Nebenkostenabrechnung läuft ab',
    text: (n) => [
      `Die Abrechnung für ${zahl(n.params, 'jahr')} ist noch nicht beim Mieter. Sie muss ihm bis Ende ${monatLang(zahl(n.params, 'frist') as MonthIndex)} zugehen.`,
      'Verschickst du sie jetzt, kommt sie im nächsten Monat an. Verpasst du die Frist, entfällt eine Nachzahlung.',
    ],
  },
  NKA_ZUGEGANGEN: {
    titel: (n) => `Abrechnung ${zahl(n.params, 'jahr')} ist beim Mieter`,
    text: (n) => {
      const nach = zahl(n.params, 'nachforderungCent');
      const gut = zahl(n.params, 'guthabenCent');
      const ergebnis =
        gut > 0
          ? `Der Mieter bekommt ${euro(gut, true)} zurück.`
          : nach > 0
            ? `Du verlangst ${euro(nach, true)} nach.`
            : 'Es ergibt sich weder eine Nachzahlung noch ein Guthaben.';
      const spaet = zahl(n.params, 'fristVerpasst') === 1;
      return [
        ergebnis,
        spaet
          ? 'Die Abrechnung kam nach der Frist an. Eine Nachzahlung kannst du deshalb nicht mehr verlangen.'
          : 'Der Betrag wird im Monat nach dem Zugang gebucht.',
      ];
    },
  },
  NKA_WIDERSPRUCH: {
    titel: () => 'Der Mieter widerspricht der Abrechnung',
    text: (n) => [
      `Dein Mieter hat in der Abrechnung ${zahl(n.params, 'jahr')} einen Fehler gefunden. Du hattest ${euro(zahl(n.params, 'zuVielCent'), true)} zu viel verlangt.`,
      'Du korrigierst die Abrechnung, erstattest den Betrag und hast Aufwand (Annahme im Spiel).',
    ],
  },
  NKA_FRIST_VERSTRICHEN: {
    titel: (n) => `Frist für die Abrechnung ${zahl(n.params, 'jahr')} verpasst`,
    text: (n) => {
      const gut = zahl(n.params, 'guthabenCent');
      return [
        'Die Abrechnung ist nicht rechtzeitig beim Mieter angekommen. Eine Nachzahlung ist damit ausgeschlossen.',
        gut > 0
          ? `Ein Guthaben von ${euro(gut, true)} steht dem Mieter trotzdem zu und wird erstattet.`
          : 'Ein Guthaben gab es nicht, du verlierst nur die Nachzahlung.',
      ];
    },
  },
  STEUERERKLAERUNG_FAELLIG: {
    titel: (n) => `Steuererklärung ${zahl(n.params, 'jahr')} abgeben`,
    text: (n) => {
      const w = zahl(n.params, 'wirkungCent');
      const stand =
        w > 0
          ? `Nach heutigem Stand zahlst du etwa ${euro(w, true)} nach.`
          : w < 0
            ? `Nach heutigem Stand bekommst du etwa ${euro(-w, true)} zurück.`
            : 'Nach heutigem Stand ergibt sich keine Steuer aus der Vermietung.';
      return [
        `Das Jahr ${zahl(n.params, 'jahr')} ist vorbei. Für deine Vermietung gibst du die Anlage V ab. Einnahmen, Werbungskosten und Abschreibung stehen im Hauptbuch.`,
        `Abgeben kannst du bis Ende ${monatLang(zahl(n.params, 'frist') as MonthIndex)}. ${stand} Die Rechnung ist vereinfacht und ohne Solidaritätszuschlag und Kirchensteuer. Sie ersetzt keine Steuerberatung.`,
        'Gibst du nicht ab, gilt im Spiel eine Schätzung: Ein Verlust wird nicht anerkannt, auf einen Gewinn kommt ein Zuschlag.',
      ];
    },
  },
  STEUERSCHAETZUNG: {
    titel: (n) => `Das Finanzamt schätzt dein Jahr ${zahl(n.params, 'jahr')}`,
    text: (n) => [
      `Du hast die Erklärung nicht rechtzeitig abgegeben. Das Finanzamt setzt die Steuer nach Schätzung fest und rechnet mit einem Ergebnis von ${euro(zahl(n.params, 'summeVvCent'), true)}.`,
      'Im Spiel wird dabei ein Verlust nicht anerkannt, und auf einen Gewinn kommt ein Zuschlag. Der Bescheid folgt in den nächsten Monaten. Einspruch gibt es im Spiel nicht.',
    ],
  },
  STEUERBESCHEID: {
    titel: (n) =>
      n.params.art === 'AENDERUNG'
        ? `Änderungsbescheid ${zahl(n.params, 'jahr')}`
        : n.params.art === 'SCHAETZUNG'
          ? `Schätzbescheid ${zahl(n.params, 'jahr')}`
          : `Einkommensteuerbescheid ${zahl(n.params, 'jahr')}`,
    text: (n) => {
      const saldo = zahl(n.params, 'saldoCent');
      const betrag =
        saldo > 0
          ? `Du zahlst ${euro(saldo, true)} nach. Der Betrag ist von deinem Konto abgebucht.`
          : saldo < 0
            ? `Du bekommst ${euro(-saldo, true)} erstattet. Der Betrag ist auf deinem Konto eingegangen.`
            : 'Es ergibt sich weder eine Nachzahlung noch eine Erstattung.';
      const zusatz =
        n.params.art === 'AENDERUNG'
          ? `Festgesetzt waren ${euro(zahl(n.params, 'vorherCent'), true)}, jetzt sind es ${euro(zahl(n.params, 'festgesetztCent'), true)}. Gebucht wird nur der Unterschied.`
          : `Festgesetzt ist eine Steuerwirkung von ${euro(zahl(n.params, 'festgesetztCent'), true)} für das Jahr ${zahl(n.params, 'jahr')}.`;
      return [betrag, zusatz];
    },
  },
  STEUERAENDERUNG: {
    titel: (n) => `Das Finanzamt rechnet ${zahl(n.params, 'jahr')} neu`,
    text: (n) => {
      const saldo = zahl(n.params, 'saldoCent');
      const folge =
        saldo > 0
          ? `Voraussichtlich zahlst du ${euro(saldo, true)} nach.`
          : saldo < 0
            ? `Voraussichtlich bekommst du ${euro(-saldo, true)} erstattet.`
            : 'Voraussichtlich ändert sich dein Betrag nicht.';
      return [
        'Deine Arbeiten am Objekt haben die 15-Prozent-Grenze für anschaffungsnahe Herstellungskosten überschritten. Im Spiel zählen sie rückwirkend nicht mehr als sofort abziehbarer Erhaltungsaufwand, sondern erhöhen die Abschreibung.',
        `Das ändert dein Ergebnis für ${zahl(n.params, 'jahr')}. Ein Änderungsbescheid folgt. ${folge}`,
      ];
    },
  },
  JAHRESABSCHLUSS_VORAUS: {
    titel: (n) => `Der Jahresabschluss ${zahl(n.params, 'jahr')} steht bevor`,
    text: () => [
      'Zum Jahreswechsel hält das Spiel an. Dann liegen der Jahresbericht, die Steuererklärung und offene Abrechnungen bereit.',
      'Im Kalender siehst du schon jetzt, welche Fristen auf dich warten. Eine Abrechnung, die du jetzt erstellst, ist im Januar eine Sorge weniger.',
    ],
  },
  JAHRESABSCHLUSS_BEREIT: {
    titel: (n) => `Dein Jahresabschluss ${zahl(n.params, 'jahr')} ist bereit`,
    text: (n) =>
      zahl(n.params, 'objekte') > 0
        ? [
            `Das Jahr ${zahl(n.params, 'jahr')} ist abgeschlossen. Dein Vermögen lag am Jahresende bei ${euro(zahl(n.params, 'vermoegenCent'), true)}.`,
            'Im Jahresabschluss findest du den Jahresbericht, die offenen Pflichten und den Rückblick. Der Rückblick ist freiwillig, du kannst ihn überspringen und später fortsetzen.',
          ]
        : [
            `Das Jahr ${zahl(n.params, 'jahr')} ist abgeschlossen. Du hast noch kein Objekt im Bestand, deshalb gibt es keine Pflichten.`,
            'Der Jahresbericht zeigt dein Vermögen und gibt dir Raum für einen Vorsatz fürs nächste Jahr.',
          ],
  },
  VORAUSZAHLUNG_ANGEPASST: {
    titel: () => 'Die Vorauszahlung wurde angepasst',
    text: (n) => [
      `Die Betriebskostenvorauszahlung beträgt jetzt ${euro(zahl(n.params, 'betragCent'), true)} im Monat, vorher waren es ${euro(zahl(n.params, 'vorherCent'), true)}.`,
    ],
  },
  WEG_EINLADUNG: {
    titel: () => 'Einladung zur Eigentümerversammlung',
    text: (n) => [
      'Die Eigentümergemeinschaft lädt zur Versammlung ein. Du stimmst mit; wie viel deine Stimme zählt, steht beim Antrag.',
      ...(typeof n.params.titel === 'string' ? [`Thema: ${n.params.titel}`] : []),
    ],
  },
  WEG_BESCHLUSS: {
    titel: () => 'Beschluss der Eigentümerversammlung',
    text: (n) => [
      typeof n.params.titel === 'string'
        ? `Beschlossen oder abgelehnt wurde: ${n.params.titel}`
        : 'Die Versammlung hat abgestimmt.',
    ],
  },
  SONDERUMLAGE_FAELLIG: {
    titel: () => 'Sonderumlage fällig',
    text: (n) => [
      `Die Eigentümergemeinschaft erhebt eine Sonderumlage. Dein Anteil beträgt ${euro(zahl(n.params, 'betragCent'), true)}.`,
    ],
  },
  GUTACHTEN_FERTIG: {
    titel: () => 'Dein Gutachten liegt vor',
    text: (n, s) => [
      `Der Gutachter nennt für „${objektName(s, String(n.params.objektId))}“ einen Wert von ${euro(zahl(n.params, 'wertCent'))} mit einer Genauigkeit von etwa ${formatProzentAusBp(zahl(n.params, 'genauigkeitBp'))}.`,
      'Ein Gutachten zeigt nur, was ein Gutachter sieht. Es verändert den Wert deines Objekts nicht, und im Einzelfall kann es danebenliegen.',
    ],
  },
  VERKAUF_GEBOT: {
    titel: () => 'Neues Gebot für dein Objekt',
    text: (n, s) => [
      `Für „${objektName(s, String(n.params.objektId))}“ liegt ein Gebot über ${euro(zahl(n.params, 'preisCent'))} vor (Listenpreis ${euro(zahl(n.params, 'listenpreisCent'))}).`,
      'Du kannst annehmen oder weiter vermarkten. Ein Gebot bleibt nicht ewig bestehen.',
    ],
  },
  VERKAUF_ABSPRUNG: {
    titel: () => 'Der Käufer ist abgesprungen',
    text: (n, s) => [
      `Der Käufer von „${objektName(s, String(n.params.objektId))}“ hat sein Gebot zurückgezogen. Das Objekt ist wieder im Verkauf.`,
    ],
  },
  VERKAUF_FINANZIERUNG_GESCHEITERT: {
    titel: () => 'Finanzierung des Käufers gescheitert',
    text: (n, s) => [
      `Die Bank des Käufers von „${objektName(s, String(n.params.objektId))}“ hat die Finanzierung abgelehnt. Der Vertrag ist hinfällig, das Objekt ist wieder im Verkauf.`,
    ],
  },
  VERKAUF_VOLLZOGEN: {
    titel: () => 'Verkauf vollzogen',
    text: (n, s) => [
      `„${objektName(s, String(n.params.objektId))}“ gehört dir nicht mehr. Nach Abzug aller Kosten, der Restschuld und der Steuer bleiben ${euro(zahl(n.params, 'nettoCent'))} auf deinem Konto.`,
    ],
  },
  KRISE_STUFE: {
    titel: (n) => KRISE_STUFE_TITEL[zahl(n.params, 'stufeNr')] ?? 'Deine Liquidität',
    text: (n) => KRISE_STUFE_TEXT[zahl(n.params, 'stufeNr')] ?? [],
  },
  KRISE_BANK: {
    titel: (n) => KRISE_BANK_TITEL[String(n.params.schritt)] ?? 'Nachricht der Bank',
    text: (n) => KRISE_BANK_TEXT[String(n.params.schritt)] ?? [],
  },
  REGION_KIPPT: {
    titel: (n) => `Der Markt in ${String(n.params.name)} dreht`,
    text: (n) => [
      REGION_KIPPT_TEXT[String(n.params.phase)] ?? 'Der Markt in deiner Region wechselt in eine neue Phase.',
      'Die Zeitung berichtet mit Verspätung. Die Preise haben sich in den letzten Monaten schon bewegt. Ob der Trend hält, zeigt sich erst im Rückblick, deshalb ist das ein Hinweis und keine Vorhersage.',
    ],
  },
  NETZWERK_HINWEIS: {
    titel: (n) => `${String(n.params.name)} hat ein Angebot ohne Inserat`,
    text: (n) => [
      `${n.params.rolle === 'BANKBERATER' ? 'Dein Bankberater' : 'Dein Makler'} ${String(n.params.name)} nennt dir ein Angebot in ${String(n.params.regionName)}, das nirgends inseriert ist. Es steht im Markt, und nur du siehst es dort.`,
      n.params.rolle === 'BANKBERATER'
        ? 'Du kaufst direkt vom Eigentümer, ohne Maklerprovision. Der Hinweis ist keine Zusage der Bank: Ein Darlehen prüft sie wie jedes andere.'
        : 'Beim Kauf zahlst du die übliche Maklerprovision. Prüfe das Angebot wie jedes andere, der Hinweis sagt nichts über den Zustand.',
    ],
  },
  KRISE_ENDE: {
    titel: () => 'Dein Lauf endet hier',
    text: () => [
      'Die Verwertung ist durch und die Schulden sind größer als dein Vermögen. In diesem Spiel endet der Lauf damit, vereinfacht als Privatinsolvenz. Das ist ein Spielende und kein Abbild eines Verfahrens, und es ist keine Rechtsauskunft.',
      'Das ist keine Strafe, sondern ein Ergebnis. In der Krisenanalyse siehst du Monat für Monat, wie es dazu kam, welche Warnungen es gab und welche Wege offen standen.',
    ],
  },
  KAUF_REVIEW: {
    titel: () => 'Rückblick auf deinen Kauf',
    text: (n, s) => [
      `Seit der Übergabe von „${objektName(s, String(n.params.objektId))}“ sind ${pw('review.nachMonaten')} Monate vergangen. Jetzt kannst du deine Erwartung von damals mit dem vergleichen, was wirklich passiert ist.`,
      'Du findest den Rückblick im Bestand beim Objekt, im Überblick.',
    ],
  },
  MIETE_FEHLT: {
    titel: () => 'Miete fehlt',
    text: (n) => [
      `Im Monat ist weniger Miete eingegangen als vereinbart. Der Rückstand beträgt ${euro(zahl(n.params, 'rueckstandCent'), true)}.`,
      'Fehlende Miete zählt als Rückstand. Wie du darauf reagierst, steht in der Nachricht zum Zahlungsverzug.',
    ],
  },
  MIETER_VERZUG: {
    titel: () => 'Dein Mieter zahlt nicht',
    text: (n) => [
      `Die Miete ist ausgeblieben. Der Rückstand beträgt ${euro(zahl(n.params, 'rueckstandCent'), true)}.`,
      'Du kannst mahnen, einen Ratenplan vereinbaren oder noch abwarten. Mahnkosten sind keine Betriebskosten und lassen sich nicht umlegen; im Spiel trägst du sie selbst (Vereinfachung). Kündigen kannst du im Spiel, sobald der Rückstand zwei Monatsmieten erreicht (vereinfacht nach § 543 BGB). Eigenmächtig räumen darfst du nie.',
    ],
  },
  MIETER_AUSFALL: {
    titel: () => 'Der gekündigte Mieter bleibt in der Wohnung',
    text: (n) => [
      `Die Kündigung ist ausgesprochen, der Mieter zahlt nicht und zieht nicht aus. Der Rückstand beträgt ${euro(zahl(n.params, 'rueckstandCent'), true)}.`,
      'Jetzt hilft nur die Räumungsklage. Sie dauert Monate und kostet Anwalt und Gericht. Wartest du ab, zieht der Mieter im Spiel irgendwann von selbst aus, die Miete bleibt bis dahin aus.',
    ],
  },
  MIETERHOEHUNG_ABGELEHNT: {
    titel: () => 'Der Mieter stimmt der Mieterhöhung nicht zu',
    text: (n) => [
      `Der Mieter hat der Erhöhung auf ${euro(zahl(n.params, 'betragCent'), true)} nicht zugestimmt.`,
      `Du kannst auf Zustimmung klagen oder verzichten. Die Klage kostet etwa ${euro(zahl(n.params, 'kostenCent'), true)} Vorschuss und dauert Monate. Vereinfachte Spielregel, keine Rechtsberatung.`,
    ],
  },
  MIETERHOEHUNG_WIRKT: {
    titel: (n) =>
      n.params.grundlage === 'KLAGE_ABGEWIESEN'
        ? 'Die Klage auf Zustimmung ist gescheitert'
        : 'Die Mieterhöhung wirkt',
    text: (n) => [
      n.params.grundlage === 'KLAGE_ABGEWIESEN'
        ? `Das Gericht hat die Klage abgewiesen. Die Kaltmiete bleibt bei ${euro(zahl(n.params, 'kaltmieteCent'), true)}.`
        : `Ab diesem Monat beträgt die Kaltmiete ${euro(zahl(n.params, 'kaltmieteCent'), true)}.`,
      ...(n.params.vereinbartCent !== undefined
        ? [
            `Vereinbart waren ${euro(zahl(n.params, 'vereinbartCent'), true)}. Die Mietpreisbremse lässt in diesem Monat nicht mehr zu.`,
          ]
        : []),
    ],
  },
  MIETER_ZAHLT_NACH: {
    titel: () => 'Der Mieter hat nachgezahlt',
    text: (n) => [
      `Der Mieter hat ${euro(zahl(n.params, 'betragCent'), true)} nachgezahlt. Das Mietverhältnis läuft normal weiter.`,
    ],
  },
  VERWALTER_MAHNUNG: {
    titel: () => 'Dein Verwalter hat gemahnt',
    text: (n) => [
      `Die Miete blieb aus, der Rückstand beträgt ${euro(zahl(n.params, 'rueckstandCent'), true)}. Dein Verwalter hat ohne Rückfrage gemahnt. Die Kosten stecken in seinem Honorar.`,
      'Zahlt der Mieter weiter nicht, entscheidest du über die nächsten Schritte wieder selbst.',
    ],
  },
  MIETER_KUENDIGT: {
    titel: () => 'Dein Mieter kündigt',
    text: (n) => [
      `Der Mieter zieht zum ${typeof n.params.auszug === 'number' ? monatLang(n.params.auszug as MonthIndex) : 'Ende der Frist'} aus. Bis dahin zahlt er weiter Miete.`,
      'Nach dem Auszug rechnest du die Kaution ab und kannst die Wohnung neu inserieren. Im Leerstand trägst du das Hausgeld allein.',
    ],
  },
  MIETER_AUSZUG: {
    titel: () => 'Der Mieter ist ausgezogen',
    text: (n) => {
      const grund =
        n.params.grund === 'MIETER'
          ? 'Der Mieter hat gekündigt und ist ausgezogen.'
          : n.params.grund === 'RAEUMUNG'
            ? 'Die Räumung ist abgeschlossen.'
            : 'Der Mieter ist nach der Kündigung wegen Zahlungsverzug ausgezogen.';
      const verrechnet = zahl(n.params, 'verrechnetCent');
      return [
        grund,
        `Die Kaution von ${euro(zahl(n.params, 'kautionCent'), true)} ist abgerechnet.${verrechnet > 0 ? ` Davon hast du ${euro(verrechnet, true)} mit dem Rückstand verrechnet.` : ''} ${euro(zahl(n.params, 'auszahlungCent'), true)} gehen an den Mieter zurück.`,
        'Im Spiel wird die Kaution beim Auszug sofort abgerechnet (Vereinfachung). Die Wohnung ist leer. Richte sie her und inseriere sie neu.',
      ];
    },
  },
  ANGEBOT_NICHT_VERFUEGBAR: {
    titel: () => 'Angebot nicht mehr verfügbar',
    text: (n) => {
      const arten = String(n.params.arten ?? '')
        .split(',')
        .map((a) => PRUEF_ART_TEXT[a] ?? 'Prüfung')
        .join(' und ');
      return [
        n.params.status === 'ZURUECKGEZOGEN'
          ? `Der Verkäufer hat ${wohnung(n.params)} vom Markt genommen.`
          : `Jemand anderes hat ${wohnung(n.params)} gekauft.`,
        `Deine laufende ${arten} endet damit. Die Kosten von ${euro(zahl(n.params, 'kostenCent'))} bleiben bei dir.`,
      ];
    },
  },
};

/** Beschriftung der Antwortmöglichkeiten (Options-IDs des Kerns). */
export const OPTION_TEXTE: Readonly<Record<string, string>> = {
  verstanden: 'Verstanden, ich spiele weiter',
  mahnen: 'Mahnen',
  abmahnen: 'Abmahnen',
  stunden: 'Ratenplan vereinbaren',
  abwarten: 'Abwarten',
  kuendigen: 'Kündigen',
  raeumungsklage: 'Räumungsklage einreichen',
  klage: 'Auf Zustimmung klagen',
  verzichten: 'Auf die Erhöhung verzichten',
  ok: 'Zur Kenntnis genommen',
  annehmen: 'Annehmen',
  ablehnen: 'Ablehnen',
  zustimmen: 'Dafür stimmen',
  dagegen: 'Dagegen stimmen',
  enthalten: 'Enthalten',
};

export function optionText(id: string): string {
  return OPTION_TEXTE[id] ?? id;
}

/** Status als Wort (das Icon steht daneben, nie Farbe allein). */
export function statusText(n: Nachricht, neu = !n.gelesen): string {
  const t: Record<NachrichtStatus, string> = {
    OFFEN: 'offen',
    INFO: neu ? 'neu' : 'gelesen',
    ENTSCHIEDEN: 'entschieden',
    VERFALLEN: 'verpasst',
  };
  return t[n.status];
}

export const ANSCHLUSS_OPTION_TEXT: Readonly<Record<string, string>> = {
  PROLONGATION: 'Die Prolongation bei deiner Bank',
  UMSCHULDUNG: 'Die Umschuldung zu einer anderen Bank',
  FORWARD: 'Das Forward-Darlehen',
  ABLOESUNG: 'Die Ablösung aus eigenem Geld',
  VARIABEL: 'Die variable Anschlusskondition',
};

/** Dieselben Optionen mitten im Satz („Du hast … gewählt“). */
export const ANSCHLUSS_OPTION_IM_SATZ: Readonly<Record<string, string>> = {
  PROLONGATION: 'die Prolongation bei deiner Bank',
  UMSCHULDUNG: 'die Umschuldung zu einer anderen Bank',
  FORWARD: 'ein Forward-Darlehen',
  ABLOESUNG: 'die Ablösung aus eigenem Geld',
  VARIABEL: 'die variable Anschlusskondition',
};

export const FEHLER_TEXTE: Readonly<Record<FehlerCode, string>> = {
  MONAT_FALSCH: 'Der Monat hat sich inzwischen geändert. Öffne die Nachricht bitte noch einmal.',
  ID_FALSCH: 'Der Spielstand hat sich inzwischen geändert. Versuch es bitte noch einmal.',
  NACHRICHT_UNBEKANNT: 'Diese Nachricht gibt es in deinem Spiel nicht.',
  NICHT_OFFEN: 'Diese Entscheidung ist schon erledigt.',
  OPTION_UNBEKANNT: 'Wähle bitte eine der angebotenen Möglichkeiten.',
  BETRAG_UNGUELTIG: 'Bitte einen Betrag größer als 0 eingeben.',
  BETRAG_ZU_HOCH: 'Der Betrag ist höher, als das Spiel zulässt.',
  ANGEBOT_UNBEKANNT: 'Dieses Angebot gibt es in deinem Spiel nicht.',
  ANGEBOT_NICHT_AKTIV: 'Dieses Angebot ist nicht mehr auf dem Markt.',
  PRUEFUNG_LAEUFT: 'Diese Prüfung läuft schon. Das Ergebnis kommt in deinen Posteingang.',
  PRUEFUNG_ERLEDIGT: 'Diese Prüfung hast du für dieses Angebot schon gemacht.',
  KEIN_TERMIN: 'Für dieses Angebot hast du gerade keinen Termin.',
  STELLE_UNBEKANNT: 'Diese Stelle gibt es hier nicht.',
  STELLE_GESEHEN: 'Das hast du dir schon angesehen.',
  STELLE_UNGESEHEN: 'Sieh dir die Stelle erst an.',
  STELLE_OHNE_ZEICHEN: 'An dieser Stelle ist dir nichts aufgefallen.',
  CHECKLISTE_GESPERRT:
    'Nach der Checkliste geht es erst, wenn du das oft genug selbst gemacht und dieses Mal noch nicht angefangen hast.',
  KEIN_STAPEL: 'Zu diesem Angebot liegen keine offenen Unterlagen bereit.',
  DOKUMENT_UNBEKANNT: 'Dieses Dokument ist nicht dabei.',
  DOKUMENT_GELESEN: 'Dieses Dokument hast du schon geöffnet.',
  DOKUMENT_UNGELESEN: 'Öffne das Dokument erst.',
  SCHON_ANGERUFEN: 'Zu diesem Angebot hast du schon angerufen.',
  KEIN_ANRUF: 'Ruf erst an, dann kannst du fragen.',
  FRAGE_UNBEKANNT: 'Diese Frage gibt es nicht.',
  FRAGE_GESTELLT: 'Diese Frage hast du schon gestellt.',
  FRAGEN_VERBRAUCHT: 'Du hast alle drei Fragen gestellt.',
  EINZUG_NUR_WOHNUNG: 'Selbst einziehen kannst du nur in eine Eigentumswohnung.',
  EINZUG_NICHT_LEER: 'Selbst einziehen kannst du nur, wenn die Wohnung leer und nicht inseriert ist.',
  EINZUG_SCHON_EIGENTUM: 'Du wohnst schon in einer deiner Wohnungen. Zieh dort zuerst aus.',
  LEBENSEREIGNIS_NICHT_OFFEN: 'Darüber gibt es gerade nichts zu entscheiden.',
  EINZUG_ANDERE_REGION: 'Die Wohnung liegt nicht in deiner Region. Dein Arbeitsplatz wäre zu weit weg.',
  GELD_FEHLT: 'Auf deinem Konto ist nicht genug Geld dafür.',
  HILFESTUFE_UNGUELTIG: 'Wähle Lernmodus, Standard oder Profi.',
  MODUS_UNGUELTIG: 'Wähle, wann der Monatsbericht erscheinen soll.',
  BEREITS_GEMERKT: 'Dieses Angebot steht schon auf deiner Merkliste.',
  NICHT_GEMERKT: 'Dieses Angebot steht nicht auf deiner Merkliste.',
  NOTIZ_ZU_LANG: 'Die Notiz ist zu lang. Kürze sie bitte.',
  NOTIZ_LEER: 'Die Notiz ist leer. Schreib ein paar Worte hinein.',
  SUCHAUFTRAG_UNGUELTIG: 'Stell mindestens Region, Objektart, Preis oder Rendite ein.',
  SUCHAUFTRAG_UNBEKANNT: 'Diesen Suchauftrag gibt es nicht mehr.',
  SUCHAUFTRAG_DOPPELT: 'Diesen Suchauftrag hast du schon.',
  SUCHAUFTRAEGE_VOLL: 'Du hast schon fünf Suchaufträge. Lösche einen, um einen neuen anzulegen.',
  ANNAHME_UNGUELTIG: 'Dieser Wert liegt außerhalb der möglichen Spanne.',
  ZIEL_UNGUELTIG:
    'Prüf den Zielwert und das Datum: der Wert muss größer als null sein, das Datum in der Zukunft liegen.',
  ZIEL_UNBEKANNT: 'Dieses Ziel gibt es nicht mehr.',
  ZIEL_DOPPELT: 'Dieses Lernziel hast du schon gesetzt.',
  ZIELE_VOLL: 'Du hast schon so viele Ziele wie möglich. Gib erst eines auf.',
  OBJEKT_UNBEKANNT: 'Dieses Objekt gibt es nicht.',
  DEAL_UNBEKANNT: 'Diesen Kauf gibt es in deinem Spiel nicht.',
  DEAL_EXISTIERT: 'Für dieses Angebot läuft schon ein Kauf.',
  DEAL_BEENDET: 'Dieser Kauf ist schon beendet.',
  GEBOT_OFFEN: 'Dein Kaufangebot ist noch nicht beantwortet. Die Antwort kommt im nächsten Monat.',
  EINIGUNG_BESTEHT: 'Ihr habt euch schon auf einen Preis geeinigt. Beurkunde als Nächstes.',
  KEINE_EINIGUNG: 'Ihr habt euch noch nicht auf einen Preis geeinigt.',
  KEIN_GEGENANGEBOT: 'Es liegt kein Gegenangebot des Verkäufers vor.',
  FRIST_ABGELAUFEN: 'Das Gegenangebot gilt nicht mehr. Gib ein neues Kaufangebot ab.',
  ENTWURF_FEHLT: 'Der Notar hat den Vertragsentwurf noch nicht fertig.',
  BEREITS_BEURKUNDET: 'Der Kaufvertrag ist schon beurkundet. Jetzt gibt es keinen Rückzieher mehr.',
  KAUFPREIS_BEZAHLT:
    'Der Kaufpreis war schon fällig. Ein Darlehen wird nur im Monat der Fälligkeit ausgezahlt, deshalb kannst du dieses Angebot nur noch ablehnen.',
  WELT_FEHLT: 'Die Regionaldaten sind noch nicht geladen. Versuch es gleich noch einmal.',
  ANTRAG_UNBEKANNT: 'Diesen Kreditantrag gibt es in deinem Spiel nicht.',
  ANTRAG_EXISTIERT: 'Bei dieser Bank läuft für diesen Kauf schon ein Antrag.',
  BANK_UNBEKANNT: 'Wähle mindestens eine Bank aus, jede nur einmal.',
  RAHMEN_GEKUENDIGT: 'Dispo und Kreditkartenrahmen hast du schon gekündigt.',
  DISPO_GENUTZT: 'Dein Konto ist im Minus. Gleiche es erst aus, dann kannst du den Dispo kündigen.',
  WUNSCH_UNGUELTIG: 'Prüfe Darlehensbetrag, Zinsbindung und Tilgung. Alle Angaben müssen größer als 0 sein.',
  UNTERLAGEN_UNBEKANNT: 'Diese Unterlage kennt das Spiel nicht.',
  KEINE_RUECKFRAGE: 'Die Bank hat bei diesem Antrag nichts nachgefragt.',
  KEIN_ANGEBOT: 'Zu diesem Antrag liegt kein Angebot der Bank vor.',
  ZUSAGE_VORHANDEN: 'Für diesen Kauf hast du schon ein Kreditangebot angenommen.',
  EINHEIT_UNBEKANNT: 'Diese Wohnung gibt es in deinem Bestand nicht.',
  EINHEIT_STATUS:
    'Das geht bei dieser Wohnung im Moment nicht. Sie ist vermietet oder gerade im Vertragsschluss.',
  KANAL_UNGUELTIG: 'Wähle, ob du selbst vermarktest oder einen Makler beauftragst.',
  STAFFEL_UNGUELTIG:
    'Gib für die Staffel eine Erhöhung in Euro und eine Laufzeit von einem bis zehn Jahren an.',
  MIETE_UEBER_GRENZE:
    'Die Miete liegt über der Grenze der Mietpreisbremse. Senke sie auf höchstens die angezeigte Grenze.',
  BEWERBER_UNBEKANNT: 'Diesen Bewerber gibt es nicht mehr. Er hat sich vielleicht anderweitig entschieden.',
  PRUEFUNG_UNGUELTIG: 'Wähle mindestens eine Prüfung, jede nur einmal.',
  KAUTION_ZU_HOCH: 'Die Kaution ist höher als drei Nettokaltmieten. Das ist nicht zulässig.',
  BEGINN_UNGUELTIG: 'Der Mietbeginn darf nicht in der Vergangenheit liegen.',
  MIETVERTRAG_UNBEKANNT: 'Diesen Mietvertrag gibt es nicht mehr.',
  ESKALATION_STUFE: 'Dieser Schritt ist im aktuellen Stand des Verfahrens nicht möglich.',
  KEIN_RUECKSTAND: 'Es ist kein Rückstand offen.',
  FRIST_NICHT_ERREICHT: 'Warte noch, bis die Frist nach der Mahnung abgelaufen ist.',
  RUECKSTAND_ZU_GERING: 'Für eine Kündigung wegen Verzug muss mehr Miete offen sein.',
  MONATE_UNGUELTIG: 'Wähle eine Dauer des Ratenplans innerhalb der erlaubten Monate.',
  ERHOEHUNG_UNZULAESSIG: 'Diese Mieterhöhung ist im Moment nicht zulässig. Der Assistent nennt den Grund.',
  BETRAG_UEBER_MAXIMUM:
    'Die Miete liegt über dem zulässigen Maximum. Senke den Betrag auf höchstens das Maximum.',
  ABRECHNUNG_UNBEKANNT: 'Diese Abrechnung gibt es nicht.',
  ABRECHNUNG_STATUS: 'Dieser Schritt ist beim aktuellen Stand der Abrechnung nicht möglich.',
  WEG_UNBEKANNT: 'Diese Eigentümergemeinschaft gibt es nicht.',
  BESCHLUSS_UNBEKANNT: 'Diesen Beschlussantrag gibt es nicht.',
  ABSTIMMUNG_GESCHLOSSEN: 'Über diesen Antrag wird nicht mehr abgestimmt.',
  STIMME_UNGUELTIG: 'Diese Stimme ist nicht zulässig.',
  POLICE_ART_UNGUELTIG: 'Diese Art von Versicherung kannst du im Spiel noch nicht abschließen.',
  POLICE_EXISTIERT: 'Für diese Wohnung gibt es diese Versicherung schon.',
  POLICE_UNBEKANNT: 'Diese Versicherung gibt es in deinem Spiel nicht.',
  POLICE_WEG: 'Diese Versicherung gehört der Eigentümergemeinschaft. Du kannst sie nicht selbst kündigen.',
  POLICE_GEKUENDIGT: 'Diese Versicherung ist schon gekündigt.',
  LEERSTAND_GEMELDET: 'Den Leerstand hast du dem Versicherer schon gemeldet.',
  SCHADEN_UNBEKANNT: 'Diesen Schaden gibt es in deinem Spiel nicht.',
  SCHADEN_STATUS: 'Über diesen Schaden hast du schon entschieden.',
  GEBAEUDE_UNBEKANNT:
    'Zu diesem Objekt gibt es noch kein Gebäude. Das Gebäude entsteht mit dem ersten Monat nach der Übergabe.',
  BAUTEIL_GEMEINSCHAFT:
    'Dieses Bauteil gehört der Eigentümergemeinschaft. Darüber beschließt die Versammlung.',
  BAUTEIL_NICHT_DEFEKT: 'Dieses Bauteil ist nicht ausgefallen.',
  PROJEKT_EXISTIERT: 'Für dieses Bauteil läuft schon eine Maßnahme.',
  PROJEKT_UNBEKANNT: 'Diese Maßnahme gibt es in deinem Spiel nicht.',
  PROJEKT_STATUS: 'Dieser Schritt ist beim aktuellen Stand der Maßnahme nicht möglich.',
  PROJEKT_ANGEBOT_UNBEKANNT: 'Dieses Angebot gibt es nicht.',
  UMLAGE_UNZULAESSIG: 'Die Modernisierungsumlage ist so nicht möglich. Die Prüfung nennt den Grund.',
  STEUERJAHR_UNBEKANNT: 'Dieses Steuerjahr gibt es in deinem Spiel nicht.',
  STEUERJAHR_STATUS: 'Diese Erklärung ist schon abgegeben oder die Frist ist vorbei.',
  BODENANTEIL_UNGUELTIG: 'Dieser Bodenanteil ist nicht möglich. Wähle einen Wert im angezeigten Bereich.',
  AUFTEILUNG_GESPERRT:
    'Die Aufteilung lässt sich nicht mehr ändern, weil eine abgegebene Erklärung dieses Objekt schon enthält.',
  GRENZSTEUERSATZ_UNGUELTIG:
    'Dieser Grenzsteuersatz ist nicht möglich. Wähle einen Wert im angezeigten Bereich.',
  JAHRESABSCHLUSS_UNBEKANNT: 'Für dieses Jahr gibt es noch keinen Jahresabschluss.',
  KARTE_UNGUELTIG: 'Diese Karte gibt es im Rückblick nicht.',
  VORSATZ_UNGUELTIG: 'Schreibe einen kurzen Vorsatz. Er darf bis zu 200 Zeichen lang sein.',
  ROLLE_UNGUELTIG: 'Diese Verwaltung kannst du nicht beauftragen.',
  DELEGATION_EXISTIERT: 'Für dieses Objekt gibt es schon eine Verwaltung. Kündige sie zuerst.',
  DELEGATION_UNBEKANNT: 'Für dieses Objekt hast du keine Verwaltung beauftragt.',
  VERTRAG_LAEUFT: 'Der Vertrag läuft noch. Du kannst ihn nach der Mindestlaufzeit kündigen.',
  DARLEHEN_UNBEKANNT: 'Dieses Darlehen gibt es in deinem Spiel nicht.',
  DARLEHEN_STATUS: 'Dieses Darlehen ist nicht ausgezahlt oder schon abgelöst.',
  UEBER_RECHT:
    'Über dein Sondertilgungsrecht hinaus nimmt die Bank nur gegen eine Vorfälligkeitsentschädigung zurück. Bei den heutigen Zinsen wäre sie null, deshalb lehnt die Bank diesen Betrag ab. Tilge höchstens dein freies Recht.',
  ANSCHLUSS_GEWAEHLT: 'Für dieses Darlehen hast du schon einen Anschluss gewählt.',
  ANSCHLUSS_GESPERRT:
    'Diese Option steht für dieses Darlehen jetzt nicht zur Verfügung. Der Anschluss-Assistent nennt den Grund.',
  GUTACHTEN_GUELTIG:
    'Für dieses Objekt liegt schon ein Gutachten vor oder es ist bestellt. Ein zweites bringt erst nach einem Jahr etwas Neues.',
  MANGEL_UNBEKANNT: 'An diesem Objekt kennst du keine Feuchte, die du sanieren könntest.',
  MANGEL_IN_ARBEIT: 'Die Sanierung läuft schon.',
  KONTAKT_UNBEKANNT: 'Diesen Kontakt gibt es in deinem Spiel nicht.',
  KONTAKT_PAUSE:
    'Ihr habt euch gerade erst getroffen. Lass etwas Zeit vergehen, bevor du dich wieder meldest.',
  VERKAUF_UNBEKANNT: 'Diesen Verkauf gibt es nicht.',
  VERKAUF_LAEUFT: 'Für dieses Objekt läuft schon ein Verkauf. Brich ihn ab, wenn du neu anfangen willst.',
  KRISE_VORBEI: 'Der Lauf ist beendet. Die Krisenanalyse zeigt dir, wie es dazu kam.',
  KRISE_NICHT_AKTIV:
    'Im Moment gibt es keine Krise. Die Optionen stehen nur zur Verfügung, solange deine Liquidität angespannt ist.',
  PRIORITAET_UNGUELTIG: 'Die Reihenfolge muss alle sechs Zahlungen genau einmal enthalten.',
  OPTION_ENTSCHIEDEN: 'Über diese Option hast du schon entschieden.',
  OPTION_BRAUCHT_ZIEL: 'Diese Option braucht ein Darlehen oder ein Objekt. Wähle es in der Optionskarte aus.',
  STUNDUNG_LAEUFT: 'Für dieses Darlehen läuft schon eine Stundung.',
  VERKAUF_PHASE:
    'In diesem Stand des Verkaufs geht das nicht mehr. Nach der Beurkundung beim Notar bleibt der Vertrag bestehen.',
  VERKAUF_KANAL: 'Diesen Vertriebsweg gibt es für dein Objekt nicht.',
  GEBOT_UNBEKANNT: 'Dieses Gebot gibt es nicht mehr. Es ist abgelaufen oder schon entschieden.',
  AP_REICHT_NICHT:
    'Dafür reichen deine freien Aktionspunkte in diesem Monat nicht. Aktionspunkte sind Spielmechanik: Sie werden im nächsten Monat aufgefrischt, oder du gibst Verwaltung an einen Dienstleister ab.',
};

/** Befehle in Worten: `tat` für die Bestätigung nach dem Befehl, `knopf` für „Rückgängig: …“ (Z7 T6, O-07). */
export const BEFEHL_AKTION: Readonly<Record<BefehlTyp, { tat: string; knopf: string }>> = {
  nachrichtLesen: { tat: 'Nachricht gelesen', knopf: 'Nachricht lesen' },
  ereignisEntscheiden: { tat: 'Entscheidung getroffen', knopf: 'Entscheidung' },
  lebenshaltungAnpassen: { tat: 'Lebenshaltung angepasst', knopf: 'Lebenshaltung anpassen' },
  hilfestufeSetzen: { tat: 'Hilfestufe geändert', knopf: 'Hilfestufe ändern' },
  monatsberichtSetzen: { tat: 'Einstellung zum Monatsbericht geändert', knopf: 'Berichtseinstellung ändern' },
  reserveSchwelleSetzen: { tat: 'Reserveschwelle geändert', knopf: 'Reserveschwelle ändern' },
  kaufReviewAbschliessen: { tat: 'Kauf-Rückblick abgeschlossen', knopf: 'Rückblick abschließen' },
  tagebuchNotiz: { tat: 'Notiz ins Tagebuch geschrieben', knopf: 'Notiz speichern' },
  annahmenUebernehmen: { tat: 'Annahmen für künftige Käufe übernommen', knopf: 'Annahmen übernehmen' },
  zielSetzen: { tat: 'Ziel gesetzt', knopf: 'Ziel anlegen' },
  zielAendern: { tat: 'Ziel geändert', knopf: 'Ziel ändern' },
  merken: { tat: 'Angebot gemerkt', knopf: 'Angebot merken' },
  entmerken: { tat: 'Angebot von der Merkliste genommen', knopf: 'Angebot entmerken' },
  merkNotiz: { tat: 'Notiz gespeichert', knopf: 'Notiz speichern' },
  suchauftragAnlegen: { tat: 'Suchauftrag angelegt', knopf: 'Suchauftrag anlegen' },
  suchauftragAendern: { tat: 'Suchauftrag geändert', knopf: 'Suchauftrag ändern' },
  suchauftragLoeschen: { tat: 'Suchauftrag gelöscht', knopf: 'Suchauftrag löschen' },
  besichtigungBuchen: { tat: 'Besichtigung gebucht', knopf: 'Besichtigung buchen' },
  stelleAnsehen: { tat: 'Stelle angesehen', knopf: 'Ansehen' },
  genauerHinsehen: { tat: 'Genauer hingesehen', knopf: 'Genauer hinsehen' },
  stelleAnstreichen: { tat: 'Anstrich geändert', knopf: 'Anstreichen' },
  rundgangBeenden: { tat: 'Rundgang beendet', knopf: 'Rundgang beenden' },
  dokumentLesen: { tat: 'Dokument geöffnet', knopf: 'Öffnen' },
  dokumentAnstreichen: { tat: 'Anstrich geändert', knopf: 'Anstreichen' },
  dokumenteAbschliessen: { tat: 'Stapel abgeschlossen', knopf: 'Stapel abschließen' },
  verkaeuferAnrufen: { tat: 'Verkäufer angerufen', knopf: 'Anrufen' },
  frageStellen: { tat: 'Am Telefon gefragt', knopf: 'Fragen' },
  unterlagenAnfordern: { tat: 'Unterlagen angefordert', knopf: 'Unterlagen anfordern' },
  gutachterBestellen: { tat: 'Gutachter bestellt', knopf: 'Gutachter bestellen' },
  mangelBeheben: { tat: 'Sanierung beauftragt', knopf: 'Feuchte sanieren lassen' },
  dealStarten: { tat: 'Kauf gestartet', knopf: 'Kauf starten' },
  kaufangebot: { tat: 'Kaufangebot abgegeben', knopf: 'Kaufangebot abgeben' },
  gegenangebotAnnehmen: { tat: 'Gegenangebot angenommen', knopf: 'Gegenangebot annehmen' },
  beurkunden: { tat: 'Kaufvertrag beurkundet', knopf: 'Kaufvertrag beurkunden' },
  dealAbbrechen: { tat: 'Kauf abgebrochen', knopf: 'Kauf abbrechen' },
  kreditanfrage: { tat: 'Kreditanfrage gestellt', knopf: 'Kreditanfrage stellen' },
  unterlagenNachreichen: { tat: 'Unterlagen nachgereicht', knopf: 'Unterlagen nachreichen' },
  bestaetigungAnfragen: { tat: 'Bestätigung angefragt', knopf: 'Bestätigung anfragen' },
  rahmenKuendigen: { tat: 'Dispo und Kartenrahmen gekündigt', knopf: 'Dispo und Kartenrahmen kündigen' },
  kreditangebotAnnehmen: { tat: 'Kreditangebot angenommen', knopf: 'Kreditangebot annehmen' },
  kreditangebotAblehnen: { tat: 'Kreditangebot abgelehnt', knopf: 'Kreditangebot ablehnen' },
  inserieren: { tat: 'Wohnung inseriert', knopf: 'Inserat schalten' },
  bewerberPruefen: { tat: 'Bewerber wird geprüft', knopf: 'Bewerber prüfen' },
  mietvertragSchliessen: { tat: 'Mietvertrag geschlossen', knopf: 'Mietvertrag schließen' },
  mahnen: { tat: 'Mieter gemahnt', knopf: 'Mahnung schicken' },
  abmahnen: { tat: 'Mieter abgemahnt', knopf: 'Abmahnung schicken' },
  stunden: { tat: 'Ratenplan vereinbart', knopf: 'Ratenplan vereinbaren' },
  kuendigenWegenVerzug: { tat: 'Wegen Zahlungsverzug gekündigt', knopf: 'Kündigung aussprechen' },
  raeumungsklage: { tat: 'Räumungsklage eingereicht', knopf: 'Räumungsklage einreichen' },
  mieterhoehungVormerken: { tat: 'Mieterhöhung vorgemerkt', knopf: 'Mieterhöhung vormerken' },
  mieterhoehungKlage: { tat: 'Klage auf Zustimmung eingereicht', knopf: 'Klage auf Zustimmung' },
  nkaErstellen: { tat: 'Nebenkostenabrechnung erstellt', knopf: 'Abrechnung erstellen' },
  nkaVersenden: { tat: 'Nebenkostenabrechnung verschickt', knopf: 'Abrechnung verschicken' },
  steuererklaerungAbgeben: { tat: 'Steuererklärung abgegeben', knopf: 'Erklärung abgeben' },
  kaufpreisaufteilungSetzen: { tat: 'Kaufpreisaufteilung gesetzt', knopf: 'Aufteilung speichern' },
  grenzsteuersatzSetzen: { tat: 'Steuerannahme geändert', knopf: 'Übernehmen' },
  debriefPausieren: { tat: 'Rückblick unterbrochen', knopf: 'Später fortsetzen' },
  debriefUeberspringen: { tat: 'Rückblick übersprungen', knopf: 'Rückblick überspringen' },
  vorsatzSpeichern: { tat: 'Vorsatz gespeichert', knopf: 'Vorsatz speichern' },
  vorauszahlungAnpassen: { tat: 'Vorauszahlung angepasst', knopf: 'Vorauszahlung anpassen' },
  wegAbstimmen: { tat: 'Stimme abgegeben', knopf: 'Stimme abgeben' },
  sondertilgungVormerken: { tat: 'Sondertilgung gebucht', knopf: 'Sondertilgung buchen' },
  anschlussWaehlen: { tat: 'Anschluss gewählt', knopf: 'Anschluss wählen' },
  gutachtenBeauftragen: { tat: 'Gutachten beauftragt', knopf: 'Gutachten beauftragen' },
  verkaufStarten: { tat: 'Verkauf gestartet', knopf: 'Verkauf starten' },
  preisAendern: { tat: 'Listenpreis geändert', knopf: 'Listenpreis ändern' },
  angebotAnnehmen: { tat: 'Gebot angenommen', knopf: 'Gebot annehmen' },
  verkaufAbbrechen: { tat: 'Verkauf abgebrochen', knopf: 'Verkauf abbrechen' },
  prioritaetSetzen: { tat: 'Zahlungsreihenfolge geändert', knopf: 'Zahlungsreihenfolge ändern' },
  optionWaehlen: { tat: 'Option entschieden', knopf: 'Option entscheiden' },
  stundungBeantragen: { tat: 'Stundung beantragt', knopf: 'Stundung beantragen' },
  freihandverkauf: { tat: 'Freihandverkauf gestartet', knopf: 'Freihandverkauf starten' },
  netzwerkPflegen: { tat: 'Kontakt getroffen', knopf: 'Treffen' },
  delegieren: { tat: 'Verwaltung beauftragt', knopf: 'Verwaltung beauftragen' },
  selbstEinziehen: { tat: 'Selbst eingezogen', knopf: 'Selbst einziehen' },
  lebensereignis: { tat: 'Im Alltag entschieden', knopf: 'So entscheiden' },
  ausziehen: { tat: 'Aus deiner Wohnung ausgezogen', knopf: 'Ausziehen' },
  delegationKuendigen: { tat: 'Verwaltung gekündigt', knopf: 'Verwaltung kündigen' },
  policeAbschliessen: { tat: 'Versicherung abgeschlossen', knopf: 'Versicherung abschließen' },
  policeKuendigen: { tat: 'Versicherung gekündigt', knopf: 'Versicherung kündigen' },
  leerstandMelden: { tat: 'Leerstand gemeldet', knopf: 'Leerstand melden' },
  schadenMelden: { tat: 'Schaden gemeldet', knopf: 'Schaden melden' },
  schadenSelbstTragen: { tat: 'Schaden selbst getragen', knopf: 'Schaden selbst tragen' },
  massnahmePlanen: { tat: 'Maßnahme geplant', knopf: 'Maßnahme planen' },
  angeboteEinholen: { tat: 'Angebote eingeholt', knopf: 'Angebote einholen' },
  beauftragen: { tat: 'Maßnahme beauftragt', knopf: 'Beauftragen' },
  umlageErklaeren: { tat: 'Modernisierungsumlage erklärt', knopf: 'Umlage erklären' },
  bauteilNotreparatur: { tat: 'Notreparatur beauftragt', knopf: 'Notreparatur beauftragen' },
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
    return {
      text: `${abgeschlossen} abgeschlossen. Kontostand ${euro(m.kontostandCent, true)}.`,
      sichtbar: false,
    };
  }
  const n = `${anzahlMonate(m.simulierteMonate)} simuliert.`;
  switch (m.stoppGrund) {
    case 'ENTSCHEIDUNG':
      return { text: `${n} Gestoppt, weil eine Entscheidung auf dich wartet.`, sichtbar: true };
    case 'ZIEL':
      return { text: `${n} Gestoppt, weil ${monatLang(m.monat)} erreicht ist.`, sichtbar: true };
    case 'SUCHTREFFER':
      return {
        text: `${n} Gestoppt, weil dein Suchauftrag Treffer hat. Sie stehen im Posteingang.`,
        sichtbar: true,
      };
    case 'LIMIT':
      return {
        text: `${n} Gestoppt, weil in dieser Zeit nichts zu entscheiden war. Mehr Monate am Stück rechnet das Spiel nicht.`,
        sichtbar: true,
      };
    default:
      return { text: n, sichtbar: true };
  }
}

/** Kurzform für die eine Zeile auf dem Handy; der Link daneben sagt, wie es weitergeht. */
export function weiterMeldungKurz(m: WeiterMeldung): string {
  if (m.simulierteMonate === 0) return 'Erst entscheiden.';
  if (m.entscheidungId) return 'Entscheidung wartet.';
  if (m.modus === 'MONAT') return `${monatKurz(plusMonate(m.monat, -1))} abgeschlossen.`;
  return `${anzahlMonate(m.simulierteMonate)} simuliert.`;
}

export function offenText(n: number): string {
  return n === 1 ? '1 Entscheidung offen' : `${n} Entscheidungen offen`;
}
