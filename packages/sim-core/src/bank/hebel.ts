/**
 * Hebel (03 S-17 AK-S17-2): was der Spieler ändern kann, damit eine Absage oder ein Gegenangebot zur Zusage wird.
 * Jeder Hebel wird durch erneutes Rechnen mit veränderter Eingabe gefunden (`pruefe`, kein Zufall, kein Zustand) und
 * nennt den kleinsten ganzen Eurobetrag, der wirkt. Ohne wirksamen Hebel ist die Liste leer.
 */
import type { AntragEingabe } from '../kalkulation/bankkennzahlen.ts';
import { type Bp, type Cents, cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { type Pruefergebnis, pruefe } from './pruefe.ts';
import type { Bank, Entscheidung } from './typen.ts';

export interface Hebel {
  art:
    | 'EK_ERHOEHEN'
    | 'RAHMEN_KUENDIGEN'
    | 'KAUFPREIS_SENKEN'
    | 'DARLEHEN_SENKEN'
    | 'DARLEHEN_ERHOEHEN'
    /** Nur im Bankgespräch (Z24): mehr sparen und das Geld einsetzen, das Darlehen sinkt um denselben Betrag. */
    | 'SPAREN';
  betragCent: Cents;
  wirkung: { ueberschussDeltaCent: Cents; ergebnisNeu: Entscheidung['typ'] };
}

const GUETE: Record<Entscheidung['typ'], number> = { RUECKFRAGE: 0, ABSAGE: 1, GEGENANGEBOT: 2, ZUSAGE: 3 };
const EURO = 100;
/** Anzahl grober Suchschritte, bevor auf den Euro genau verfeinert wird (keine Fachzahl). */
const SUCHSCHRITTE = 200;

type Markt = { bauzins10Bp: Bp };

/** Kleinster ganzer Eurobetrag in (0, max], für den `gut` gilt; grob scannen, dann im Intervall halbieren. */
function kleinsterBetrag(max: number, gut: (betrag: number) => boolean): number | null {
  if (max < EURO) return null;
  const schritt = Math.max(EURO, Math.ceil(max / SUCHSCHRITTE / EURO) * EURO);
  let letztSchlecht = 0;
  for (let x = schritt; ; x += schritt) {
    const probe = Math.min(x, max);
    if (gut(probe)) {
      let lo = letztSchlecht / EURO;
      let hi = probe / EURO;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (gut(mid * EURO)) hi = mid;
        else lo = mid;
      }
      return hi * EURO;
    }
    letztSchlecht = probe;
    if (probe >= max) return null;
  }
}

/** `gespraech`: Vor dem Kauf gibt es noch kein festes Darlehen, dann zählt auch Sparen als Hebel. */
export function hebel(
  a: AntragEingabe,
  b: Bank,
  markt: Markt,
  monat: MonthIndex,
  gespraech = false,
): Hebel[] {
  const basis = pruefe(a, b, markt, monat);
  const art0 = basis.entscheidung.typ;
  if (art0 === 'ZUSAGE' || art0 === 'RUECKFRAGE') return [];
  const ziele: Array<Entscheidung['typ']> = art0 === 'ABSAGE' ? ['ZUSAGE', 'GEGENANGEBOT'] : ['ZUSAGE'];
  const ueberschuss0 = basis.rechnung.ueberschuss.wert;
  const kp = a.objekt.kaufpreisCent;

  const varianten: Array<{ art: Hebel['art']; max: number; mit: (betrag: number) => AntragEingabe }> = [
    ...(gespraech
      ? [
          {
            art: 'SPAREN' as const,
            max: a.darlehenWunschCent,
            mit: (x: number) => ({
              ...a,
              liquideCent: cents(a.liquideCent + x),
              darlehenWunschCent: cents(a.darlehenWunschCent - x),
            }),
          },
        ]
      : []),
    { art: 'EK_ERHOEHEN', max: kp, mit: (x) => ({ ...a, liquideCent: cents(a.liquideCent + x) }) },
    {
      art: 'DARLEHEN_SENKEN',
      max: a.darlehenWunschCent,
      mit: (x) => ({ ...a, darlehenWunschCent: cents(a.darlehenWunschCent - x) }),
    },
    {
      // Weniger Eigenkapital im Objekt: bleibt mehr Geld liquide (Absage wegen Liquiditätspuffer).
      art: 'DARLEHEN_ERHOEHEN',
      max: kp,
      mit: (x) => ({ ...a, darlehenWunschCent: cents(a.darlehenWunschCent + x) }),
    },
    {
      art: 'KAUFPREIS_SENKEN',
      max: Math.floor(kp / 2),
      mit: (x) => ({ ...a, objekt: { ...a.objekt, kaufpreisCent: cents(kp - x) } }),
    },
  ];
  const rahmen = a.person.dispoRahmenCent + a.person.kartenRahmenCent;
  if (rahmen > 0) {
    varianten.push({
      art: 'RAHMEN_KUENDIGEN',
      max: rahmen,
      mit: () => ({ ...a, person: { ...a.person, dispoRahmenCent: cents(0), kartenRahmenCent: cents(0) } }),
    });
  }

  const liste: Hebel[] = [];
  for (const v of varianten) {
    let gefunden: { betrag: number; ergebnis: Pruefergebnis } | null = null;
    for (const ziel of ziele) {
      const betrag =
        v.art === 'RAHMEN_KUENDIGEN'
          ? GUETE[pruefe(v.mit(rahmen), b, markt, monat).entscheidung.typ] >= GUETE[ziel]
            ? rahmen
            : null
          : kleinsterBetrag(
              v.max,
              (x) => GUETE[pruefe(v.mit(x), b, markt, monat).entscheidung.typ] >= GUETE[ziel],
            );
      if (betrag !== null) {
        gefunden = { betrag, ergebnis: pruefe(v.mit(betrag), b, markt, monat) };
        break;
      }
    }
    if (!gefunden) continue;
    const neuTyp = gefunden.ergebnis.entscheidung.typ;
    if (GUETE[neuTyp] <= GUETE[art0]) continue;
    liste.push({
      art: v.art,
      betragCent: cents(gefunden.betrag),
      wirkung: {
        ueberschussDeltaCent: cents(gefunden.ergebnis.rechnung.ueberschuss.wert - ueberschuss0),
        ergebnisNeu: neuTyp,
      },
    });
  }
  return liste;
}
