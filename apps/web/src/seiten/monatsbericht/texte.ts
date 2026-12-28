import type { BewegungsPosten, NachrichtCode, Termin, Vorgang } from '@immo/sim-core';

const NBSP = '\u00a0';

export const POSTEN_TEXT: Readonly<Record<BewegungsPosten, string>> = {
  MIETEN: 'Mieten',
  HAUSGELD: 'Hausgeld',
  ZINSEN: 'Zinsen',
  TILGUNG: 'Tilgung',
  SPARRATE: 'Sparrate aus Gehalt',
  EINMALIG: 'Einmaliges',
};

export const TERMIN_TEXT: Readonly<Record<Termin['code'], string>> = {
  NOTAR_TERMIN_BIS: 'Notartermin bis',
  KNK_FAELLIG: 'Kaufnebenkosten fällig',
  KAUFPREIS_FAELLIG: 'Kaufpreis fällig',
  UEBERGABE: 'Übergabe der Wohnung',
  MIETBEGINN: 'Mietvertrag beginnt',
  ZUSAGE_ENDE: 'Zusage der Bank läuft ab',
  REVIEW: 'Rückblick auf deinen Kauf',
};

export const VORGANG_TYP_TEXT: Readonly<Record<Vorgang['typ'], string>> = {
  KAUF: 'Kauf',
  KREDIT: 'Kreditanfrage',
  VERMIETUNG: 'Vermietung',
};

export const VORGANG_STATUS_TEXT: Readonly<Record<string, string>> = {
  LEER_HERRICHTUNG: 'Wohnung wird hergerichtet',
  INSERIERT: 'Inserat läuft',
  AUSWAHL: 'Bewerber warten auf deine Wahl',
  VERTRAG: 'Mietvertrag ist geschlossen, Beginn steht aus',
  LAEUFT: 'Bank prüft noch',
  BEANTWORTET: 'Bank hat geantwortet',
};

export const ROUTINE_BUCHUNG_TEXT: Readonly<Record<string, (n: number) => string>> = {
  MIETE_KALT: (n) => (n === 1 ? `1${NBSP}Miete eingegangen` : `${n}${NBSP}Mieten eingegangen`),
  HAUSGELD_NICHT_UMLAGEF: (n) => (n === 1 ? `1${NBSP}Hausgeldabbuchung` : `${n}${NBSP}Hausgeldabbuchungen`),
};

export const BERICHT_MODI: ReadonlyArray<{
  wert: 'IMMER' | 'AUFFAELLIG' | 'NIE';
  titel: string;
  text: string;
}> = [
  {
    wert: 'IMMER',
    titel: 'Nach jedem Monat',
    text: 'Der Bericht öffnet sich von selbst, sobald ein Monat abgeschlossen ist.',
  },
  {
    wert: 'AUFFAELLIG',
    titel: 'Nur bei Auffälligkeiten',
    text: 'Ruhige Monate zeigen nur eine Meldung mit Link zum Bericht. Bei Auffälligem öffnet er sich.',
  },
  { wert: 'NIE', titel: 'Nie von selbst', text: 'Der Bericht bleibt im Archiv, du rufst ihn selbst auf.' },
];

