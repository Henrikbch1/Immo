/**
 * Art der Miete im neuen Vertrag (Z29 T1): Standard, Staffel (§ 557a BGB) oder Index (§ 557b BGB). Die Art steht schon im Inserat, damit
 * Bewerber wissen, worauf sie sich einlassen; der Vertrag übernimmt sie. Reine Rechnung, vereinfachte Spielregel, keine Rechtsberatung.
 */
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { regelFuerRegion } from '../regeln/select.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { mietgrenze } from './select.ts';
import type { MietartWahl, Mietgrenze, Mietvertrag } from './typen.ts';

const EINS = 10_000;
const MONATE_JAHR = 12;

/** Stufen in Euro: je ein Jahr Abstand, die erste ein Jahr nach Vertragsbeginn (§ 557a Abs. 1 und 2). */
export function staffelStufen(
  beginn: MonthIndex,
  kaltmieteCent: number,
  schrittCent: number,
  jahre: number,
): Array<{ ab: MonthIndex; kaltmieteCent: Cents }> {
  return Array.from({ length: jahre }, (_, i) => ({
    ab: plusMonate(beginn, MONATE_JAHR * (i + 1)),
    kaltmieteCent: cents(kaltmieteCent + schrittCent * (i + 1)),
  }));
}

/** Ist die Wahl gültig? Betrag in Cent über null, ganze Jahre bis zum Höchstwert. */
export function mietartGueltig(w: MietartWahl | undefined): boolean {
  if (w === undefined || w.art === 'INDEX') return true;
  if (w.art !== 'STAFFEL') return false;
  return (
    Number.isSafeInteger(w.schrittCent) &&
    w.schrittCent > 0 &&
    Number.isSafeInteger(w.jahre) &&
    w.jahre >= 1 &&
    w.jahre <= pw('lease.staffel.jahreMax')
  );
}

/** Letzter Monat (exklusiv), in dem die Staffel andere Erhöhungen sperrt: ein Jahr nach der letzten Stufe. */
export function staffelEnde(mv: Pick<Mietvertrag, 'art' | 'staffel'>): MonthIndex | null {
  const letzte = mv.staffel?.at(-1);
  return mv.art === 'STAFFEL' && letzte ? plusMonate(letzte.ab, MONATE_JAHR) : null;
}

/** Läuft die Staffel noch? Ein Vertrag ohne hinterlegte Stufen (Altbestand) gilt als laufend. */
export function staffelLaeuft(mv: Pick<Mietvertrag, 'art' | 'staffel'>, monat: MonthIndex): boolean {
  if (mv.art !== 'STAFFEL') return false;
  const ende = staffelEnde(mv);
  return ende === null || monat < ende;
}

/**
 * Miete einer Stufe, wenn sie fällig wird: Die Mietpreisbremse gilt für jede Stufe, maßgeblich ist der Monat ihrer ersten Fälligkeit. Was
 * schon wirksam vereinbart war, bleibt (§ 557a Abs. 4).
 */
export function stufeWirksam(
  grenze: Pick<Mietgrenze, 'grenzeCent'>,
  bisherCent: Cents,
  stufeCent: Cents,
): Cents {
  if (grenze.grenzeCent === null) return stufeCent;
  return cents(Math.max(bisherCent, Math.min(stufeCent, grenze.grenzeCent)));
}

/** Weniger Bewerber wegen der Art der Miete, in Basispunkten (0 oder negativ). */
export function mietartNachfrageBp(w: MietartWahl | undefined, kaltmieteCent: number): number {
  if (w === undefined || kaltmieteCent <= 0) return 0;
  if (w.art === 'INDEX') return -pw('lease.bewerber.index');
  const jahrBp = (w.schrittCent * EINS) / kaltmieteCent;
  const minus = roundHalfAwayFromZero((jahrBp * pw('lease.bewerber.staffel.jeProzent')) / 100);
  return -Math.min(pw('lease.bewerber.staffel.max'), minus);
}

/** Gilt der Deckel der Indexmiete in der Region? In Gebieten mit gesenkter Kappungsgrenze, ab dem Jahr aus der Registry. */
export function indexDeckelGilt(welt: Welt, regionId: string, monat: MonthIndex): boolean {
  if (jahrVon(monat) < pw('lease.index.deckel.abJahr')) return false;
  const k = regelFuerRegion(welt, regionId, 'kappungsgrenze', monat);
  return k.herkunft === 'REGION' && k.wert <= pw('lease.mieterhoehung.kappungGebiet');
}

/**
 * Anstieg, der bei der Indexmiete zählt: Über der Schwelle je Jahr bleibt ein Teil außen vor. Liegt die letzte Anpassung länger zurück,
 * wächst die Schwelle mit (Vereinfachung: Das Gesetz rechnet Jahr für Jahr).
 */
export function gedeckelterAnstieg(anstieg: number, monate: number): number {
  const schwelle = (pw('lease.index.deckel.schwelle') / EINS) * (Math.max(MONATE_JAHR, monate) / MONATE_JAHR);
  if (anstieg <= schwelle) return anstieg;
  return schwelle + ((anstieg - schwelle) * (EINS - pw('lease.index.deckel.anteil'))) / EINS;
}

/**
 * Zuschlag auf die Kündigungsrate des Mieters, wenn Staffel oder Index die Miete über die Vergleichsmiete gehoben haben (Basispunkte der
 * Rate). Standardverträge bleiben unverändert: Dort begrenzt die Vergleichsmiete jede Erhöhung.
 */
