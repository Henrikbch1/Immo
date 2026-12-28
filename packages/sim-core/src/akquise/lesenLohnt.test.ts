/**
 * INV-40 (Z25): Selbst lesen lohnt sich. Verglichen wird, wie weit der erwartete Überschuss im Monat (Miete minus dein Teil des
 * Hausgelds) im Mittel von der Wahrheit entfernt ist: nach dem Exposé, nach der Checkliste und nach sorgfältigem Lesen.
 */
import { describe, expect, it } from 'vitest';
import type { Angebot } from '../angebote/typen.ts';
import {
  lese,
  neuerStapel,
  schliesseAb,
  stapelNachCheckliste,
  stapelZu,
  streicheStelleAn,
} from '../dokumente/logik.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { SEED } from '../testhelfer/bestand.ts';
import { hausgeld, uebersetze, wegVorKauf } from '../weg/hausgeld.ts';
import { leeresWissen } from './aufdeckung.ts';
import { erwartetesHausgeldEigentuemer } from './kaufprozess.ts';
import type { AngebotsWissen } from './typen.ts';

const ANGEBOTE = vieleAngebote(3_400)
  .filter((a) => a.objektart === 'ETW')
  .slice(0, 3_000);
const monat = (a: Angebot) => (a.eingestellt + 2) as MonthIndex;
const geliefert = (a: Angebot): AngebotsWissen => ({
  ...leeresWissen(),
  dokumente: neuerStapel(monat(a), 2),
});

/** Öffnet alles und streicht jede Stelle an, die von etwas Eigenem erzählt. */
function selbst(a: Angebot): AngebotsWissen {
  let w = geliefert(a);
  for (const d of stapelZu(w, a, SEED)) {
    w = lese(w, d.art);
    for (const x of d.stellen) if (x.beitrag) w = streicheStelleAn(w, a, x.id, true, SEED);
  }
  return schliesseAb(w, a, SEED, monat(a));
}

function erwartet(a: Angebot, w: AngebotsWissen): number {
  const miete = w.merkmale.IST_MIETE;
  const mieteCent = miete?.stufe === 'GEPRUEFT' ? miete.wert : a.expose.istMieteCent;
  return mieteCent - erwartetesHausgeldEigentuemer({ wissen: { [a.id]: w } }, a.id, a);
}

/** Wahrheit aus der Gemeinschaft, die nach dem Kauf gilt. */
function wahr(a: Angebot): number {
  const eigen = hausgeld(wegVorKauf(a, SEED, monat(a)))
    .filter((p) => uebersetze(p.position).ziel === 'EIGENTUEMER')
    .reduce((x, p) => x + p.anteilCent, 0);
  return a.wahr.istMieteCent - eigen;
}

const abstand = (f: (a: Angebot) => AngebotsWissen) =>
  ANGEBOTE.reduce((n, a) => n + Math.abs(erwartet(a, f(a)) - wahr(a)), 0) / ANGEBOTE.length;

describe('INV-40: Lesen lohnt sich', () => {
  it('selbst gelesen ist genauer als die Checkliste, beide genauer als das Exposé', () => {
    expect(ANGEBOTE).toHaveLength(3_000);
    const eigen = abstand(selbst);
    const liste = abstand((a) => stapelNachCheckliste(geliefert(a), a, SEED, monat(a)).wissen);
    const expose = abstand(geliefert);
    // Beim Lesen: 0 €, nach der Checkliste rund 12 €, nach dem Exposé rund 45 € im Monat daneben.
    expect(eigen).toBeLessThan(liste / 2);
    expect(liste).toBeLessThan(expose);
  });
});
