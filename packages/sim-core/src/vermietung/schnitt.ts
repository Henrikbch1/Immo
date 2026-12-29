/**
 * Wirkung des Grundrisses auf die Vermietung (02 §2.8, Z28 T5): Ein guter Schnitt bringt mehr Bewerber, ein schwieriger weniger.
 * Er wirkt nur auf die Nachfrage. Den Kaufpreis berührt er nicht, die Miete setzt du selbst: Wer mehr Bewerber hat, kann bei
 * gleicher Nachfrage etwas mehr verlangen. Der Verkäufer rechnet den Schnitt nicht ein, darin liegt der Vorteil beim Hinsehen.
 */
import { mfhEinheitId, objektArt } from '../bestand/select.ts';
import type { Schnitt } from '../grundriss/schnitt.ts';
import { schnitteZu } from '../grundriss/select.ts';
import { roundHalfAwayFromZero } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

/** Abweichung der Nachfrage vom Durchschnitt in Basispunkten: +800 heißt 8 % mehr Bewerber. */
export function schnittNachfrageBp(punkte: number): number {
  const max = pw('lease.schnitt.max');
  const roh = (punkte - pw('lease.schnitt.mitte')) * pw('lease.schnitt.jePunkt');
  return Math.max(-max, Math.min(max, roh));
}

/** Um so viel darf die Miete über oder unter einer durchschnittlichen Wohnung liegen, damit gleich viele kommen (Basispunkte). */
export function schnittMieteBp(punkte: number): number {
  return roundHalfAwayFromZero(
    (schnittNachfrageBp(punkte) * 100) / pw('lease.bewerber.preis.empfindlichkeit'),
  );
}

/** Schnitt einer Einheit deines Bestands, gezeichnet aus dem Exposé wie vor dem Kauf; `null` ohne Angebot. */
export function schnittDerEinheit(
  s: Pick<Spielstand, 'meta' | 'einheiten' | 'objekte' | 'angebote'>,
  einheitId: string,
): Schnitt | null {
  const e = Object.hasOwn(s.einheiten, einheitId) ? s.einheiten[einheitId] : undefined;
  const o = e ? s.objekte[e.objektId] : undefined;
  const a = o ? s.angebote[o.angebotId] : undefined;
  if (!e || !o || !a) return null;
  const schnitte = schnitteZu(s.meta.seed, a);
  if (objektArt(o) !== 'MFH') return schnitte[0] ?? null;
  return schnitte.find((_, i) => mfhEinheitId(o.id, i + 1) === e.id) ?? null;
}
