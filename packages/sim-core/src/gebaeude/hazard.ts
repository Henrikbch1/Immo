/**
 * Ausfallwahrscheinlichkeit je Bauteil und Monat (02 §2.11): `h = h₀ × (Alter/Lebensdauer)^k`, Weibull-artig, gedeckelt
 * (`building.hazard.max`). Die Potenz läuft über `powInt` (ADR 0004). Nur Heizung, Dach und Leitungen haben ein `h₀`.
 */
import { powInt } from '../kern/detmath.ts';
import { type Bp, bp, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { alterMonate, lebensdauerMonate } from './bauteile.ts';
import { AUSFALL_TYPEN, type Bauteil } from './typen.ts';

export function hatHazard(typ: Bauteil['typ']): typ is 'HEIZUNG' | 'DACH' | 'LEITUNGEN' {
  return AUSFALL_TYPEN.includes(typ);
}

/** Ausfallwahrscheinlichkeit des Monats in Basispunkten (0 bei Bauteilen ohne Ausfallfolge und bei bestehendem Ausfall). */
export function hazard(b: Bauteil, monat: MonthIndex): Bp {
  if (!hatHazard(b.typ) || b.ausgefallenSeit !== undefined) return bp(0);
  const verhaeltnis = alterMonate(b, monat) / lebensdauerMonate(b);
  const h = pw(`building.hazard.h0.${b.typ}`) * powInt(verhaeltnis, pw('building.hazard.k'));
  // Was dir gehört und beim Kauf schon am Ende war, fällt deutlich öfter aus: Heizung (ZF), im eigenen Haus auch das Dach (ZR).
  const mindest =
    b.mangel && b.eigentum === 'SE' && (b.typ === 'HEIZUNG' || b.typ === 'DACH')
      ? pw('mangel.gewerk.ausfallrate')
      : 0;
  return bp(Math.max(mindest, Math.min(pw('building.hazard.max'), roundHalfAwayFromZero(h))));
}
