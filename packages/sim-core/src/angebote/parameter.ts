/**
 * Parameter des Angebotsgenerators ETW (02 §2.3, Tabelle „Parameter“; ADR 0009). Spannen aus 02 §2.3 (Aufschlag BOOM
 * +5…+15 %, TAL −5…+3 %; Schönung Fläche +0…+8 %, Miete +0…+25 %, 20–60 % der Exposés; Wegkauf 5–20 %/Monat;
 * Off-Market 3–8 %; Preissenkung −2…−6 % je Stufe, nach Stufe 3 Rücknahme), Zahlenwerte innerhalb der Spannen
 * GESCHÄTZT (LR-12 bis LR-16), Spielmechanik DESIGN. Renditemix ABGELEITET aus 13 §3.3 (Einzelbeleg, Niedrigzins).
 * Raten und Faktoren in Basispunkten (10.000 = 1,0), sofern der Titel nichts anderes sagt.
 */

import { BAUJAHRKLASSEN, type Baujahrklasse } from '../bewertung/parameter.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import type { MarktPhase } from '../region/typen.ts';
import type { Lageklasse } from '../welt/typen.ts';
import {
  type AngebotsKanal,
  MANGEL_CODES,
  type MangelCode,
  type VerkaeuferMotiv,
  type Zustand,
} from './typen.ts';

const QUELLE = '02 §2.3 (Spannen), 13 §3; Zahlenwert Annahme Z6';
const QUELLE_RENDITE = '13 §3.3 (Renditeverteilung ≈ 3 % schnell, ≈ 6 % typisch, ≈ 10 % selten), 02 §2.3';
const STAND = '2026-12-04';

const LAGEKLASSEN: readonly Lageklasse[] = ['A', 'B', 'C', 'D'];
const PHASEN: readonly MarktPhase[] = ['ERHOLUNG', 'BOOM', 'UEBERHITZUNG', 'KORREKTUR', 'TAL'];
const MOTIVE: readonly VerkaeuferMotiv[] = ['EILIG', 'NORMAL', 'FISHING', 'ERBE'];
const KANAELE: readonly AngebotsKanal[] = ['PORTAL', 'MAKLER', 'OFFMARKET'];
const ZUSTAENDE: readonly Zustand[] = ['GUT', 'MITTEL', 'SCHLECHT'];

/**
 * Bauteile, die der Mangel `GEWERK` treffen kann (ZR): nur, was dir gehört. In der Wohnung sind das Heizung und Elektrik, im
 * Mehrfamilienhaus auch Dach und Fenster.
 */
export const GEWERK_BAUTEILE = {
  ETW: ['HEIZUNG', 'ELEKTRIK'],
  MFH: ['HEIZUNG', 'DACH', 'FENSTER', 'ELEKTRIK'],
} as const satisfies Record<string, readonly BauteilTyp[]>;

