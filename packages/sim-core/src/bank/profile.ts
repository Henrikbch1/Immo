/**
 * Bankprofile A „2021“ und B „2026“ (02 §2.6): Werte aus der Parameter-Registry, Banken des Spiels aus ihren Spannen.
 * `profilMitte` liefert die Mitte der Spannen (Spalte „So rechnet eine typische Bank“ in S-17); `bankenErzeugen` zieht
 * je Bank einmal beim Spielstart (Strom `BANK`, Schlüssel `welt`, Bank-Id), die Entscheidung bleibt zufallsfrei (INV-10).
 */

import type { BankAnsatz } from '../kalkulation/bankkennzahlen.ts';
import { pauschaleFuer } from '../kalkulation/bankkennzahlen.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Bank, BankProfilId, BankWerte } from './typen.ts';

/** Banken des Spiels (DESIGN `bank.welt.banken`: Hausbank, Regionalbank, Direktbank); Namen formuliert die UI. */
export const BANK_DEFINITIONEN: ReadonlyArray<{ id: string; typ: Bank['typ'] }> = [
  { id: 'B1', typ: 'REGIONAL' },
  { id: 'B2', typ: 'REGIONAL' },
  { id: 'B3', typ: 'DIREKT_HYPO' },
];

/** Banken, die nur der Vermittler erreicht (Z24). `bank.vermittler.anzahl` bestimmt, wie viele davon mitspielen. */
export const VERMITTLER_DEFINITIONEN: typeof BANK_DEFINITIONEN = [
  { id: 'V1', typ: 'DIREKT_HYPO' },
  { id: 'V2', typ: 'REGIONAL' },
  { id: 'V3', typ: 'DIREKT_HYPO' },
];

/** Gezogene Mindest-Liquidität wird auf volle 1.000 € gerundet (Cent). */
const PUFFER_SCHRITT = 100_000;

type SpannenFeld = 'mietAnrechnung' | 'stresszins' | 'ekQuoteWunsch' | 'minPuffer' | 'minJahreSelbststaendig';

function spanne(profil: BankProfilId, feld: SpannenFeld): [number, number] {
  return [pw(`bank.profil.${profil}.${feld}.min`), pw(`bank.profil.${profil}.${feld}.max`)];
}

const mitte = ([min, max]: [number, number]): number => roundHalfAwayFromZero((min + max) / 2);

function gemeinsam(profil: BankProfilId) {
  const flag = (feld: 'vollfinanzierungNurTopBonitaet' | 'verlangtUnbefristet') =>
    pw(`bank.profil.${profil}.${feld}`) === 1;
  return {
    bwFaktorBp: bp(pw(`bank.profil.${profil}.bwFaktor`)),
    mietBasis: (pw(`bank.profil.${profil}.mietBasis`) === 1 ? 'JNKM' : 'JBKM') as BankWerte['mietBasis'],
    mietAnrechnungOhneVertragBp: bp(pw(`bank.profil.${profil}.mietAnrechnungOhneVertrag`)),
    stressModus: (pw(`bank.profil.${profil}.stressModus`) === 1
      ? 'STRESSZINS_PLUS_TILGUNG'
      : 'NUR_STRESSZINS') as BankWerte['stressModus'],
    vollfinanzierungNurTopBonitaet: flag('vollfinanzierungNurTopBonitaet'),
    knkFinanzierbarBisCent: cents(pw(`bank.profil.${profil}.knkFinanzierbarBis`)),
    verlangtUnbefristet: flag('verlangtUnbefristet'),
    bearbeitungMonate: [
      pw(`bank.bearbeitung.monate.${profil}.min`),
      pw(`bank.bearbeitung.monate.${profil}.max`),
    ] as const,
  };
}

/** Mitte der Spannen des Profils: so rechnet eine typische Bank. */
export function profilMitte(id: BankProfilId): BankWerte {
  return {
    ...gemeinsam(id),
    mietAnrechnungBp: bp(mitte(spanne(id, 'mietAnrechnung'))),
    stresszinsBp: bp(mitte(spanne(id, 'stresszins'))),
    ekQuoteWunschBp: bp(mitte(spanne(id, 'ekQuoteWunsch'))),
    minPufferCent: cents(mitte(spanne(id, 'minPuffer'))),
    minJahreSelbststaendig: mitte(spanne(id, 'minJahreSelbststaendig')),
  };
}

