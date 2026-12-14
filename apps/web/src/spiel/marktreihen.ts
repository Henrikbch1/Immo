/**
 * Marktreihen aus `@immo/data` für den Kern (Z19): Form `MakroReihen`, Quelle als Kurztext. Der Kern importiert
 * `@immo/data` nicht (04 §3); diese Brücke liegt im Web. Die Reihen liegen in der Welt, aber nicht in ihrem Hash.
 */
import { MARKTREIHEN, type MarktReihe, POLITIK, type Szenario } from '@immo/data';
import {
  type MakroReihen,
  type PolitikPhaseDaten,
  type ReplayReihe,
  type Spielstand,
  spielAusSzenario,
  type Welt,
} from '@immo/sim-core';

function alsReplay(r: MarktReihe): ReplayReihe {
  return {
    id: r.id,
    einheit: r.einheit,
    frequenz: r.frequenz,
    quelle: `${r.quelle.herausgeber} (${r.quelle.kurz})`,
    stand: r.quelle.stand,
    punkte: r.punkte,
  };
}

/** Reihen im Format des Kerns; `quelle` ersetzt das Datenpaket (Tests: Paket ohne Reihen). */
export function marktreihenFuerKern(
  quelle: Partial<Record<MarktReihe['id'], MarktReihe>> = MARKTREIHEN,
): MakroReihen | null {
  const { bauzins10, vpi, miete, preis } = quelle;
  if (!bauzins10 || !vpi || !miete || !preis) return null;
  return {
    bauzins10: alsReplay(bauzins10),
    vpi: alsReplay(vpi),
    miete: alsReplay(miete),
    preis: alsReplay(preis),
  };
}

/** Phasen aller Politik-Ereignisse für `spielAusSzenario` (der Kern filtert nach dem Szenario). */
export function politikPhasen(): PolitikPhaseDaten[] {
  return POLITIK.flatMap((p) => p.phasen.map((ph) => ({ id: p.id, phase: ph.phase, monat: ph.monat })));
}

/** Spiel aus einem historischen Szenario mit den Reihen der Welt. Wirft `SzenarioFehler` mit Details bei Lücken. */
export function historischesSpiel(sz: Szenario, welt: Welt, seed: string): Spielstand {
  return spielAusSzenario(sz, welt, seed, politikPhasen());
}
