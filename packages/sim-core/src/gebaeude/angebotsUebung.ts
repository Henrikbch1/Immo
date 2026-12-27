/**
 * Aufgaben der Übung „Angebote vergleichen“: drei erfundene Handwerkerangebote für dieselbe Arbeit. Eines nennt nur
 * Nettopreise, in einem anderen fehlt eine Position. Vergleichbar werden sie erst auf gleichem Stand.
 */
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { strom, type Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';

export const ANGEBOTS_POSITIONEN = ['MATERIAL', 'ARBEIT', 'NEBENARBEITEN', 'ENTSORGUNG'] as const;
export type AngebotsPosition = (typeof ANGEBOTS_POSITIONEN)[number];
export const ANGEBOTS_ARBEITEN = ['BAD', 'HEIZUNG', 'ELEKTRIK', 'FENSTER'] as const;
export type AngebotsArbeit = (typeof ANGEBOTS_ARBEITEN)[number];

export interface UebungsAngebot {
  /** Preise wie gedruckt: netto oder brutto. `null`: Die Position steht nicht im Angebot. */
  positionen: Readonly<Record<AngebotsPosition, Cents | null>>;
  netto: boolean;
  /** Endsumme, wie sie unten auf dem Angebot steht. */
  gedrucktCent: Cents;
  umsatzsteuerCent: Cents;
  /** Position, die fehlt, mit dem höheren Bruttopreis der beiden anderen Angebote. */
  fehlt: { position: AngebotsPosition; cent: Cents } | null;
  /** Brutto und vollständig: der Preis, der sich vergleichen lässt. */
  vergleichCent: Cents;
}

export interface AngebotsAufgabe {
  arbeit: AngebotsArbeit;
  angebote: readonly UebungsAngebot[];
  /** Index des Angebots mit dem kleinsten Vergleichspreis. */
  richtig: number;
}

const EINS = 10_000;
const HUNDERT_EURO = 10_000;
const VERSUCHE = 40;
/** Erfundene Nettopreise in 100 €, je Position (DESIGN, nur für die Übung). */
const GRUND: Readonly<Record<AngebotsArbeit, Readonly<Record<AngebotsPosition, number>>>> = {
  BAD: { MATERIAL: 52, ARBEIT: 64, NEBENARBEITEN: 17, ENTSORGUNG: 9 },
  HEIZUNG: { MATERIAL: 78, ARBEIT: 41, NEBENARBEITEN: 15, ENTSORGUNG: 8 },
  ELEKTRIK: { MATERIAL: 21, ARBEIT: 46, NEBENARBEITEN: 12, ENTSORGUNG: 5 },
  FENSTER: { MATERIAL: 61, ARBEIT: 22, NEBENARBEITEN: 11, ENTSORGUNG: 6 },
};

const steuer = (nettoCent: number) => roundHalfAwayFromZero((nettoCent * pw('building.umsatzsteuer')) / EINS);

function baue(z: Zufall, arbeit: AngebotsArbeit, ab: number): AngebotsAufgabe {
  const nettoNr = z.ganz(0, 2, ab);
  const lueckeNr = (nettoNr + z.ganz(1, 2, ab + 1)) % 3;
  const lueckePos: AngebotsPosition = z.ganz(0, 1, ab + 2) === 0 ? 'NEBENARBEITEN' : 'ENTSORGUNG';
  // Nettopreise in vollen 100 €: So bleibt auch der Bruttopreis ein glatter Eurobetrag.
  const preise = [0, 1, 2].map((nr) => {
    const niveau = z.ganz(90, 112, ab + 3 + nr);
    return ANGEBOTS_POSITIONEN.map((p, i) => {
      const abw = z.ganz(-6, 6, ab + 6 + nr * ANGEBOTS_POSITIONEN.length + i);
      return Math.max(1, roundHalfAwayFromZero((GRUND[arbeit][p] * (niveau + abw)) / 100)) * HUNDERT_EURO;
    });
  });
  const angebote = preise.map((netto, nr): UebungsAngebot => {
    const istNetto = nr === nettoNr;
    const positionen = Object.fromEntries(
      ANGEBOTS_POSITIONEN.map((p, i) => {
        const n = netto[i] as number;
        return [p, nr === lueckeNr && p === lueckePos ? null : cents(istNetto ? n : n + steuer(n))];
      }),
    ) as Record<AngebotsPosition, Cents | null>;
    const gedruckt = Object.values(positionen).reduce<number>((a, b) => a + (b ?? 0), 0);
    const ust = istNetto ? steuer(gedruckt) : 0;
    const i = ANGEBOTS_POSITIONEN.indexOf(lueckePos);
    const andere = preise.filter((_, k) => k !== nr).map((r) => r[i] as number);
    const teurer = Math.max(...andere);
    const fehlt = nr === lueckeNr ? { position: lueckePos, cent: cents(teurer + steuer(teurer)) } : null;
    return {
      positionen,
      netto: istNetto,
      gedrucktCent: cents(gedruckt),
      umsatzsteuerCent: cents(ust),
      fehlt,
      vergleichCent: cents(gedruckt + ust + (fehlt?.cent ?? 0)),
    };
  });
  const werte = angebote.map((a) => a.vergleichCent);
  return { arbeit, angebote, richtig: werte.indexOf(Math.min(...werte) as Cents) };
}

/** Abstand des besten Angebots zum zweitbesten, in bp des besten. */
export function abstandBp(a: AngebotsAufgabe): number {
  const [erster = 0, zweiter = 0] = a.angebote.map((x) => x.vergleichCent as number).sort((x, y) => x - y);
  return Math.floor(((zweiter - erster) * EINS) / erster);
}

/** Eine Runde. Verworfen wird, was zu knapp ist: Das beste Angebot liegt mindestens 3 % vorn. */
export function angebotsAufgabe(seed: string, runde: number): AngebotsAufgabe {
  const z = strom(seed, 'BUILDING', 'angebotsuebung', runde);
  const arbeit = ANGEBOTS_ARBEITEN[z.ganz(0, ANGEBOTS_ARBEITEN.length - 1, 0)] as AngebotsArbeit;
  let beste = baue(z, arbeit, 1);
  for (let v = 1; v < VERSUCHE && abstandBp(beste) < 300; v++) {
    const neu = baue(z, arbeit, 1 + v * 20);
    if (abstandBp(neu) > abstandBp(beste)) beste = neu;
  }
  return beste;
}
