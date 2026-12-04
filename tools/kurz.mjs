// Führt ein pnpm-Skript aus und gibt nur das Nötige aus (Kontext sparen in Claude-Sitzungen).
// Volles Log: .logs/<skript>.log. Grün: Zusammenfassung. Rot: Fehlerzeilen und die letzten 30 Zeilen.
// Aufruf: node tools/kurz.mjs verify | e2e | test
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';

const skript = process.argv[2];
if (!skript) {
  console.error('Aufruf: node tools/kurz.mjs <pnpm-skript>');
  process.exit(2);
}
const lauf = spawnSync('pnpm', ['-s', skript], { encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
const log = `${lauf.stdout ?? ''}${lauf.stderr ?? ''}`;
mkdirSync('.logs', { recursive: true });
const datei = `.logs/${skript}.log`;
writeFileSync(datei, log);
const zeilen = log.split('\n');
const ok = lauf.status === 0;
if (ok) {
  const wichtig =
    /Test Files|Tests\s+\d|\d+ passed|\d+ failed|\d+ flaky|Found \d+ (warning|error)|Determinismus|index-.*\.js.*gzip/;
  for (const z of zeilen.filter((z) => wichtig.test(z))) console.log(z.trim());
  console.log(`${skript}: grün (volles Log ${datei})`);
} else {
  const fehler = zeilen.filter((z) => /×|✗|FAIL|error TS|Error:|failed/.test(z)).slice(0, 30);
  console.log([...fehler, '…', ...zeilen.slice(-30)].join('\n'));
  console.log(`${skript}: ROT, Exit ${lauf.status} (volles Log ${datei})`);
}
process.exit(lauf.status ?? 1);
