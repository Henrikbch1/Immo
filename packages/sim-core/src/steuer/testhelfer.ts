/** Kleine Spielstände für die Steuer-Tests: nur die Felder, die die Steuer-Engine liest (nur für Tests). */
import { BUCHUNGS_ARTEN } from '../buch/arten.ts';
import { cents, eur } from '../kern/geld.ts';
import { type MonthIndex, monthIndex } from '../kern/kalender.ts';
import type { Buchung, BuchungsArt, Spielstand } from '../speichern/spielstand.ts';
import { leererVerkauf } from '../verkauf/typen.ts';
import { leereSteuer } from './typen.ts';

export type SteuerQuelle = Pick<
  Spielstand,
  'journal' | 'objekte' | 'einheiten' | 'angebote' | 'steuer' | 'verkauf'
>;

export interface TestObjekt {
  id?: string;
  kaufpreisEuro?: number;
  knkEuro?: number;
  baujahr?: number;
  nlw?: MonthIndex;
}

export function quelle(buchungen: Buchung[], objekte: TestObjekt[] = [{}]): SteuerQuelle {
  const objektMap: Spielstand['objekte'] = {};
  const einheiten: Record<string, unknown> = {};
  for (const [i, o] of objekte.entries()) {
    const id = o.id ?? `O${i + 1}`;
    objektMap[id] = {
      id,
      dealId: `D${i + 1}`,
      angebotId: `A${i + 1}`,
      regionId: 'R01',
      kaufpreisCent: eur(o.kaufpreisEuro ?? 200_000),
      knkCent: eur(o.knkEuro ?? 0),
      nlw: o.nlw ?? monthIndex(2026, 1),
      darlehenIds: [],
    };
    einheiten[`E${id.slice(1)}`] = { baujahr: o.baujahr ?? 1_990 };
  }
  return {
    journal: buchungen,
    objekte: objektMap,
    einheiten: einheiten as Spielstand['einheiten'],
    angebote: {},
    steuer: leereSteuer(),
    verkauf: leererVerkauf(),
  };
}

let zaehler = 0;
export function buchung(art: BuchungsArt, betragEuro: number, monat: MonthIndex, objektId = 'O1'): Buchung {
  zaehler += 1;
  return {
    monat,
    art,
    betragCent: cents(eur(betragEuro)),
    saldoNachCent: 0,
    objektId,
    ursache: { typ: 'SCHRITT', id: `T${zaehler}` },
  };
}

/** Alle Arten, die nicht zum Gehalt gehören, mit je einer Buchung: zum Prüfen der Vollständigkeit. */
export const ALLE_ARTEN: readonly BuchungsArt[] = BUCHUNGS_ARTEN;

/** Wert oder Fehler: ersetzt `!` in Tests. */
export function muss<T>(x: T | undefined): T {
  if (x === undefined) throw new Error('Wert fehlt');
  return x;
}
