/** Node-seitig: liest spiel-export/<version>/ von der Platte und validiert. */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { baueDatenpaket, type Datenpaket, type RohExport } from './paket.ts';

const lies = (pfad: string): unknown => JSON.parse(readFileSync(pfad, 'utf8'));

export function ladeExport(verzeichnis: string): Datenpaket {
  const dir = resolve(verzeichnis);
  const zeitDir = join(dir, 'zeitreihen');
  const zeitreihen = existsSync(zeitDir)
    ? readdirSync(zeitDir)
        .filter((n) => n.endsWith('.json'))
        .sort()
        .map((n) => lies(join(zeitDir, n)))
    : [];
  const roh: RohExport = {
    manifest: lies(join(dir, 'manifest.json')),
    quellen: lies(join(dir, 'quellen.json')),
    regionen: lies(join(dir, 'regionen.json')),
    kennzahlen: lies(join(dir, 'kennzahlen.json')),
    regeln: lies(join(dir, 'regeln.json')),
    parameter: lies(join(dir, 'parameter.json')),
    zeitreihen,
    glossar: lies(join(dir, 'glossar.json')),
  };
  return baueDatenpaket(basename(dir), roh);
}
