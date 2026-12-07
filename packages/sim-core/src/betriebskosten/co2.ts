/**
 * CO₂-Kostenaufteilung (02 §2.9, 12 §2.5, CO2KostAufG): zehn Stufen nach den spezifischen Emissionen der Wohnung.
 * Ganzzahlig gerechnet: Emission in Gramm, Verhältnis je m² in Zehntel kg, Kosten in Cent. Gerundet wird nur bei den
 * Cent-Beträgen (ADR 0003). Preis, Faktoren und Schwellen kommen aus Parametern.
 */
import { abgeleitet, eingabe, type Kennzahl, type Posten } from '../kalkulation/kennzahl.ts';
import { anteil, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex } from '../kern/kalender.ts';
import type { ParameterId } from '../parameter/parameter.ts';
import { pw } from '../parameter/parameter.ts';
import { stichtagMonat } from './katalog.ts';
import { CO2_STUFEN_UNTERGRENZE } from './parameter.ts';

const EINS = 10_000;
const MONATE = 12;

export type Co2Sonderfall = 'KEINER' | 'DENKMAL' | 'ETAGENHEIZUNG';
export type Brennstoff = 'GAS' | 'OEL';

/** Gramm CO₂ aus Brennstoffmenge: Erdgas in kWh (0,201 kg/kWh), Heizöl in Litern (2,68 kg/l). */
export function emissionGramm(brennstoff: Brennstoff, menge: number): number {
  const faktor = brennstoff === 'GAS' ? pw('opex.co2.faktor.gas') : pw('opex.co2.faktor.oel');
  // Gas: 201 g je kWh; Öl: 2.680 g je Liter.
  return menge * faktor;
}

/** Spezifische Emission in Zehntel kg je m² und Jahr, gerundet auf eine Nachkommastelle. */
export function kgJeM2x10(gramm: number, flaecheM2x100: number, zeitraumMonate = MONATE): number {
  if (flaecheM2x100 <= 0 || zeitraumMonate <= 0)
    throw new RangeError('Fläche und Zeitraum müssen positiv sein');
  // kg/m² = g / (10 · f100); zehnfach: g / f100. Kürzere Zeiträume auf das Jahr hochgerechnet (Schwellen anteilig).
  return roundHalfAwayFromZero((gramm * MONATE) / (flaecheM2x100 * zeitraumMonate));
}

/** Stufe 1 bis 10 zu einer spezifischen Emission in Zehntel kg. */
export function co2Stufe(kgx10: number): number {
  let stufe = 1;
  for (let i = 0; i < CO2_STUFEN_UNTERGRENZE.length; i++) {
    if (kgx10 >= (CO2_STUFEN_UNTERGRENZE[i] as number) * 10) stufe = i + 1;
  }
  return stufe;
}

/** Anteil des Mieters in bp je Stufe (Parameter `opex.co2.stufen.<n>`). */
export function mieterAnteilBp(stufe: number): number {
  return pw(`opex.co2.stufen.${stufe}` as ParameterId);
}

/** Jahre mit eigenem CO₂-Preis-Parameter (`opex.co2.preis.<jahr>`), aufsteigend. */
const CO2_PREIS_JAHRE = [2023, 2024, 2025, 2026, 2027] as const;

/**
 * CO₂-Preis in Cent je Tonne im Jahr: 2023 bis 2025 belegt (BEHG), 2026 Mitte des Korridors, ab 2027 fortgeschrieben
 * (GESCHÄTZT, LR-45). Vor 2023 gilt der Preis 2023 (die Aufteilung gilt ohnehin erst ab 2023).
 */
export function co2PreisCentJeT(jahr: number): { centJeT: number; parameter: ParameterId } {
  let gilt: number = CO2_PREIS_JAHRE[0];
  for (const j of CO2_PREIS_JAHRE) if (jahr >= j) gilt = j;
  const parameter = `opex.co2.preis.${gilt}` as ParameterId;
  return { centJeT: pw(parameter), parameter };
}

