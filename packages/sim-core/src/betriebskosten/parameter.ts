/**
 * Parameter der Betriebskostenabrechnung (02 §2.9, 12 §2; ADR 0009). Fristen und Kürzungen sind belegt (Vault, Stand
 * 30.09.2026), Fehlerraten und Heizkosten GESCHÄTZT (LR-36, LR-45), Grundsteuer GESCHÄTZT (LR-32). Stichtage stehen als
 * `JJJJMM` (Einheit `text`), nie als Literal im Code.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-06';
const Q = '02 §2.9; 12 §2';

type Zeile = readonly [
  string,
  string,
  number,
  Parameter['einheit'],
  ParameterStatus,
  string,
  (string | undefined)?,
  (string | undefined)?,
];

const ZEILEN = [
  [
    'opex.betrkv.katalog',
    'Umlagefähige Kostenarten des § 2 BetrKV (Nummern 1 bis 17)',
    17,
    'anteil',
    'BELEGT',
    `${Q} §2.1: [[Betriebskosten]] (A, Stand 2026-09-30)`,
    undefined,
    'Katalog in `betriebskosten/katalog.ts`; Instandhaltung, Verwaltung und Anschaffung sind nie umlagefähig.',
  ],
  [
    'opex.fristen.abrechnung',
    'Frist für den Zugang der Abrechnung nach Periodenende',
    12,
    'monate',
    'BELEGT',
    `${Q} §2.6: [[Nebenkostenabrechnung]] (A)`,
    undefined,
    'Danach ist die Nachforderung ausgeschlossen, ein Guthaben bleibt erstattungsfähig (INV-26).',
  ],
  [
    'opex.fristen.zeitraumMax',
    'Längster Abrechnungszeitraum',
    12,
    'monate',
    'BELEGT',
    `${Q} §2.6: [[Nebenkostenabrechnung]] (A)`,
  ],
  [
    'opex.fristen.einwendung',
    'Einwendungsfrist des Mieters ab Zugang',
    12,
    'monate',
    'BELEGT',
    `${Q} §2.6: [[Nebenkostenabrechnung]] § 556 Abs. 3 S. 5 BGB (A); BGH VIII ZR 6/24 erweitert nur auf das Wirtschaftlichkeitsgebot, Volltext ungeprüft`,
  ],
  [
    'opex.fristen.pruefung',
    'Prüffrist bis zur Fälligkeit der Nachzahlung',
    30,
    'tage',
    'BELEGT',
    `${Q} §2.6: [[Nebenkostenabrechnung]] (A), in der Regel 30 Tage`,
    undefined,
    'Im Spiel wird die Nachzahlung im Monat nach dem Zugang fällig.',
  ],
  [
    'opex.fristen.verjaehrung',
    'Verjährung der Nachzahlung ab Ende des Jahres der Abrechnung',
    3,
    'jahre',
    'BELEGT',
    `${Q} §2.6: §§ 195, 199 BGB`,
  ],
  [
    'opex.stichtag.kabelGrundgebuehr',
    'Stichtag, ab dem die Kabel-Grundgebühr nicht mehr umlagefähig ist (JJJJMM)',
    202_407,
    'text',
    'BELEGT',
    `${Q} §2.1: Betriebskosten, TKG-Novelle (01.07.2024)`,
  ],
  [
    'opex.stichtag.fernablesung',
    'Stichtag, ab dem fehlende Fernablesung die Heizkosten kürzt (JJJJMM)',
    202_701,
    'text',
    'BELEGT',
    `${Q} §2.4: [[Heizkostenabrechnung]] (A), Nachrüstung bis 31.12.2026`,
  ],
  [
    'opex.stichtag.co2Paragraf5a',
    'Stichtag, ab dem die hälftige Teilung nach § 5a CO2KostAufG gilt (JJJJMM)',
    202_801,
    'text',
    'BELEGT',
    `${Q} §2.5: [[CO2-Kostenaufteilung]] (P), GModG-Folgeänderung`,
    undefined,
    'Nicht auf heutige Abrechnungen anwenden.',
  ],
  [
    'opex.kuerzung.hkv',
    'Kürzung bei fehlender verbrauchsabhängiger Verteilung (§ 12 HeizkostenV)',
    1_500,
    'bp',
    'BELEGT',
    `${Q} §2.4: [[Heizkostenabrechnung]] (A)`,
  ],
  [
    'opex.kuerzung.co2',
    'Kürzung, wenn der CO₂-Vermieteranteil nicht ausgewiesen ist (§ 7 Abs. 4 CO2KostAufG)',
    300,
    'bp',
    'ABGELEITET',
    `${Q} §2.4: [[CO2-Kostenaufteilung]] (P)`,
    'Widerspruch L-39 (a): Der Vault nennt 3 %, führt die Rechtsfolge aber als ungeklärt (LR-45).',
  ],
  [
    'opex.kuerzung.verbrauchsinfo',
    'Kürzung bei fehlender monatlicher Verbrauchsinformation (§ 6a HeizkostenV)',
    300,
    'bp',
    'BELEGT',
    `${Q} §2.4: [[Heizkostenabrechnung]] (A)`,
  ],
  [
    'opex.kuerzung.fernablesung',
    'Kürzung bei fehlender fernablesbarer Ausstattung (ab Stichtag)',
    300,
    'bp',
    'BELEGT',
    `${Q} §2.4: [[Heizkostenabrechnung]] (A)`,
  ],
  [
    'opex.fehler.basisrate',
    'Grundwahrscheinlichkeit eines materiellen Fehlers je Position',
    300,
    'bp',
    'GESCHÄTZT',
    `${Q} §2.8; Zahlenwert Annahme Z10`,
    'LR-36',
    'Es gibt keine belegten Häufigkeiten. Die Rate steigt mit der Komplexität der Position (Faktor) und sinkt mit Erfahrung.',
  ],
  [
    'opex.fehler.komplexitaet.weg',
    'Faktor auf die Fehlerrate für Positionen aus einer WEG (x100)',
    250,
    'faktor_x100',
    'GESCHÄTZT',
    `${Q} §2.8; Zahlenwert Annahme Z10`,
    'LR-36',
    'WEG-Übernahme ist laut Vault der häufigste Fehler.',
  ],
  [
    'opex.fehler.komplexitaet.nr17',
    'Faktor auf die Fehlerrate für Nr. 17 und Hauswart (x100)',
    200,
    'faktor_x100',
    'GESCHÄTZT',
    `${Q} §2.8; Zahlenwert Annahme Z10`,
    'LR-36',
  ],
  [
    'opex.fehler.erfahrung.je',
    'Minderung der Fehlerrate je zugegangener Abrechnung (Erfahrung)',
    1_000,
    'bp',
    'DESIGN',
    `${Q} §2.8; Spielmechanik Z10`,
    undefined,
    'Die Fehlerrate sinkt um diesen Anteil je zugegangener Abrechnung, bis höchstens zur Hälfte.',
  ],
  [
    'opex.fehler.anteil',
    'Anteil einer fehlerhaften Position, der zu Unrecht gefordert wird',
    2_000,
    'bp',
    'GESCHÄTZT',
    `${Q} §2.8: Wartung/Reparatur 80/20 (12 §2.1); Zahlenwert Annahme Z10`,
    'LR-36',
  ],
  [
    'opex.hauswart.abzug',
    'Abzug vom Hauswart für Instandhaltung und Verwaltung',
    3_500,
    'bp',
    'ABGELEITET',
    `${Q} §2.1: Hauswart mit Abzug 20 bis 50 % ([[Betriebskosten]] Nr. 14), Mitte der belegten Spanne`,
  ],
  [
    'opex.fehler.korrektur',
    'Aufwand für die Korrektur einer beanstandeten Abrechnung (Cent)',
    5_000,
    'cent',
    'GESCHÄTZT',
    `${Q} §2.8; Zahlenwert Annahme Z10`,
    'LR-36',
  ],
  [
    'opex.vorauszahlung.toleranz',
    'Spielraum der angemessenen Vorauszahlung über den Kosten der Abrechnung',
    1_000,
    'bp',
    'DESIGN',
    `${Q} §2.9: § 560 Abs. 4 BGB, angemessene Höhe`,
  ],
  [
    'opex.fehler.formell',
    'Wahrscheinlichkeit einer fehlenden Mindestangabe beim Selbsterstellen',
    200,
    'bp',
    'GESCHÄTZT',
    `${Q} §2.8; Zahlenwert Annahme Z10`,
    'LR-36',
  ],
  [
    'opex.fehler.entdeckung',
    'Wahrscheinlichkeit je Monat, dass der Mieter einen Fehler bemerkt',
    1_500,
    'bp',
    'GESCHÄTZT',
    `${Q} §2.8: Entdeckung innerhalb der Einwendungsfrist; Zahlenwert Annahme Z10`,
    'LR-36',
  ],
  [
    'opex.grundsteuer.jeM2Jahr',
    'Grundsteuer B einer Wohnung je m² Wohnfläche und Jahr (Cent)',
    450,
    'cent',
    'GESCHÄTZT',
    `${Q} §2.9: Land-Modell × Hebesatz; Zahlenwert Annahme Z10`,
    'LR-32',
    'Die Ländermodelle der Grundsteuer sind nicht belegt; ein Mittelwert für alle Länder.',
  ],
  [
    'opex.heizkosten.anteil',
    'Anteil der Heizung und des Warmwassers an den umlagefähigen Kosten des Hausgelds',
    4_000,
    'bp',
    'GESCHÄTZT',
    `${Q} §2.4 und [[Heizspiegel]] (P, nur Veränderungsraten); Zahlenwert Annahme Z10`,
    'LR-45',
  ],
  [
    'opex.co2.preis.2026',
    'CO₂-Preis 2026 in Cent je Tonne',
    6_000,
    'cent',
    'GESCHÄTZT',
    `${Q} §2.5: Korridor 55 bis 65 EUR/t (BEHG), Mitte`,
    'LR-45',
    'Widerspruch: tatsächlicher Preis 2026 offen (L-27).',
  ],
  [
    'opex.co2.preis.2027',
    'CO₂-Preis 2027 in Cent je Tonne',
    6_000,
    'cent',
    'GESCHÄTZT',
    `${Q} §2.5: 2027 unverändert (Bundesrat offen)`,
    'LR-45',
    'Konflikt: Der Plan nimmt 2027 unverändert an, ein höherer Preis ist nicht ausgeschlossen.',
  ],
  [
    'opex.co2.faktor.gas',
    'Emissionsfaktor Erdgas in Gramm CO₂ je kWh',
    201,
    'anteil',
    'BELEGT',
    `${Q} §2.5: [[CO2-Kostenaufteilung]] (P), 0,201 kg/kWh`,
  ],
  [
    'opex.co2.faktor.oel',
    'Emissionsfaktor Heizöl in Gramm CO₂ je Liter',
    2_680,
    'anteil',
    'BELEGT',
    `${Q} §2.5: [[CO2-Kostenaufteilung]] (P), 2,68 kg/l`,
  ],
  [
    'opex.co2.archetyp.1',
    'Spezifische CO₂-Emission bis zur Baualtersgrenze 1 (kg je m² und Jahr, zehnfach)',
    550,
    'anteil',
    'GESCHÄTZT',
    `${Q} §2.5: Archetyp Öl 1955 unsaniert, ungefähr 55 kg (Rechenannahme, kein Marktwert)`,
    'LR-45',
  ],
  [
    'opex.co2.archetyp.2',
    'Spezifische CO₂-Emission bis zur Baualtersgrenze 2 (kg je m² und Jahr, zehnfach)',
    350,
    'anteil',
    'GESCHÄTZT',
    `${Q} §2.5: Archetyp Gas 1985 mit neuen Fenstern, ungefähr 35 kg (Rechenannahme, kein Marktwert)`,
    'LR-45',
  ],
  [
    'opex.co2.archetyp.3',
    'Spezifische CO₂-Emission bis zur Baualtersgrenze 3 (kg je m² und Jahr, zehnfach)',
    200,
    'anteil',
    'GESCHÄTZT',
    `${Q} §2.5: Archetyp Gasbrennwert 2010 gedämmt, ungefähr 20 kg (Rechenannahme, kein Marktwert)`,
    'LR-45',
  ],
  [
    'opex.co2.archetyp.4',
    'Spezifische CO₂-Emission eines Neubaus (kg je m² und Jahr, zehnfach)',
    110,
    'anteil',
    'GESCHÄTZT',
    `${Q} §2.5: Archetyp Neubau KfW 40 Gas-Hybrid, ungefähr 11 kg (Rechenannahme, kein Marktwert)`,
    'LR-45',
  ],
  [
    'opex.co2.archetyp.grenze.1',
    'Baujahr, bis zu dem (ausschließlich) der älteste Archetyp gilt',
    1_978,
    'jahr',
    'GESCHÄTZT',
    `${Q} §2.5; Wärmeschutzverordnung 1977 als Näherung`,
    'LR-45',
  ],
  [
    'opex.co2.archetyp.grenze.2',
    'Baujahr, bis zu dem (ausschließlich) der zweite Archetyp gilt',
    1_995,
    'jahr',
    'GESCHÄTZT',
    `${Q} §2.5; Wärmeschutzverordnung 1995 als Näherung`,
    'LR-45',
  ],
  [
    'opex.co2.archetyp.grenze.3',
    'Baujahr, bis zu dem (ausschließlich) der dritte Archetyp gilt',
    2_016,
    'jahr',
    'GESCHÄTZT',
    `${Q} §2.5; Energieeinsparverordnung 2016 als Näherung`,
    'LR-45',
  ],
  [
    'opex.co2.denkmal',
    'Vermieteranteil bei Denkmal oder Erhaltungssatzung (Anteil der Stufe)',
    5_000,
    'bp',
    'BELEGT',
    `${Q} §2.5: § 9 Abs. 1 CO2KostAufG, halbiert`,
  ],
] as const satisfies readonly Zeile[];

export type BetriebskostenParameterId = (typeof ZEILEN)[number][0] | OpexStufeId;

/** Die zehn Stufen des CO₂-Modells: Untergrenze in kg je m² und Jahr, Anteil des Mieters in bp. */
const STUFEN: ReadonlyArray<readonly [number, number]> = [
  [0, 10_000],
  [12, 9_000],
  [17, 8_000],
  [22, 7_000],
  [27, 6_000],
  [32, 5_000],
  [37, 4_000],
  [42, 3_000],
  [47, 2_000],
  [52, 500],
];
type OpexStufeId =
  | 'opex.co2.stufen.1'
  | 'opex.co2.stufen.2'
  | 'opex.co2.stufen.3'
  | 'opex.co2.stufen.4'
  | 'opex.co2.stufen.5'
  | 'opex.co2.stufen.6'
  | 'opex.co2.stufen.7'
  | 'opex.co2.stufen.8'
  | 'opex.co2.stufen.9'
  | 'opex.co2.stufen.10';

