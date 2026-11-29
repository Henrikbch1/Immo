/** Build: spiel-export/<version>/ -> <out>/<version>/datenpaket.json(.gz) mit Groessenpruefung (< 1 MB gzip). */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { ladeExport } from './lader.ts';

export const MAX_GZIP_BYTES = 1_000_000;

export interface BauErgebnis {
  verzeichnis: string;
  jsonBytes: number;
  gzipBytes: number;
}

export function bauePaketNachVerzeichnis(exportDir: string, outRoot: string): BauErgebnis {
  const paket = ladeExport(exportDir);
  const json = JSON.stringify(paket);
  const gz = gzipSync(json, { level: 9 });
  if (gz.byteLength >= MAX_GZIP_BYTES) {
    throw new Error(`Datenpaket ${gz.byteLength} Byte gzip, Grenze ${MAX_GZIP_BYTES}`);
  }
  const verzeichnis = join(outRoot, paket.version);
  mkdirSync(verzeichnis, { recursive: true });
  writeFileSync(join(verzeichnis, 'datenpaket.json'), json);
  writeFileSync(join(verzeichnis, 'datenpaket.json.gz'), gz);
  return { verzeichnis, jsonBytes: Buffer.byteLength(json), gzipBytes: gz.byteLength };
}
