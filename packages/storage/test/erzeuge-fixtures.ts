/**
 * Erzeugt die Fixtures v1 bis v4 (Spielstand-Datei im JSON-Klartext, unkomprimiert). Aufruf nur bei bewusstem Neuanlegen:
 *   node --experimental-strip-types packages/storage/test/erzeuge-fixtures.ts
 * v1 bis v3 wickeln die unveränderten Snapshots aus `sim-core/src/speichern/fixtures` in die Hülle; v4 ist ein
 * frisch gespielter Stand (Schema 4) mit Start-Keyframe und Monatsanfang.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { mitKeyframe, neuesSpiel, weiter } from '@immo/sim-core';
import { baueEnvelope, pruefsummeVon, SAVE_FORMAT } from '../src/schema.ts';

const aus = new URL('./fixtures/saves/', import.meta.url);
const quelle = (n: number) =>
  JSON.parse(
    readFileSync(
      new URL(`../../sim-core/src/speichern/fixtures/spielstand-v${n}.json`, import.meta.url),
      'utf8',
    ),
  );

for (const n of [1, 2, 3]) {
  const snapshot = quelle(n);
  const rest = {
    format: SAVE_FORMAT,
    schemaVersion: n,
    rulesVersion: snapshot.meta.rulesVersion as string,
    dataVersion: (snapshot.meta.weltHash as string | null | undefined) ?? '',
    appVersion: '0.0.0-fixture',
    seed: snapshot.meta.seed as string,
    snapshot,
    keyframes: [],
  };
  writeFileSync(
    new URL(`v${n}.json`, aus),
    `${JSON.stringify({ ...rest, checksum: pruefsummeVon(rest) })}\n`,
  );
}

let s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff' });
const keyframes = mitKeyframe([], s);
let anfang = s;
for (let i = 0; i < 3; i++) {
  anfang = s;
  s = weiter(s, { typ: 'MONAT' }).stand;
}
writeFileSync(
  new URL('v4.json', aus),
  `${JSON.stringify(baueEnvelope({ stand: s, keyframes, monatsanfang: anfang, appVersion: '0.0.0-fixture' }))}\n`,
);