const STUFEN_PARAMETER = Object.fromEntries(
  STUFEN.map(([ab, mieterBp], i) => [
    `opex.co2.stufen.${i + 1}`,
    {
      id: `opex.co2.stufen.${i + 1}`,
      titel: `CO₂-Stufe ${i + 1}: Mieteranteil ab ${ab} kg je m² und Jahr`,
      wert: mieterBp,
      einheit: 'bp',
      status: 'BELEGT',
      quelle: `${Q} §2.5: [[CO2-Kostenaufteilung]] (P, Stand 2026-09-30)`,
      stand: STAND,
      hinweis: `Untergrenze der Stufe: ${ab} kg je m² und Jahr; Vermieteranteil = 100 % minus Mieteranteil.`,
    } satisfies Parameter,
  ]),
) as Record<OpexStufeId, Parameter>;

export const BETRIEBSKOSTEN_PARAMETER = {
  ...(Object.fromEntries(
    (ZEILEN as readonly Zeile[]).map(([id, titel, wert, einheit, status, quelle, luecke, hinweis]) => [
      id,
      {
        id,
        titel,
        wert,
        einheit,
        status,
        quelle,
        stand: STAND,
        ...(hinweis ? { hinweis } : {}),
        ...(luecke ? { luecke } : {}),
      } satisfies Parameter,
    ]),
  ) as Record<(typeof ZEILEN)[number][0], Parameter>),
  ...STUFEN_PARAMETER,
} as Record<BetriebskostenParameterId, Parameter>;

/** Untergrenzen der Stufen in kg je m² und Jahr (Stufe 1 = Index 0); die Anteile stehen im Parameter `opex.co2.stufen.<n>`. */
export const CO2_STUFEN_UNTERGRENZE: readonly number[] = STUFEN.map(([ab]) => ab);