export type AngebotParameterId =
  | `offers.lambda.${Lageklasse}`
  | 'offers.lambda.druck.ref'
  | `offers.aufschlag.min.${MarktPhase}`
  | `offers.aufschlag.max.${MarktPhase}`
  | `offers.aufschlag.motiv.${VerkaeuferMotiv}`
  | `offers.motiv.anteil.${VerkaeuferMotiv}`
  | 'offers.offmarket.anteil'
  | 'offers.kanal.makler.anteil'
  | `offers.schoenung.anteil.${AngebotsKanal}`
  | 'offers.schoenung.flaeche.max'
  | 'offers.schoenung.miete.max'
  | `offers.maengel.rate.${MangelCode}`
  | `offers.maengel.kosten.${MangelCode}`
  | 'offers.maengel.kosten.streuung'
  | `offers.maengel.gewerk.anteil.etw.${(typeof GEWERK_BAUTEILE.ETW)[number]}`
  | `offers.maengel.gewerk.anteil.mfh.${(typeof GEWERK_BAUTEILE.MFH)[number]}`
  | `offers.maengel.alter.${Baujahrklasse}`
  | `offers.maengel.zustand.${Zustand}`
  | `offers.wegkauf.basis.${AngebotsKanal}`
  | `offers.wegkauf.phase.${MarktPhase}`
  | 'offers.wegkauf.preiselastizitaet'
  | 'offers.wegkauf.min'
  | 'offers.wegkauf.max'
  | `offers.verfall.tau.${MarktPhase}`
  | 'offers.verfall.senkung.min'
  | 'offers.verfall.senkung.max'
  | 'offers.verfall.stufen'
  | 'offers.preis.rundung.ab'
  | 'offers.preis.rundung.gross'
  | 'offers.preis.rundung.klein'
  | 'offers.max_aktiv'
  | 'offers.start.vorlauf'
  | 'offers.flaeche.mittel'
  | 'offers.flaeche.streuung'
  | 'offers.flaeche.min'
  | 'offers.flaeche.max'
  | 'offers.mikrolage.streuung'
  | 'offers.mikrolage.min'
  | 'offers.mikrolage.max'
  | 'offers.mikrolage.miete'
  | `offers.baujahr.anteil.${Baujahrklasse}`
  | 'offers.baujahr.min'
  | 'offers.baujahr.max'
  | `offers.zustand.gut.${Baujahrklasse}`
  | `offers.zustand.schlecht.${Baujahrklasse}`
  | `offers.zustand.miete.${Zustand}`
  | 'offers.unterschreitung.min'
  | 'offers.hausgeld.jeM2'
  | 'offers.hausgeld.streuung'
  | 'offers.rendite.mix.schnell'
  | 'offers.rendite.mix.typisch'
  | 'offers.rendite.mix.selten'
  | 'offers.rendite.mix.selten.anteil'
  | 'offers.mfh.anteil'
  | 'offers.mfh.einheiten.min'
  | 'offers.mfh.einheiten.max'
  | 'offers.mfh.leerstand.anteil'
  | 'offers.mfh.rueckstand.anteil'
  | 'offers.mfh.rueckstand.monateMax';

type Eintrag = [AngebotParameterId, Parameter];

interface Optionen {
  einheit?: Parameter['einheit'];
  hinweis?: string;
  luecke?: string;
  quelle?: string;
}

function p(
  id: AngebotParameterId,
  titel: string,
  wert: number,
  status: ParameterStatus,
  o: Optionen = {},
): Eintrag {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit: o.einheit ?? 'bp',
      status,
      quelle: o.quelle ?? QUELLE,
      stand: STAND,
      ...(o.hinweis ? { hinweis: o.hinweis } : {}),
      ...(status === 'GESCHÄTZT' ? { luecke: o.luecke ?? 'LR-12' } : {}),
    },
  ];
}

function je<K extends string>(
  schluessel: readonly K[],
  id: (k: K) => AngebotParameterId,
  titel: (k: K) => string,
  werte: Record<K, number>,
  status: ParameterStatus,
  o: Optionen = {},
): Eintrag[] {
  return schluessel.map((k) => p(id(k), titel(k), werte[k], status, o));
}

const LR13 = { luecke: 'LR-13' };
const LR14 = { luecke: 'LR-14' };
const MONATE = { einheit: 'monate' as const, luecke: 'LR-14' };

