/** Texte der Seite Instandhaltung und Modernisierung (03 S-24). du-Anrede, keine Gedankenstriche. */
import type { BauteilTyp, DeckungsCode, Gefahr, PoliceArt, ProjektStatus } from '@immo/sim-core';

export const BAUTEIL_NAME: Readonly<Record<BauteilTyp, string>> = {
  DACH: 'Dach',
  FASSADE: 'Fassade',
  FENSTER: 'Fenster',
  HEIZUNG: 'Heizung',
  LEITUNGEN: 'Leitungen',
  ELEKTRIK: 'Elektrik',
  BAD: 'Bad',
  BODEN: 'Böden',
};

export const PROJEKT_SCHRITT: Readonly<Record<ProjektStatus, string>> = {
  GEPLANT: 'Geplant',
  ANGEBOTE: 'Angebote da',
  ANGEKUENDIGT: 'Dem Mieter angekündigt',
  BEAUFTRAGT: 'Beauftragt',
  BAU: 'Im Bau',
  ABGENOMMEN: 'Abgenommen',
};

export const UMFANG_NAME = {
  INSTANDSETZUNG: 'Instandsetzung',
  MODERNISIERUNG: 'Modernisierung',
} as const;

export const UMFANG_ERKLAERUNG = {
  INSTANDSETZUNG: 'Gleichartiger Ersatz. Du bekommst Erhaltungsaufwand, aber keine Mietumlage.',
  MODERNISIERUNG:
    'Bessere Ausführung mit Aufschlag. Bei einer vermieteten Wohnung kündigst du sie an und kannst danach einen Teil der Kosten auf die Miete umlegen.',
} as const;

export const POLICE_NAME: Readonly<Record<PoliceArt, string>> = {
  GEBAEUDE: 'Gebäudeversicherung',
  ELEMENTAR: 'Elementarversicherung',
  HAFTPFLICHT: 'Haus- und Grundbesitzerhaftpflicht',
  GEWAESSER: 'Gewässerschadenhaftpflicht',
  GLAS: 'Glasversicherung',
  MIETAUSFALL_BAU: 'Mietausfall bei Bauschäden',
  MIETAUSFALL_ZAHLUNG: 'Mietausfall bei Zahlungsunfähigkeit',
  RECHTSSCHUTZ: 'Vermieterrechtsschutz',
  BAUHERR: 'Bauherrenhaftpflicht',
};

export const POLICE_DECKUNG: Readonly<Record<PoliceArt, string>> = {
  GEBAEUDE: 'Leitungswasser, Sturm, Hagel und Brand am Gebäude.',
  ELEMENTAR: 'Starkregen, Rückstau und Überschwemmung. Fehlt in der Gebäudeversicherung.',
  HAFTPFLICHT: 'Forderungen Dritter, zum Beispiel nach einem Sturz auf dem Gehweg.',
  GEWAESSER: 'Schäden durch ausgelaufenes Öl und Sanierung von Boden und Wasser.',
  GLAS: 'Bruch von Fenstern und Glasflächen.',
  MIETAUSFALL_BAU: 'Mieteinnahmen, die nach einem versicherten Schaden ausfallen.',
  MIETAUSFALL_ZAHLUNG: 'Mieteinnahmen, wenn ein Mieter dauerhaft nicht zahlt.',
  RECHTSSCHUTZ: 'Anwalts- und Gerichtskosten bei Streit mit Mietern.',
  BAUHERR: 'Haftung während eines Umbaus.',
};

export const GEFAHR_NAME: Readonly<Record<Gefahr, string>> = {
  LEITUNGSWASSER: 'Leitungswasserschaden',
  STURM_HAGEL: 'Sturm- oder Hagelschaden',
  BRAND: 'Brandschaden',
  STARKREGEN: 'Starkregenschaden',
  HAFTPFLICHT: 'Haftpflichtforderung',
  GEWAESSER: 'Gewässerschaden',
  MIETAUSFALL: 'Mietausfall',
};

export const DECKUNG_TEXT: Readonly<Record<DeckungsCode, string>> = {
  GEDECKT: 'Die Versicherung zahlt nach Abzug des Selbstbehalts.',
  KEINE_POLICE: 'Du hast keine passende Versicherung. Du trägst den Schaden allein.',
  GEFAHR_NICHT_VERSICHERT: 'Die Police deckt diese Gefahr nicht. Du trägst den Schaden allein.',
  POLICE_GEKUENDIGT: 'Die Police war schon gekündigt. Du trägst den Schaden allein.',
  FRIST_VERSAEUMT:
    'Die Meldefrist im Spiel ist abgelaufen, der Versicherer zahlt nichts. Im echten Fall hängt eine Kürzung davon ab, wie schwer das Versäumnis wiegt.',
  VERSCHLEISS:
    'Das Dach ist am Ende seiner Lebensdauer. Schäden durch Verschleiß zahlt die Versicherung nicht.',
  UNTER_SELBSTBEHALT: 'Der Schaden liegt unter dem Selbstbehalt. Die Meldung bringt dir nichts.',
  UNTERVERSICHERT: 'Die Versicherungssumme ist zu niedrig. Der Versicherer kürzt die Leistung.',
  LEERSTAND_NICHT_GEMELDET: 'Du hast den Leerstand nicht gemeldet. Der Versicherer kürzt die Leistung.',
};

export const SCHADEN_STATUS: Readonly<Record<string, string>> = {
  ENTSTANDEN: 'Offen, du musst melden oder selbst tragen',
  GEMELDET: 'Gemeldet, der Versicherer prüft',
  REGULIERT: 'Reguliert',
  SELBST_GETRAGEN: 'Selbst getragen',
};

export const UMLAGE_GRUND: Readonly<Record<string, string>> = {
  STAFFEL_VEREINBART: 'Bei einer Staffelmiete ist keine Umlage möglich.',
  INDEX_VEREINBART:
    'Bei einer Indexmiete darfst du nur Maßnahmen umlegen, die du nicht zu vertreten hast. Eine frei gewählte Modernisierung gehört nicht dazu.',
  SPERRE_559C:
    'Nach einem vereinfachten Verfahren sind weitere Umlagen grundsätzlich für fünf Jahre gesperrt.',
  KAPPUNG_AUSGESCHOEPFT: 'Die Kappung der letzten sechs Jahre ist ausgeschöpft.',
  KEINE_ANRECHENBAREN_KOSTEN: 'Nach den Abzügen bleiben keine anrechenbaren Kosten.',
  KOSTEN_UEBER_GRENZE: 'Die Kosten liegen über der Grenze des vereinfachten Verfahrens.',
  KEINE_FOERDERUNG: 'Dafür gibt es keine Förderung.',
  KEIN_PROJEKT: 'Die Maßnahme ist noch nicht abgenommen.',
  KEIN_MIETVERTRAG: 'Die Wohnung ist nicht vermietet.',
  ERHOEHUNG_LAEUFT: 'Es läuft schon eine Mieterhöhung.',
  BEREITS_ERKLAERT: 'Die Umlage ist schon erklärt.',
  KEINE_MODERNISIERUNG: 'Eine Instandsetzung kannst du nicht umlegen.',
};
