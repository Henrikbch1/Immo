/**
 * Aufgaben der Übung „Miete erhöhen“: ein erfundener Mietvertrag, zu dem Sperrfrist, Höchstmiete und Beginn gesucht sind.
 * Gerechnet wird mit denselben Funktionen wie im Spiel (§§ 558 bis 558b BGB).
 */
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom, type Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { erhoehungsMaximum, wirksamAb } from './mieterhoehung.ts';

export interface ErhoehungsAufgabe {
  flaecheM2x100: number;
  heute: MonthIndex;
  mieteCent: Cents;
  /** Miete drei Jahre vor der Wirksamkeit, Basis der Kappung. */
  basisCent: Cents;
  letzteErhoehung: MonthIndex;
  kappungBp: number;
  /** Ortsübliche Vergleichsmiete je m² laut Mietspiegel. */
  vergleichJeM2Cent: Cents;
  vergleichCent: Cents;
  kappungCent: Cents;
  maximumCent: Cents;
  /** Frühester Monat, in dem das Schreiben ankommen darf. */
  versandAb: MonthIndex;
  darfHeute: boolean;
  /** Monat des Zugangs, mit dem weitergerechnet wird: heute oder der früheste erlaubte. */
  zugang: MonthIndex;
  neueMieteAb: MonthIndex;
}

const VERSUCHE = 40;
/** Mindestens so viel Spielraum, damit sich das Schreiben im Beispiel lohnt. */
const MINDESTENS_CENT = 1_500;
/** Abgesenkte Kappungsgrenze in ausgewiesenen Gebieten (§ 558 Abs. 3 Satz 2 BGB). */
const kappungen = () =>
  [pw('rules.default.kappungsgrenze'), pw('lease.mieterhoehung.kappungGebiet')] as const;

function baue(z: Zufall, heute: MonthIndex, ab: number): ErhoehungsAufgabe {
  const flaecheM2 = z.ganz(38, 96, ab);
  const basisCent = cents(roundHalfAwayFromZero((flaecheM2 * z.ganz(62, 98, ab + 1) * 10) / 100) * 100);
  // Kleine Erhöhung in den letzten drei Jahren: Sie zählt bei der Kappung mit.
  const schritt = z.ganz(2, 9, ab + 2);
  const mieteCent = cents(roundHalfAwayFromZero((basisCent * (100 + schritt)) / 10_000) * 100);
  const darfHeute = z.ganz(0, 2, ab + 3) > 0;
  const sperre = Math.max(
    pw('lease.mieterhoehung.seitLetzter'),
    pw('lease.mieterhoehung.unveraendert') - pw('lease.mieterhoehung.wirksam558'),
  );
  const her = darfHeute ? z.ganz(sperre, 30, ab + 4) : z.ganz(4, sperre - 1, ab + 4);
  const letzteErhoehung = plusMonate(heute, -her);
  const kappungBp = kappungen()[z.ganz(0, 1, ab + 5)] as number;
  const vergleichJeM2Cent = cents(
    roundHalfAwayFromZero((basisCent * z.ganz(108, 134, ab + 6)) / (flaecheM2 * 1_000)) * 10,
  );
  const vergleichCent = cents(vergleichJeM2Cent * flaecheM2);
  const { kappungCent, maximumCent } = erhoehungsMaximum(basisCent, kappungBp, vergleichCent);
  const versandAb = plusMonate(letzteErhoehung, sperre);
  const zugang = darfHeute ? heute : versandAb;
  return {
    flaecheM2x100: flaecheM2 * 100,
    heute,
    mieteCent,
    basisCent,
    letzteErhoehung,
    kappungBp,
    vergleichJeM2Cent,
    vergleichCent,
    kappungCent,
    maximumCent,
    versandAb,
    darfHeute,
    zugang,
    neueMieteAb: wirksamAb(zugang),
  };
}

/** Eine Runde. Kappung und Vergleichsmiete liegen mindestens 1 % auseinander, damit klar ist, welche Grenze greift. */
export function erhoehungsAufgabe(seed: string, runde: number, heute: MonthIndex): ErhoehungsAufgabe {
  const z = strom(seed, 'TENANT', 'erhoehungsuebung', runde);
  const taugt = (a: ErhoehungsAufgabe) =>
    a.maximumCent - a.mieteCent >= MINDESTENS_CENT &&
    Math.abs(a.kappungCent - a.vergleichCent) * 100 >= a.maximumCent;
  let a = baue(z, heute, 0);
  for (let v = 1; v < VERSUCHE && !taugt(a); v++) a = baue(z, heute, v * 10);
  return a;
}
