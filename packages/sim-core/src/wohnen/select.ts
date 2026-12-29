/** Wohnen in der eigenen Wohnung (Z29 T4): Zeiträume, ersparte Miete und deine laufenden Lebenskosten. */
import type { Objekt } from '../bestand/typen.ts';
import { type Cents, cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { lebenshaltungNachLageCent } from '../spieler/leben.ts';

type Bestand = Pick<Spielstand, 'objekte'>;

/** Wohnst du im Monat in diesem Objekt? Der Monat des Einzugs und der des Auszugs zählen mit. */
export function selbstBewohnt(o: Pick<Objekt, 'eigennutzung'>, monat: MonthIndex): boolean {
  return (o.eigennutzung ?? []).some((z) => z.ab <= monat && (z.bis === undefined || monat <= z.bis));
}

/** Objekt, in dem du gerade wohnst, mit dem Einzugsmonat; null: Du wohnst zur Miete. */
export function dasZuhause(s: Bestand): { objekt: Objekt; seit: MonthIndex } | null {
  for (const id of Object.keys(s.objekte).sort()) {
    const objekt = s.objekte[id] as Objekt;
    const z = objekt.eigennutzung?.find((x) => x.bis === undefined);
    if (z) return { objekt, seit: z.ab };
  }
  return null;
}

/** Ab diesem Monat zahlst du für deine alte Mietwohnung nichts mehr. */
export function mieteEntfaelltAb(einzug: MonthIndex): MonthIndex {
  return plusMonate(einzug, pw('player.umzug.frist'));
}

/** Warmmiete, die du im Monat sparst, weil du im Eigentum wohnst. Nie mehr, als deine Lebenshaltung hergibt. */
export function ersparteMieteCent(s: Bestand & Pick<Spielstand, 'spieler'>, monat: MonthIndex): Cents {
  const zuhause = dasZuhause(s);
  if (!zuhause || monat < mieteEntfaelltAb(zuhause.seit)) return cents(0);
  return cents(Math.min(s.spieler.finanzen.wohnkostenMonatCent, s.spieler.lebenshaltungMonatCent));
}

/** Lebenshaltung, wie sie im Monat wirklich vom Konto geht. */
export function lebenshaltungCent(
  s: Bestand & Pick<Spielstand, 'spieler' | 'uhr'>,
  monat: MonthIndex = s.uhr.monat,
): Cents {
  return cents(
    s.spieler.lebenshaltungMonatCent - ersparteMieteCent(s, monat) + lebenshaltungNachLageCent(s, monat),
  );
}
