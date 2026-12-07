import type {
  AbrFehlerKlasse,
  KostenArt,
  KuerzungGrund,
  NkaStatus,
  Schluessel,
  UmlageCode,
} from '@immo/sim-core';

/** Namen der Kostenarten (Wirtschaftsplan, Abrechnung). Nummer des § 2 BetrKV steht daneben, wo es eine gibt. */
export const KOSTENART_TEXT: Readonly<Record<KostenArt, string>> = {
  GRUNDSTEUER: 'Grundsteuer',
  WASSER: 'Wasserversorgung',
  ENTWAESSERUNG: 'Entwässerung',
  HEIZUNG: 'Heizung',
  WARMWASSER: 'Warmwasser',
  AUFZUG: 'Aufzug',
  MUELL: 'Müllbeseitigung und Straßenreinigung',
  REINIGUNG: 'Gebäudereinigung',
  GARTEN: 'Gartenpflege',
  STROM: 'Allgemeinstrom',
  SCHORNSTEIN: 'Schornsteinreinigung',
  VERSICHERUNG: 'Gebäudeversicherung',
  HAUSWART: 'Hauswart',
  ANTENNE: 'Antenne und Kabel',
  WAESCHE: 'Wascheinrichtung',
  SONSTIGE: 'Sonstige Betriebskosten',
  VERWALTUNG: 'Verwaltervergütung',
  INSTANDHALTUNG: 'Instandhaltung und Reparaturen',
  MODERNISIERUNG: 'Modernisierung',
  ANSCHAFFUNG: 'Anschaffungen',
  RUECKLAGE: 'Zuführung zur Instandhaltungsrücklage',
  SONDERUMLAGE: 'Sonderumlage',
  KONTOFUEHRUNG: 'Kontoführung der Gemeinschaft',
  VERSAMMLUNG: 'Kosten der Eigentümerversammlung',
  VERSICHERUNG_NU: 'Versicherung ohne Umlage',
  CO2_VERMIETER: 'CO₂-Kosten, Anteil des Vermieters',
  KABEL_GRUNDGEBUEHR: 'Kabelanschluss, Grundgebühr',
  RAUCHMELDER_MIETE: 'Miete für Rauchmelder',
  VERWALTUNGSPAUSCHALE: 'Verwaltungspauschale',
  LEERSTAND: 'Leerstand',
};

export const SCHLUESSEL_TEXT: Readonly<Record<Schluessel, string>> = {
  FLAECHE: 'nach Wohnfläche',
  VERBRAUCH: 'nach Verbrauch',
  PERSONEN: 'nach Personen',
  EINHEIT: 'je Wohnung',
  MEA: 'nach Miteigentumsanteil',
};

/** Satz zum Prüfergebnis einer Position; die Regel dahinter nennt die Erklär-Spalte. */
export const UMLAGE_GRUND_TEXT: Readonly<Record<UmlageCode, string>> = {
  OK: 'Umlagefähig, im Mietvertrag vereinbart.',
  NICHT_IN_BETRKV: 'Steht nicht im Katalog des § 2 BetrKV. Die Kosten bleiben bei dir.',
  NICHT_VEREINBART: 'Im Mietvertrag nicht vereinbart. Die Kosten bleiben bei dir.',
  SCHLUESSEL_UNZULAESSIG:
    'Der Umlageschlüssel ist für diese Position nicht zulässig. Die Kosten bleiben bei dir.',
  HEIZKOSTEN_REGEL: 'Nach den Regeln der Heizkostenverordnung gekürzt.',
  FORMELL: 'Die Abrechnung ist formell fehlerhaft. Die Position zählt nicht.',
};

/** Begründung je Kürzungsgrund der Heizkosten; der Prozentsatz kommt aus dem Parameter der Regel. */
export const KUERZUNG_GRUND_TEXT: Readonly<Record<KuerzungGrund, (prozent: string) => string>> = {
  VERBRAUCH: (p) => `Der Verbrauch ist nicht nach Zählern verteilt, dein Mieter darf um ${p} kürzen.`,
  WARMWASSER: (p) => `Warmwasser ist nicht getrennt erfasst, dein Mieter darf um ${p} kürzen.`,
  FERNABLESUNG: (p) => `Die Zähler sind nicht fernablesbar, dein Mieter darf um ${p} kürzen.`,
  CO2: (p) => `Die CO₂-Kosten und dein Anteil daran sind nicht ausgewiesen, dein Mieter darf um ${p} kürzen.`,
};

/** Abzug vom Hauswart: Anteile für Instandhaltung und Verwaltung sind nicht umlagefähig. */
export const HAUSWART_ABZUG_TEXT = (p: string) =>
  `Abzug von ${p} für Reparaturen und Verwaltung, die ein Hauswart auch erledigt. Diese Anteile darfst du nicht umlegen.`;

/** Heizung nach Abzug des CO₂-Anteils des Vermieters (eigene Zeile). */
export const HEIZUNG_CO2_TEXT =
  'Dein Anteil an den CO₂-Kosten ist abgezogen, er steht in einer eigenen Zeile.';

export const STATUS_TEXT: Readonly<Record<NkaStatus, string>> = {
  OFFEN: 'noch nicht erstellt',
  ERSTELLT: 'erstellt',
  ZUGEGANGEN: 'beim Mieter',
  FRIST_VERSTRICHEN: 'Frist verpasst',
};

/** Fehler, die der Mieter bemerkt hat. Nicht entdeckte Fehler zeigt die Seite nie (INV-09). */
export const FEHLERKLASSE_TEXT: Readonly<Record<AbrFehlerKlasse, string>> = {
  FORMELL: 'Die Abrechnung war formell fehlerhaft.',
  MATERIELL: 'Eine Position war zu hoch angesetzt.',
  HKV_CO2: 'Heizkosten oder der CO₂-Anteil waren nicht richtig abgerechnet.',
  WEG_UEBERNAHME: 'Posten der WEG-Abrechnung wurden ungeprüft übernommen, die nicht umlagefähig sind.',
};