export const ANGEBOT_PARAMETER = Object.fromEntries([
  // Angebotsrate (LR-13)
  ...je(
    LAGEKLASSEN,
    (k) => `offers.lambda.${k}`,
    (k) => `Neue Angebote je Referenzregion und Monat × 100, Lageklasse ${k}`,
    { A: 600, B: 400, C: 250, D: 150 },
    'GESCHÄTZT',
    {
      ...LR13,
      einheit: 'anteil',
      hinweis:
        'Spielauswahl je Referenzregion, nicht das Marktvolumen. Die Welt kennt noch keine Einwohnerzahl, daher je Region statt je 10.000 Einwohner (02 §2.3).',
    },
  ),
  p('offers.lambda.druck.ref', 'Angebotsdruck, bei dem λ gilt', 3_000, 'DESIGN', {
    hinweis:
      'λ × (1 + Druck) ÷ (1 + Referenz): mehr Angebote in KORREKTUR und TAL, weniger im BOOM (02 §2.2).',
  }),
  // Aufschlag (LR-14)
  ...je(
    PHASEN,
    (ph) => `offers.aufschlag.min.${ph}`,
    (ph) => `Verkäuferaufschlag auf den Fair-Preis, Untergrenze ${ph}`,
    { ERHOLUNG: 0, BOOM: 500, UEBERHITZUNG: 800, KORREKTUR: -300, TAL: -500 },
    'GESCHÄTZT',
    LR14,
  ),
  ...je(
    PHASEN,
    (ph) => `offers.aufschlag.max.${ph}`,
    (ph) => `Verkäuferaufschlag auf den Fair-Preis, Obergrenze ${ph}`,
    { ERHOLUNG: 800, BOOM: 1_500, UEBERHITZUNG: 1_800, KORREKTUR: 500, TAL: 300 },
    'GESCHÄTZT',
    LR14,
  ),
  ...je(
    MOTIVE,
    (m) => `offers.aufschlag.motiv.${m}`,
    (m) => `Zusatzaufschlag je Verkäufermotiv ${m}`,
    { EILIG: -500, NORMAL: 0, FISHING: 1_000, ERBE: -200 },
    'GESCHÄTZT',
    LR14,
  ),
  ...je(
    MOTIVE,
    (m) => `offers.motiv.anteil.${m}`,
    (m) => `Anteil Verkäufermotiv ${m}`,
    { EILIG: 1_500, NORMAL: 6_000, FISHING: 1_500, ERBE: 1_000 },
    'GESCHÄTZT',
    LR14,
  ),
  // Kanal (LR-14)
  p('offers.offmarket.anteil', 'Anteil Off-Market-Angebote', 500, 'GESCHÄTZT', LR14),
  p('offers.kanal.makler.anteil', 'Anteil Makler an den übrigen Angeboten', 5_000, 'GESCHÄTZT', LR14),
  // Schönung (LR-12)
  ...je(
    KANAELE,
    (k) => `offers.schoenung.anteil.${k}`,
    (k) => `Anteil geschönter Exposés, Kanal ${k}`,
    { PORTAL: 5_000, MAKLER: 4_000, OFFMARKET: 2_000 },
    'GESCHÄTZT',
  ),
  p('offers.schoenung.flaeche.max', 'Schönung Wohnfläche, höchstens', 800, 'GESCHÄTZT', {
    hinweis: 'Exposé-Fläche = wahre Fläche + 0 … dieser Anteil (02 §2.3: +0…+8 %).',
  }),
  p('offers.schoenung.miete.max', 'Schönung Ist-Miete (Wunschmiete), höchstens', 2_500, 'GESCHÄTZT', {
    hinweis: 'Exposé-Miete = Ist-Miete + 0 … dieser Anteil (02 §2.3: +0…+25 %).',
  }),
  // Mängel (LR-12)
  ...je(
    MANGEL_CODES,
    (m) => `offers.maengel.rate.${m}`,
    (m) => `Grundrate verdeckter Mangel ${m}`,
    { FEUCHTE: 800, GEWERK: 1_500, SONDERUMLAGE: 1_000, BAULAST: 300, MIETRUECKSTAND: 500 },
    'GESCHÄTZT',
  ),
  ...je(
    MANGEL_CODES,
    (m) => `offers.maengel.kosten.${m}`,
    (m) => `Kosten bzw. Wertminderung je m², Mangel ${m}`,
    { FEUCHTE: 10_000, GEWERK: 15_000, SONDERUMLAGE: 12_000, BAULAST: 5_000, MIETRUECKSTAND: 4_000 },
    'GESCHÄTZT',
    { einheit: 'cent', hinweis: 'Cent je m² Wohnfläche.' },
  ),
  p('offers.maengel.kosten.streuung', 'Streuung der Mängelkosten (±)', 5_000, 'GESCHÄTZT'),
  ...je(
    GEWERK_BAUTEILE.ETW,
    (b) => `offers.maengel.gewerk.anteil.etw.${b}`,
    (b) => `Anteil des Mangels GEWERK in einer Wohnung, Bauteil ${b}`,
    { HEIZUNG: 6_000, ELEKTRIK: 4_000 },
    'GESCHÄTZT',
    { hinweis: 'Dach, Fenster und Fassade einer Wohnung treffen dich über die Sonderumlage.' },
  ),
  ...je(
    GEWERK_BAUTEILE.MFH,
    (b) => `offers.maengel.gewerk.anteil.mfh.${b}`,
    (b) => `Anteil des Mangels GEWERK in einem Mehrfamilienhaus, Bauteil ${b}`,
    { HEIZUNG: 3_500, DACH: 2_500, FENSTER: 2_000, ELEKTRIK: 2_000 },
    'GESCHÄTZT',
  ),
  ...je(
    BAUJAHRKLASSEN,
    (b) => `offers.maengel.alter.${b}`,
    (b) => `Mängelrate, Faktor Baujahresklasse ${b}`,
    { ALTBAU: 14_000, NACHKRIEG: 13_000, MODERN: 9_000, JUNG: 4_000 },
    'GESCHÄTZT',
  ),
  ...je(
    ZUSTAENDE,
    (z) => `offers.maengel.zustand.${z}`,
    (z) => `Mängelrate, Faktor Zustand ${z}`,
    { GUT: 5_000, MITTEL: 10_000, SCHLECHT: 18_000 },
    'GESCHÄTZT',
  ),
  // Konkurrenz und Verfall (LR-14)
  ...je(
    KANAELE,
    (k) => `offers.wegkauf.basis.${k}`,
    (k) => `Wegkauf je Monat, Grundrate Kanal ${k}`,
    { PORTAL: 1_200, MAKLER: 900, OFFMARKET: 600 },
    'GESCHÄTZT',
    LR14,
  ),
  ...je(
    PHASEN,
    (ph) => `offers.wegkauf.phase.${ph}`,
    (ph) => `Wegkauf, Faktor Phase ${ph}`,
    { ERHOLUNG: 10_000, BOOM: 13_000, UEBERHITZUNG: 14_000, KORREKTUR: 8_000, TAL: 7_000 },
    'GESCHÄTZT',
    LR14,
  ),
  p(
    'offers.wegkauf.preiselastizitaet',
    'Wegkauf: Rückgang je Überpreis über dem Fair-Preis',
    30_000,
    'GESCHÄTZT',
    {
      ...LR14,
      hinweis: 'Faktor 1 − e × (Preis ÷ Fair-Preis − 1); 30.000 = 3: 10 % Überpreis senkt die Rate um 30 %.',
    },
  ),
  p('offers.wegkauf.min', 'Wegkauf je Monat, mindestens', 500, 'GESCHÄTZT', LR14),
  p('offers.wegkauf.max', 'Wegkauf je Monat, höchstens', 2_000, 'GESCHÄTZT', LR14),
  ...je(
    PHASEN,
    (ph) => `offers.verfall.tau.${ph}`,
    (ph) => `Monate bis zur nächsten Preissenkung, Phase ${ph}`,
    { ERHOLUNG: 3, BOOM: 4, UEBERHITZUNG: 4, KORREKTUR: 3, TAL: 3 },
    'GESCHÄTZT',
    MONATE,
  ),
  p('offers.verfall.senkung.min', 'Preissenkung je Stufe, mindestens', 200, 'GESCHÄTZT', LR14),
  p('offers.verfall.senkung.max', 'Preissenkung je Stufe, höchstens', 600, 'GESCHÄTZT', LR14),
  p('offers.verfall.stufen', 'Preissenkungen bis zur Rücknahme', 3, 'GESCHÄTZT', {
    ...LR14,
    einheit: 'anteil',
  }),
  // Runde Preise (ZP): Verkäufer nennen glatte Beträge
  p('offers.preis.rundung.ab', 'Ab diesem Preis runden Verkäufer gröber', 10_000_000, 'DESIGN', {
    einheit: 'cent',
    hinweis: 'Spielregel: In Anzeigen stehen glatte Beträge, keine Centbeträge.',
  }),
  p('offers.preis.rundung.gross', 'Glatte Beträge bei höheren Preisen, Schritt', 100_000, 'DESIGN', {
    einheit: 'cent',
  }),
  p('offers.preis.rundung.klein', 'Glatte Beträge bei kleineren Preisen, Schritt', 50_000, 'DESIGN', {
    einheit: 'cent',
  }),
  // Mehrfamilienhäuser (Z14, LR-83): Anteil im Strom, Einheitenzahl, Leerstand und Rückstand je Einheit
  p('offers.mfh.anteil', 'Anteil Mehrfamilienhäuser an den neuen Angeboten', 800, 'GESCHÄTZT', {
    luecke: 'LR-83',
    hinweis:
      'Kein Marktanteil im Vault; Spielauswahl, damit MFH im Markt sichtbar, aber nicht der Normalfall sind.',
  }),
  p('offers.mfh.einheiten.min', 'Einheiten eines Mehrfamilienhauses, mindestens', 3, 'DESIGN', {
    einheit: 'anteil',
    hinweis:
      'Fallstudien im Vault nennen 3 bis 7 Einheiten ([[Eigentumswohnung-oder-Mehrfamilienhaus]]); die Spanne ist eine Spielannahme.',
  }),
  p('offers.mfh.einheiten.max', 'Einheiten eines Mehrfamilienhauses, höchstens', 8, 'DESIGN', {
    einheit: 'anteil',
  }),
  p('offers.mfh.leerstand.anteil', 'Anteil leerer Einheiten im Mehrfamilienhaus', 1_000, 'GESCHÄTZT', {
    luecke: 'LR-83',
    hinweis: 'Annahme; Fallstudien nennen Gewerbe-Leerstand als Risiko (14 §2.2), keine Quote.',
  }),
  p('offers.mfh.rueckstand.anteil', 'Anteil vermieteter Einheiten mit Mietrückstand', 800, 'GESCHÄTZT', {
    luecke: 'LR-83',
  }),
  p(
    'offers.mfh.rueckstand.monateMax',
    'Mietrückstand einer Einheit, Monatsmieten höchstens',
    3,
    'GESCHÄTZT',
    {
      einheit: 'anteil',
      luecke: 'LR-83',
    },
  ),
  // Spielmechanik (DESIGN)
  p('offers.max_aktiv', 'Aktive Angebote je Region, höchstens', 40, 'DESIGN', { einheit: 'anteil' }),
  p('offers.start.vorlauf', 'Vorlauf des Anfangsbestands', 6, 'DESIGN', {
    einheit: 'monate',
    hinweis: 'Beim Spielstart läuft der Generator so viele Monate vorab, damit der Markt nicht leer ist.',
  }),
  // Objektmerkmale (LR-12; Archetypen 09 §7 noch ohne Verteilung)
  p('offers.flaeche.mittel', 'Wohnfläche, Mittel (m² × 100)', 7_000, 'GESCHÄTZT', { einheit: 'anteil' }),
  p('offers.flaeche.streuung', 'Wohnfläche, Streuung (m² × 100)', 2_000, 'GESCHÄTZT', { einheit: 'anteil' }),
  p('offers.flaeche.min', 'Wohnfläche, mindestens (m² × 100)', 2_500, 'DESIGN', { einheit: 'anteil' }),
  p('offers.flaeche.max', 'Wohnfläche, höchstens (m² × 100)', 16_000, 'DESIGN', { einheit: 'anteil' }),
  p('offers.mikrolage.streuung', 'Mikrolage, Streuung um den Regionsdurchschnitt', 1_200, 'GESCHÄTZT'),
  p('offers.mikrolage.min', 'Mikrolage, mindestens', 7_000, 'GESCHÄTZT'),
  p('offers.mikrolage.max', 'Mikrolage, höchstens', 13_000, 'GESCHÄTZT'),
  p(
    'offers.mikrolage.miete',
    'Wirkung der Mikrolage auf die Miete, Anteil der Wirkung auf den Preis',
    5_000,
    'GESCHÄTZT',
    {
      hinweis:
        'Gute Lagen verteuern den Preis stärker als die Miete: dort niedrigere, in schwachen Lagen höhere Renditen.',
    },
  ),
  ...je(
    BAUJAHRKLASSEN,
    (b) => `offers.baujahr.anteil.${b}`,
    (b) => `Anteil Baujahresklasse ${b}`,
    { ALTBAU: 2_500, NACHKRIEG: 3_500, MODERN: 2_500, JUNG: 1_500 },
    'GESCHÄTZT',
    { hinweis: 'Eine Verteilung für alle Regionen; regionale Archetypen (09 §7) folgen.' },
  ),
  p('offers.baujahr.min', 'Ältestes Baujahr', 1_890, 'DESIGN', {
    einheit: 'jahr',
    hinweis: 'Kalenderjahr.',
  }),
  p('offers.baujahr.max', 'Jüngstes Baujahr (Bestand, Neubau erst P7)', 2_026, 'DESIGN', {
    einheit: 'jahr',
    hinweis: 'Kalenderjahr.',
  }),
  ...je(
    BAUJAHRKLASSEN,
    (b) => `offers.zustand.gut.${b}`,
    (b) => `Anteil Zustand GUT, Baujahresklasse ${b}`,
    { ALTBAU: 2_500, NACHKRIEG: 2_000, MODERN: 3_500, JUNG: 7_000 },
    'GESCHÄTZT',
  ),
  ...je(
    BAUJAHRKLASSEN,
    (b) => `offers.zustand.schlecht.${b}`,
    (b) => `Anteil Zustand SCHLECHT, Baujahresklasse ${b}`,
    { ALTBAU: 3_000, NACHKRIEG: 3_500, MODERN: 2_000, JUNG: 500 },
    'GESCHÄTZT',
  ),
  ...je(
    ZUSTAENDE,
    (z) => `offers.zustand.miete.${z}`,
    (z) => `Marktmiete, Faktor Zustand ${z}`,
    { GUT: 10_500, MITTEL: 10_000, SCHLECHT: 9_000 },
    'GESCHÄTZT',
  ),
  p('offers.unterschreitung.min', 'Ist-Miete ÷ Marktmiete, mindestens', 8_000, 'GESCHÄTZT', {
    hinweis: 'Ist-Miete = Marktmiete × gleichverteilt zwischen diesem Wert und 1 (Vertragsalter, Kappung).',
  }),
  p('offers.hausgeld.jeM2', 'Hausgeld je m² und Monat', 400, 'GESCHÄTZT', { einheit: 'cent' }),
  p('offers.hausgeld.streuung', 'Hausgeld, Streuung (±)', 2_500, 'GESCHÄTZT'),
  // Renditemix (ABGELEITET 13 §3.3; Prüfband der Tests)
  p('offers.rendite.mix.schnell', 'Bruttorendite, schnell zu finden', 300, 'ABGELEITET', {
    quelle: QUELLE_RENDITE,
  }),
  p('offers.rendite.mix.typisch', 'Bruttorendite, typisch', 600, 'ABGELEITET', { quelle: QUELLE_RENDITE }),
  p('offers.rendite.mix.selten', 'Bruttorendite, selten', 1_000, 'ABGELEITET', { quelle: QUELLE_RENDITE }),
  p(
    'offers.rendite.mix.selten.anteil',
    'Anteil der Angebote ab der seltenen Rendite, höchstens',
    1_000,
    'GESCHÄTZT',
    {
      luecke: 'LR-16',
      hinweis: 'Niedrigzins-Beleg; nach der Zinswende verschoben (LR-16).',
    },
  ),
]) as Record<AngebotParameterId, Parameter>;

