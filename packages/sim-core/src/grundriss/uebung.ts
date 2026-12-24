/**
 * Übungen am Grundriss für die Akademie: Beispielwohnungen, Lösungen für Suchbilder und Paare zum Vergleichen. Was richtig ist, misst
 * `bewerteSchnitt` an der Zeichnung; nichts davon hängt am Spielstand.
 */
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { fensterAnteilBp, verhaeltnis, wege, zimmerVon } from './schnitt.ts';
import { type ObjektBild, objektBild } from './select.ts';
import type { Grundriss } from './typen.ts';

const SEED = 'akademie';

export interface BeispielWohnung {
  id: string;
  flaecheM2x100: number;
  baujahr: number;
  bremen?: boolean | undefined;
}

export function beispielBild(w: BeispielWohnung): ObjektBild {
  return objektBild({
    seed: SEED,
    id: w.id,
    flaecheM2x100: w.flaecheM2x100,
    baujahr: w.baujahr,
    bremen: w.bremen ?? false,
  });
}

/** Zimmer, auf die ein Suchauftrag zutrifft: gefangen, zu wenig Fenster oder ein Schlauch. */
export function sucheRaeume(g: Grundriss, ziel: 'GEFANGEN' | 'DUNKEL' | 'SCHLAUCH'): string[] {
  switch (ziel) {
    case 'GEFANGEN':
      return wege(g).gefangen;
    case 'DUNKEL':
      return zimmerVon(g)
        .filter((r) => fensterAnteilBp(r, g.fenster) < pw('grundriss.fenster.anteil'))
        .map((r) => r.id);
    case 'SCHLAUCH':
      return zimmerVon(g)
        .filter((r) => verhaeltnis(r) >= pw('grundriss.form.verhaeltnis'))
        .map((r) => r.id);
  }
}

export interface Uebungspaar {
  a: ObjektBild;
  b: ObjektBild;
  flaecheM2x100: number;
  baujahr: number;
  besser: 'A' | 'B';
}

/** Zwei Wohnungen mit gleicher Fläche und gleichem Baujahr, deren Schnitt sich deutlich unterscheidet. */
export function uebungspaar(seed: string, runde: number): Uebungspaar {
  const abstand = pw('grundriss.uebung.abstand');
  const versuche = pw('grundriss.uebung.versuche');
  let bestes: Uebungspaar | null = null;
  let bester = -1;
  for (let i = 0; i < versuche && bester < abstand; i++) {
    // Der Strom hat keinen Zustand: jeder Versuch zieht mit eigenem Schlüssel, jeder Wert mit eigenem Zähler.
    const z = strom(seed, 'GRUNDRISS', 'uebung', runde, i);
    const flaecheM2x100 =
      z.ganz(pw('grundriss.uebung.flaeche.min'), pw('grundriss.uebung.flaeche.max'), 0) * 100;
    const baujahr = z.ganz(pw('grundriss.uebung.baujahr.min'), pw('grundriss.uebung.baujahr.max'), 1);
    const bild = (seite: string) =>
      objektBild({ seed, id: `${runde}-${i}-${seite}`, flaecheM2x100, baujahr, bremen: false });
    const a = bild('a');
    const b = bild('b');
    const d = Math.abs(a.schnitt.punkte - b.schnitt.punkte);
    if (d <= bester) continue;
    bester = d;
    bestes = { a, b, flaecheM2x100, baujahr, besser: a.schnitt.punkte > b.schnitt.punkte ? 'A' : 'B' };
  }
  return bestes as Uebungspaar;
}
