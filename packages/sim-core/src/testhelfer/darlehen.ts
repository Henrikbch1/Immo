/**
 * Fixture für Tests der Darlehen (Z15): ein Stand mit Objekt O1 und einem ausgezahlten Darlehen L1 bei der ersten Bank.
 * Nur für Tests, nicht aus `index.ts` exportiert.
 */
import type { Darlehen } from '../bank/typen.ts';
import { bp, cents, eur } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { startMitObjekt } from './bestand.ts';

let cache: { s: Spielstand; welt: Welt } | undefined;

/** Stand mit Objekt O1, Darlehen L1 (150.000 € zu 4,00 %, Tilgung 2 %, 10 Jahre) und Auszahlung vor `vergangen` Monaten. */
export function standMitDarlehen(welt: Welt, vergangen: number, tweak: Partial<Darlehen> = {}): Spielstand {
  cache ??= { s: startMitObjekt(welt), welt };
  const s = cache.s;
  const bankId = Object.keys(s.bank.banken).sort()[0] as string;
  const auszahlung = (s.uhr.monat - vergangen) as MonthIndex;
  const d: Darlehen = {
    id: 'L1',
    bankId,
    dealId: 'D1',
    objektId: 'O1',
    ursprungCent: eur(150_000),
    restschuldCent: eur(150_000),
    sollzinsBp: bp(400),
    anfTilgungBp: bp(200),
    rateCent: cents(75_000),
    bindungEnde: (auszahlung + 120) as MonthIndex,
    auszahlung,
    status: 'AUSGEZAHLT',
    bindungJahre: 10,
    ...tweak,
  };
  return { ...s, darlehen: { ...s.darlehen, L1: d } };
}