/** Kurztitel für gebündelte Routinemeldungen (der volle Titel braucht die einzelne Nachricht). */
export const ROUTINE_NACHRICHT_TEXT: Readonly<Record<NachrichtCode, string>> = {
  WILLKOMMEN: 'Willkommen im Spiel',
  ERBE_ETW_FOLGT: 'Hinweis zur Erbschaft',
  ERBE_ETW: 'Geerbte Wohnung übernommen',
  MARKTLAGE: 'Marktlage',
  POLITIK: 'Politik',
  MONATSABSCHLUSS: 'Monatsabschluss',
  NEUES_JAHR: 'Neues Jahr begonnen',
  KONTO_NEGATIV: 'Konto im Minus',
  BESICHTIGUNG_TERMIN: 'Besichtigungstermin',
  BESICHTIGUNG_ERGEBNIS: 'Ergebnis einer Besichtigung',
  UNTERLAGEN_DA: 'Unterlagen angekommen',
  UNTERLAGEN_ERGEBNIS: 'Ergebnis der Unterlagenprüfung',
  SUCHAUFTRAG_TREFFER: 'Treffer deiner Suchaufträge',
  GUTACHTER_ERGEBNIS: 'Bericht des Gutachters',
  MANGEL_ENTDECKT: 'Mangel entdeckt',
  MANGEL_BEHOBEN: 'Mangel behoben',
  ANGEBOT_NICHT_VERFUEGBAR: 'Angebot nicht mehr verfügbar',
  BANK_ANTWORT: 'Antwort der Bank',
  BANK_RUECKFRAGE: 'Rückfrage der Bank',
  ZUSAGE_LAEUFT_AB: 'Zusage läuft ab',
  ANSCHLUSS_FENSTER: 'Zinsbindung endet bald',
  ANSCHLUSS_STANDARDFOLGE: 'Standardfolge nach der Zinsbindung',
  ANSCHLUSS_WIRKT: 'Anschluss gilt jetzt',
  VERKAEUFER_ANTWORT: 'Antwort des Verkäufers',
  NOTARENTWURF: 'Notarentwurf liegt vor',
  KAUFPREIS_FAELLIG: 'Kaufpreis fällig',
  UEBERGABE: 'Übergabe',
  DEAL_VERLOREN: 'Kauf gescheitert',
  BEWERBER_EINGANG: 'Neue Bewerbungen',
  BEWERBER_PRUEFUNG_ERGEBNIS: 'Prüfergebnis zu Bewerbern',
  MIETVERTRAG_BEGINNT: 'Mietvertrag begonnen',
  MIETE_FEHLT: 'Miete fehlt',
  MIETER_VERZUG: 'Mieter zahlt nicht',
  MIETER_AUSFALL: 'Gekündigter Mieter bleibt',
  MIETER_ZAHLT_NACH: 'Mieter hat nachgezahlt',
  VERWALTER_MAHNUNG: 'Dein Verwalter hat gemahnt',
  MIETER_KUENDIGT: 'Mieter kündigt',
  MIETER_AUSZUG: 'Mieter ausgezogen',
  MIETERHOEHUNG_ABGELEHNT: 'Mieter lehnt Erhöhung ab',
  MIETERHOEHUNG_WIRKT: 'Mieterhöhung wirkt',
  EREIGNIS: 'Ereignis aus dem Katalog',
  NKA_ERSTELLEN: 'Abrechnung steht an',
  NKA_FRIST_DROHT: 'Frist der Abrechnung läuft ab',
  NKA_ZUGEGANGEN: 'Abrechnung beim Mieter',
  NKA_WIDERSPRUCH: 'Mieter widerspricht der Abrechnung',
  NKA_FRIST_VERSTRICHEN: 'Frist der Abrechnung verpasst',
  VORAUSZAHLUNG_ANGEPASST: 'Vorauszahlung angepasst',
  JAHRESABSCHLUSS_VORAUS: 'Jahresabschluss steht bevor',
  JAHRESABSCHLUSS_BEREIT: 'Jahresabschluss bereit',
  STEUERERKLAERUNG_FAELLIG: 'Steuererklärung steht an',
  STEUERSCHAETZUNG: 'Finanzamt schätzt',
  STEUERBESCHEID: 'Steuerbescheid eingetroffen',
  STEUERAENDERUNG: 'Finanzamt rechnet neu',
  WEG_EINLADUNG: 'Einladung zur Versammlung',
  WEG_BESCHLUSS: 'Beschluss der Versammlung',
  SONDERUMLAGE_FAELLIG: 'Sonderumlage fällig',
  KAUF_REVIEW: 'Rückblick auf einen Kauf',
  GUTACHTEN_FERTIG: 'Gutachten liegt vor',
  VERKAUF_GEBOT: 'Gebot für dein Objekt',
  VERKAUF_ABSPRUNG: 'Käufer abgesprungen',
  VERKAUF_FINANZIERUNG_GESCHEITERT: 'Finanzierung des Käufers gescheitert',
  VERKAUF_VOLLZOGEN: 'Verkauf vollzogen',
  KRISE_STUFE: 'Stufe der Liquidität',
  KRISE_BANK: 'Schritt der Bank',
  KRISE_ENDE: 'Ende des Laufs',
  NETZWERK_HINWEIS: 'Hinweis eines Kontakts',
  REGION_KIPPT: 'Dein Markt dreht',
};
