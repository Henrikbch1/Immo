/**
 * Kalibrierung des Marktmodells (02 §2.1, §4.5): `pnpm calibrate-makro <reihe.json>`.
 * Die Datei enthält eine Monatsreihe als JSON-Array von Zahlen in Basispunkten (zum Beispiel den Hypothekenzins). Ausgabe: κ, μ, σ
 * als ABGELEITET mit Rechenweg und Hash der Reihe. Ohne Datei oder bei zu kurzer Reihe gibt es einen Leerzustand mit Grund, Exit 0:
 * das Datenpaket hat noch keine Zeitreihen, der Backtest nach 02 §4.5 steht aus (Z19).
 */
import { readFileSync } from 'node:fs';
import { schaetzeAr1 } from '../../packages/sim-core/src/index.ts';

const datei = process.argv[2];
if (!datei) {
  console.log('Keine Reihe angegeben. Aufruf: pnpm calibrate-makro <reihe.json>');
  console.log('Das Datenpaket enthält noch keine Zeitreihen. Backtest ausstehend, Z19.');
  process.exit(0);
}
const reihe: unknown = JSON.parse(readFileSync(datei, 'utf8'));
if (!Array.isArray(reihe) || reihe.some((x) => typeof x !== 'number')) {
  console.error('Die Datei muss ein JSON-Array von Zahlen enthalten.');
  process.exit(2);
}
const r = schaetzeAr1(reihe as number[]);
if (!r.ok) {
  console.log(`Leerzustand: ${r.grund}`);
  process.exit(0);
}
const s = r.schaetzung;
console.log(
  `κ = ${s.kappaBp} bp je Monat, μ = ${s.mu.toFixed(1)}, σ = ${s.sigma.toFixed(1)} (${s.n} Übergänge)`,
);
console.log(`Status ${s.status}. ${s.rechenweg}`);
console.log(`Hash der Reihe: ${s.reihenHash}`);
