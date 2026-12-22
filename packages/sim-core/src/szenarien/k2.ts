/**
 * Onboarding-Szenario K2 „Die erste Wohnung“ (03 §3.8): ein normales Spiel mit festem Seed, Profil S1 und der höchsten
 * Hilfestufe. Seit Z18 beschreibt `packages/data/szenarien/k2.json` den Start; hier bleiben nur die Kennungen, an denen die
 * Oberfläche das geführte Spiel erkennt (der feste Seed sorgt dafür, dass der Markt in Bremen in jedem K2-Spiel gleich beginnt).
 */

/** DESIGN: fester Seed des K2-Szenarios (128 Bit, hex). Muss mit `seedFix` in `szenarien/k2.json` übereinstimmen. */
export const K2_SEED = 'c2c2c2c200000000000000000000012d';

/** ID des Szenarios K2 in `@immo/data`. */
export const K2_SZENARIO = 'k2-erste-wohnung';
