/**
 * Onboarding-Szenario K2 „Die erste Wohnung“ (03 §3.8): ein normales Spiel mit festem Seed, Profil S1 und der
 * höchsten Hilfestufe. Kein eigener Modus, keine eigenen Regeln: derselbe Kern, dieselben Screens. Der feste Seed
 * sorgt dafür, dass der Markt in Bremen in jedem K2-Spiel dieselben ersten Angebote zeigt (Musterprüfung mit echten Werten).
 */
import type { NeuesSpielEingabe } from '../befehle/neuesSpiel.ts';
import type { Welt } from '../welt/typen.ts';

/** DESIGN: fester Seed des K2-Szenarios (128 Bit, hex). */
export const K2_SEED = 'c2c2c2c2000000000000000000000102';

export function szenarioK2(welt?: Welt): NeuesSpielEingabe {
  return { profilId: 'S1', seed: K2_SEED, hilfestufe: 1, ...(welt ? { welt } : {}) };
}
