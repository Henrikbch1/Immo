/**
 * Größe des fertigen Builds gegen feste Grenzen (ZQ2 T4, ohne neue Abhängigkeit): was der erste Aufruf lädt, gezählt in gzip.
 * „Einstieg“ ist das Skript aus `index.html` samt allem, was es fest einbindet. „Bis zum Cockpit“ zählt dazu, was die Seite im
 * Spiel nachlädt. Aufruf nach `pnpm build`: `pnpm groesse` (Exit 1 bei Überschreitung), mit `--liste` samt größten Dateien.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const DIST = join(dirname(fileURLToPath(import.meta.url)), '../apps/web/dist');
const ASSETS = join(DIST, 'assets');
/** Grenzen in KB gzip. Heben nur mit Begründung im Commit. */
const GRENZE = { einstieg: 180, cockpit: 480 };

if (!existsSync(join(DIST, 'index.html'))) {
  console.error('Kein Build gefunden. Erst „pnpm build“ ausführen.');
  process.exit(1);
}

const dateien = readdirSync(ASSETS).filter((f) => f.endsWith('.js'));
const gzip = new Map();
const kb = (f) => {
  if (!gzip.has(f)) gzip.set(f, gzipSync(readFileSync(join(ASSETS, f))).length / 1024);
  return gzip.get(f);
};
/** Fest eingebundene Dateien: `import … from "./x.js"`, `import "./x.js"`, `export … from "./x.js"`. */
const feste = (f) => {
  const text = readFileSync(join(ASSETS, f), 'utf8');
  return [...text.matchAll(/(?:from|import)\s*["']\.\/([\w.-]+\.js)["']/g)].map((m) => m[1]);
};
const huelle = (start) => {
  const alle = new Set();
  const offen = [...start];
  while (offen.length > 0) {
    const f = offen.pop();
    if (alle.has(f) || !dateien.includes(f)) continue;
    alle.add(f);
    offen.push(...feste(f));
  }
  return alle;
};
const summe = (menge) => [...menge].reduce((n, f) => n + kb(f), 0);

const html = readFileSync(join(DIST, 'index.html'), 'utf8');
const einstieg = huelle([...html.matchAll(/assets\/([\w.-]+\.js)/g)].map((m) => m[1]));
const cockpitDateien = dateien.filter((f) => /^(Cockpit|app|kern|spielLaden)-/.test(f));
const cockpit = new Set([...einstieg, ...huelle(cockpitDateien)]);

const zeilen = [
  ['Einstieg', summe(einstieg), GRENZE.einstieg],
  ['Bis zum Cockpit', summe(cockpit), GRENZE.cockpit],
];
let zuGross = cockpitDateien.length === 0;
if (zuGross) console.error('Die Datei der Cockpit-Seite fehlt im Build, die Messung stimmt nicht mehr.');
for (const [name, ist, grenze] of zeilen) {
  const ok = ist <= grenze;
  if (!ok) zuGross = true;
  console.log(`${ok ? 'ok' : 'ZU GROSS'}  ${name}: ${ist.toFixed(0)} KB gzip (Grenze ${grenze} KB)`);
}
if (process.argv.includes('--liste')) {
  for (const f of [...cockpit].sort((a, b) => kb(b) - kb(a)).slice(0, 15))
    console.log(`  ${kb(f).toFixed(1).padStart(6)} KB  ${f}${einstieg.has(f) ? '' : '  (nachgeladen)'}`);
}
process.exit(zuGross ? 1 : 0);