/** Werte für Generator und Engine, aus der Registry gelesen. */
export interface AngebotParameter {
  /** Angebote je Monat (nicht × 100). */
  lambda: Record<Lageklasse, number>;
  druckRefBp: number;
  aufschlagMinBp: Record<MarktPhase, number>;
  aufschlagMaxBp: Record<MarktPhase, number>;
  aufschlagMotivBp: Record<VerkaeuferMotiv, number>;
  motivAnteilBp: Record<VerkaeuferMotiv, number>;
  offmarketBp: number;
  maklerBp: number;
  schoenungAnteilBp: Record<AngebotsKanal, number>;
  schoenungFlaecheMaxBp: number;
  schoenungMieteMaxBp: number;
  maengelRateBp: Record<MangelCode, number>;
  maengelKostenCentJeM2: Record<MangelCode, number>;
  maengelKostenStreuungBp: number;
  maengelAlterBp: Record<Baujahrklasse, number>;
  maengelZustandBp: Record<Zustand, number>;
  wegkaufBasisBp: Record<AngebotsKanal, number>;
  wegkaufPhaseBp: Record<MarktPhase, number>;
  wegkaufElastizitaetBp: number;
  wegkaufMinBp: number;
  wegkaufMaxBp: number;
  verfallTau: Record<MarktPhase, number>;
  senkungMinBp: number;
  senkungMaxBp: number;
  verfallStufen: number;
  preisRundungAbCent: number;
  preisRundungGrossCent: number;
  preisRundungKleinCent: number;
  maxAktiv: number;
  vorlaufMonate: number;
  flaecheMittel: number;
  flaecheStreuung: number;
  flaecheMin: number;
  flaecheMax: number;
  mikroStreuungBp: number;
  mikroMinBp: number;
  mikroMaxBp: number;
  mikroMieteBp: number;
  baujahrAnteilBp: Record<Baujahrklasse, number>;
  baujahrMin: number;
  baujahrMax: number;
  zustandGutBp: Record<Baujahrklasse, number>;
  zustandSchlechtBp: Record<Baujahrklasse, number>;
  zustandMieteBp: Record<Zustand, number>;
  unterschreitungMinBp: number;
  hausgeldCentJeM2: number;
  hausgeldStreuungBp: number;
  renditeSchnellBp: number;
  renditeTypischBp: number;
  renditeSeltenBp: number;
  renditeSeltenAnteilBp: number;
  mfhAnteilBp: number;
  gewerkEtwBp: Record<(typeof GEWERK_BAUTEILE.ETW)[number], number>;
  gewerkMfhBp: Record<(typeof GEWERK_BAUTEILE.MFH)[number], number>;
  mfhEinheitenMin: number;
  mfhEinheitenMax: number;
  mfhLeerstandBp: number;
  mfhRueckstandBp: number;
  mfhRueckstandMonateMax: number;
}