/** Ältester bis neuester Archetyp nach Baujahr: spezifische Emission in Zehntel kg (Rechenannahme, GESCHÄTZT). */
export function archetypKgx10(baujahr: number): { kgx10: number; parameter: ParameterId } {
  const parameter: ParameterId =
    baujahr < pw('opex.co2.archetyp.grenze.1')
      ? 'opex.co2.archetyp.1'
      : baujahr < pw('opex.co2.archetyp.grenze.2')
        ? 'opex.co2.archetyp.2'
        : baujahr < pw('opex.co2.archetyp.grenze.3')
          ? 'opex.co2.archetyp.3'
          : 'opex.co2.archetyp.4';
  return { kgx10: pw(parameter), parameter };
}

export interface Co2Eingabe {
  /** Gesamtemission des Zeitraums in Gramm. */
  gramm: number;
  flaecheM2x100: number;
  zeitraumMonate: number;
  /** Preis in Cent je Tonne. */
  preisCentJeT: number;
  sonderfall?: Co2Sonderfall;
  /** Letzter Monat der Periode: ab dem Stichtag teilen sich Mieter und Vermieter bei neueren Anlagen hälftig (§ 5a). */
  periodeEnde?: MonthIndex;
  /** Anlage nach § 43 Abs. 1 GModG eingebaut (nur mit Stichtag relevant). */
  gmodgAnlage?: boolean;
}

export interface Co2Ergebnis {
  kgJeM2x10: number;
  stufe: number;
  mieterBp: number;
  vermieterBp: number;
  /** CO₂-Kosten des Zeitraums, auf Cent gerundet. */
  kostenCent: Cents;
  vermieterCent: Cents;
  mieterCent: Cents;
  /** Etagenheizung: der Mieter bekommt den Vermieteranteil nur auf Antrag in Textform binnen 12 Monaten erstattet. */
  erstattungAufAntrag: boolean;
  /** Regel, die den Anteil bestimmt: Stufe, Denkmal oder § 5a. */
  regel: 'STUFE' | 'DENKMAL' | 'PARAGRAF_5A';
}

/** Verteilung der CO₂-Kosten nach dem Stufenmodell mit den Sonderfällen Denkmal, Etagenheizung und § 5a. */
export function co2Aufteilung(e: Co2Eingabe): Co2Ergebnis {
  const kgx10 = kgJeM2x10(e.gramm, e.flaecheM2x100, e.zeitraumMonate);
  const stufe = co2Stufe(kgx10);
  let vermieterBp = EINS - mieterAnteilBp(stufe);
  let regel: Co2Ergebnis['regel'] = 'STUFE';
  if (
    e.gmodgAnlage &&
    e.periodeEnde !== undefined &&
    e.periodeEnde >= stichtagMonat('opex.stichtag.co2Paragraf5a')
  ) {
    vermieterBp = pw('opex.co2.paragraf5a.vermieter');
    regel = 'PARAGRAF_5A';
  } else if (e.sonderfall === 'DENKMAL') {
    vermieterBp = roundHalfAwayFromZero((vermieterBp * pw('opex.co2.denkmal')) / EINS);
    regel = 'DENKMAL';
  }
  const kostenCent = cents(roundHalfAwayFromZero((e.gramm * e.preisCentJeT) / 1_000_000));
  const vermieterCent = anteil(kostenCent, bp(vermieterBp));
  return {
    kgJeM2x10: kgx10,
    stufe,
    mieterBp: EINS - vermieterBp,
    vermieterBp,
    kostenCent,
    vermieterCent,
    mieterCent: cents(kostenCent - vermieterCent),
    erstattungAufAntrag: e.sonderfall === 'ETAGENHEIZUNG',
    regel,
  };
}

/** Jahr des letzten Monats (für den Preis). */
export function co2Jahr(periodeEnde: MonthIndex): number {
  return jahrVon(periodeEnde);
}

/** Rechenweg des Vermieteranteils: Kosten × Anteil der Stufe (Erklär-Karte, `explain()`). */
export function co2Erklaerung(e: Co2Ergebnis, stufeParameter: ParameterId): Kennzahl {
  const herleitung: Posten[] = [
    eingabe('co2KostenCent', e.kostenCent, 'EUR', '+'),
    {
      schluessel: 'konst.vermieterAnteilBp',
      op: '×',
      wert: e.vermieterBp,
      einheit: 'BP',
      parameter: stufeParameter,
    },
  ];
  return abgeleitet({
    schluessel: 'opex.co2.vermieteranteil',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung,
    vereinfachungen: e.erstattungAufAntrag ? ['opex.co2.etagenheizung'] : [],
  });
}