/** Banken aus den Spannen des Profils; jede Bank zieht einmal aus dem Strom `BANK` mit dem Schlüssel `herkunft` und ihrer Id. */
function bankenZiehen(
  seed: string,
  profil: BankProfilId,
  herkunft: 'welt' | 'vermittler',
  definitionen: typeof BANK_DEFINITIONEN,
): Record<string, Bank> {
  const basis = gemeinsam(profil);
  const banken: Record<string, Bank> = {};
  for (const d of definitionen) {
    const z = strom(seed, 'BANK', herkunft, d.id);
    const zieh = (feld: SpannenFeld, k: number): number => {
      const [min, max] = spanne(profil, feld);
      return z.ganz(min, max, k);
    };
    const [pufferMin, pufferMax] = spanne(profil, 'minPuffer');
    const puffer = z.ganz(Math.ceil(pufferMin / PUFFER_SCHRITT), Math.floor(pufferMax / PUFFER_SCHRITT), 3);
    banken[d.id] = {
      id: d.id,
      typ: d.typ,
      profil,
      werte: {
        ...basis,
        mietAnrechnungBp: bp(zieh('mietAnrechnung', 0)),
        stresszinsBp: bp(zieh('stresszins', 1)),
        ekQuoteWunschBp: bp(zieh('ekQuoteWunsch', 2)),
        minPufferCent: cents(puffer * PUFFER_SCHRITT),
        minJahreSelbststaendig: zieh('minJahreSelbststaendig', 4),
      },
    };
  }
  return banken;
}

/** Banken des Spiels, einmal beim Start aus den Spannen des Profils gezogen. Gleicher Seed ergibt gleiche Banken. */
export function bankenErzeugen(seed: string, profil: BankProfilId): Record<string, Bank> {
  return bankenZiehen(seed, profil, 'welt', BANK_DEFINITIONEN);
}

/**
 * Banken des Vermittlers (Z24): `bank.vermittler.anzahl` weitere Banken aus denselben Spannen wie deine eigenen, je Spiel immer
 * dieselben. Sie kommen erst mit der ersten Anfrage über den Vermittler in den Spielstand, damit Spiele ohne ihn ihren Hash behalten.
 */
export function vermittlerBanken(seed: string, profil: BankProfilId): Record<string, Bank> {
  const definitionen = VERMITTLER_DEFINITIONEN.slice(0, pw('bank.vermittler.anzahl'));
  const banken = bankenZiehen(seed, profil, 'vermittler', definitionen);
  return Object.fromEntries(
    Object.entries(banken).map(([id, b]) => [id, { ...b, ueber: 'VERMITTLER' as const }]),
  );
}

/** Deine eigenen Banken nach Id: die, bei denen du selbst Kunde bist oder anfragst, ohne die des Vermittlers. */
export function eigeneBanken(s: { bank: { banken: Record<string, Bank> } }): Bank[] {
  return Object.keys(s.bank.banken)
    .sort()
    .map((id) => s.bank.banken[id] as Bank)
    .filter((b) => b.ueber !== 'VERMITTLER');
}

/** Rechenansatz der Bank für eine Haushaltsgröße (Pauschale und Rahmen aus der Registry). */
export function bankAnsatz(w: BankWerte, personen: number, profil?: BankProfilId): BankAnsatz {
  return {
    ...(profil ? { profil } : {}),
    bwFaktorBp: w.bwFaktorBp,
    mietBasis: w.mietBasis,
    mietAnrechnungBp: w.mietAnrechnungBp,
    mietAnrechnungOhneVertragBp: w.mietAnrechnungOhneVertragBp,
    stresszinsBp: w.stresszinsBp,
    stressModus: w.stressModus,
    lebenshaltungPauschaleCent: pauschaleFuer(
      personen,
      cents(pw('bank.lebenshaltung.pauschale.1')),
      cents(pw('bank.lebenshaltung.pauschale.2')),
      cents(pw('bank.lebenshaltung.pauschale.4')),
    ),
    rahmenBelastungBp: bp(pw('bank.rahmen.belastungsquote')),
  };
}

export type { Bp, Cents };