function wert(id: AngebotParameterId): number {
  return ANGEBOT_PARAMETER[id].wert;
}

function tabelle<K extends string>(schluessel: readonly K[], id: (k: K) => AngebotParameterId, teiler = 1) {
  return Object.fromEntries(schluessel.map((k) => [k, wert(id(k)) / teiler])) as Record<K, number>;
}

const HUNDERT = 100;

export function angebotParameter(): AngebotParameter {
  return {
    lambda: tabelle(LAGEKLASSEN, (k) => `offers.lambda.${k}`, HUNDERT),
    druckRefBp: wert('offers.lambda.druck.ref'),
    aufschlagMinBp: tabelle(PHASEN, (ph) => `offers.aufschlag.min.${ph}`),
    aufschlagMaxBp: tabelle(PHASEN, (ph) => `offers.aufschlag.max.${ph}`),
    aufschlagMotivBp: tabelle(MOTIVE, (m) => `offers.aufschlag.motiv.${m}`),
    motivAnteilBp: tabelle(MOTIVE, (m) => `offers.motiv.anteil.${m}`),
    offmarketBp: wert('offers.offmarket.anteil'),
    maklerBp: wert('offers.kanal.makler.anteil'),
    schoenungAnteilBp: tabelle(KANAELE, (k) => `offers.schoenung.anteil.${k}`),
    schoenungFlaecheMaxBp: wert('offers.schoenung.flaeche.max'),
    schoenungMieteMaxBp: wert('offers.schoenung.miete.max'),
    maengelRateBp: tabelle(MANGEL_CODES, (m) => `offers.maengel.rate.${m}`),
    maengelKostenCentJeM2: tabelle(MANGEL_CODES, (m) => `offers.maengel.kosten.${m}`),
    maengelKostenStreuungBp: wert('offers.maengel.kosten.streuung'),
    gewerkEtwBp: tabelle(GEWERK_BAUTEILE.ETW, (b) => `offers.maengel.gewerk.anteil.etw.${b}`),
    gewerkMfhBp: tabelle(GEWERK_BAUTEILE.MFH, (b) => `offers.maengel.gewerk.anteil.mfh.${b}`),
    maengelAlterBp: tabelle(BAUJAHRKLASSEN, (b) => `offers.maengel.alter.${b}`),
    maengelZustandBp: tabelle(ZUSTAENDE, (z) => `offers.maengel.zustand.${z}`),
    wegkaufBasisBp: tabelle(KANAELE, (k) => `offers.wegkauf.basis.${k}`),
    wegkaufPhaseBp: tabelle(PHASEN, (ph) => `offers.wegkauf.phase.${ph}`),
    wegkaufElastizitaetBp: wert('offers.wegkauf.preiselastizitaet'),
    wegkaufMinBp: wert('offers.wegkauf.min'),
    wegkaufMaxBp: wert('offers.wegkauf.max'),
    verfallTau: tabelle(PHASEN, (ph) => `offers.verfall.tau.${ph}`),
    senkungMinBp: wert('offers.verfall.senkung.min'),
    senkungMaxBp: wert('offers.verfall.senkung.max'),
    verfallStufen: wert('offers.verfall.stufen'),
    preisRundungAbCent: wert('offers.preis.rundung.ab'),
    preisRundungGrossCent: wert('offers.preis.rundung.gross'),
    preisRundungKleinCent: wert('offers.preis.rundung.klein'),
    maxAktiv: wert('offers.max_aktiv'),
    vorlaufMonate: wert('offers.start.vorlauf'),
    flaecheMittel: wert('offers.flaeche.mittel'),
    flaecheStreuung: wert('offers.flaeche.streuung'),
    flaecheMin: wert('offers.flaeche.min'),
    flaecheMax: wert('offers.flaeche.max'),
    mikroStreuungBp: wert('offers.mikrolage.streuung'),
    mikroMinBp: wert('offers.mikrolage.min'),
    mikroMaxBp: wert('offers.mikrolage.max'),
    mikroMieteBp: wert('offers.mikrolage.miete'),
    baujahrAnteilBp: tabelle(BAUJAHRKLASSEN, (b) => `offers.baujahr.anteil.${b}`),
    baujahrMin: wert('offers.baujahr.min'),
    baujahrMax: wert('offers.baujahr.max'),
    zustandGutBp: tabelle(BAUJAHRKLASSEN, (b) => `offers.zustand.gut.${b}`),
    zustandSchlechtBp: tabelle(BAUJAHRKLASSEN, (b) => `offers.zustand.schlecht.${b}`),
    zustandMieteBp: tabelle(ZUSTAENDE, (z) => `offers.zustand.miete.${z}`),
    unterschreitungMinBp: wert('offers.unterschreitung.min'),
    hausgeldCentJeM2: wert('offers.hausgeld.jeM2'),
    hausgeldStreuungBp: wert('offers.hausgeld.streuung'),
    renditeSchnellBp: wert('offers.rendite.mix.schnell'),
    renditeTypischBp: wert('offers.rendite.mix.typisch'),
    renditeSeltenBp: wert('offers.rendite.mix.selten'),
    renditeSeltenAnteilBp: wert('offers.rendite.mix.selten.anteil'),
    mfhAnteilBp: wert('offers.mfh.anteil'),
    mfhEinheitenMin: wert('offers.mfh.einheiten.min'),
    mfhEinheitenMax: wert('offers.mfh.einheiten.max'),
    mfhLeerstandBp: wert('offers.mfh.leerstand.anteil'),
    mfhRueckstandBp: wert('offers.mfh.rueckstand.anteil'),
    mfhRueckstandMonateMax: wert('offers.mfh.rueckstand.monateMax'),
  };
}