export function fluktuationsZuschlagBp(
  mv: Pick<Mietvertrag, 'art' | 'kaltmieteCent'>,
  vergleichsmieteCent: number,
): number {
  if (mv.art === 'STANDARD' || vergleichsmieteCent <= 0 || mv.kaltmieteCent <= vergleichsmieteCent) return 0;
  const ueberBp = ((mv.kaltmieteCent - vergleichsmieteCent) * EINS) / vergleichsmieteCent;
  return roundHalfAwayFromZero((ueberBp * pw('lease.fluktuation.jeProzentUeber')) / 100);
}

export interface MietverlaufEingabe {
  kaltmieteCent: number;
  vergleichsmieteCent: number;
  /** Grenze der Mietpreisbremse heute oder `null`. */
  grenzeCent: number | null;
  kappungBp: number;
  indexDeckel: boolean;
  /** Teuerung und Anstieg der Marktmieten je Jahr. */
  anstiegBp: number;
  jahre: number;
}

/** Niveau nach `t` Monaten bei gleichem Anstieg je Jahr (1 = heute). */
function niveau(anstiegBp: number, t: number): number {
  const jahr = 1 + anstiegBp / EINS;
  let x = 1;
  for (let i = 0; i < Math.floor(t / MONATE_JAHR); i++) x *= jahr;
  return x * (1 + ((anstiegBp / EINS) * (t % MONATE_JAHR)) / MONATE_JAHR);
}

/**
 * Kaltmiete am Ende des Zeitraums, wenn du jede Erhöhung zum frühesten Termin nutzt und der Mieter zustimmt. Vorschau, keine Zusage: Preise und
 * Marktmieten steigen in der Annahme gleichmäßig.
 */
export function mieteNachJahren(w: MietartWahl | undefined, e: MietverlaufEingabe): Cents {
  const mieten = [e.kaltmieteCent];
  let zuletzt = 0;
  for (let t = 1; t <= e.jahre * MONATE_JAHR; t++) {
    const alt = mieten[t - 1] as number;
    let neu = alt;
    if (w === undefined) {
      if (t - zuletzt >= pw('lease.mieterhoehung.unveraendert')) {
        const basis = mieten[Math.max(0, t - MONATE_JAHR * pw('lease.mieterhoehung.kappungJahre'))] as number;
        const max = Math.min(
          (basis * (EINS + e.kappungBp)) / EINS,
          e.vergleichsmieteCent * niveau(e.anstiegBp, t),
        );
        neu = Math.max(alt, max);
      }
    } else if (w.art === 'INDEX') {
      if (t - zuletzt >= pw('lease.mieterhoehung.indexSperre')) {
        const anstieg = niveau(e.anstiegBp, t) / niveau(e.anstiegBp, zuletzt) - 1;
        neu = alt * (1 + (e.indexDeckel ? gedeckelterAnstieg(anstieg, t - zuletzt) : anstieg));
      }
    } else if (t % MONATE_JAHR === 0 && t / MONATE_JAHR <= w.jahre) {
      const stufe = e.kaltmieteCent + (w.schrittCent * t) / MONATE_JAHR;
      const grenze = e.grenzeCent === null ? stufe : e.grenzeCent * niveau(e.anstiegBp, t);
      neu = Math.max(alt, Math.min(stufe, grenze));
    }
    if (neu > alt) zuletzt = t;
    mieten.push(neu);
  }
  return cents(roundHalfAwayFromZero(mieten.at(-1) as number));
}

export interface MietartVorschau {
  jahre: number;
  zeilen: Array<{ anstiegBp: number; standardCent: Cents; staffelCent: Cents | null; indexCent: Cents }>;
  /** Erste Stufe, die über der heutigen Grenze der Mietpreisbremse liegt (1 = nach einem Jahr); `null`: keine. */
  stufeUeberGrenze: number | null;
  indexDeckel: boolean;
}

/** Vergleich der drei Arten für eine Wohnung: ruhige, mittlere und starke Teuerung. */
export function mietartVorschau(
  s: Spielstand,
  welt: Welt,
  einheitId: string,
  kaltmieteCent: number,
  staffel: Extract<MietartWahl, { art: 'STAFFEL' }> | null,
): MietartVorschau {
  const g = mietgrenze(s, welt, einheitId);
  const regionId = s.objekte[(s.einheiten[einheitId] as { objektId: string }).objektId]?.regionId as string;
  const jahre = pw('lease.vorschau.jahre');
  const indexDeckel = indexDeckelGilt(welt, regionId, plusMonate(s.uhr.monat, MONATE_JAHR));
  const basis = {
    kaltmieteCent,
    vergleichsmieteCent: g.vergleichsmieteCent,
    grenzeCent: g.grenzeCent,
    kappungBp: regelFuerRegion(welt, regionId, 'kappungsgrenze', s.uhr.monat).wert,
    indexDeckel,
    jahre,
  };
  const annahmen = [pw('lease.vorschau.ruhig'), pw('lease.vorschau.mittel'), pw('lease.vorschau.stark')];
  const ueber = staffel
    ? staffelStufen(s.uhr.monat, kaltmieteCent, staffel.schrittCent, staffel.jahre).findIndex(
        (x) => g.grenzeCent !== null && x.kaltmieteCent > g.grenzeCent,
      )
    : -1;
  return {
    jahre,
    zeilen: annahmen.map((anstiegBp) => ({
      anstiegBp,
      standardCent: mieteNachJahren(undefined, { ...basis, anstiegBp }),
      staffelCent: staffel ? mieteNachJahren(staffel, { ...basis, anstiegBp }) : null,
      indexCent: mieteNachJahren({ art: 'INDEX' }, { ...basis, anstiegBp }),
    })),
    stufeUeberGrenze: ueber < 0 ? null : ueber + 1,
    indexDeckel,
  };
}
