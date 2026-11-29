// Aufruf: node packages/geo/build.ts <ordner-vg250-ew_ebenen_1231> [ausgabe-wurzel]
// Erzeugt karte.topo.json (Länder, Kreise), gebiete.json und index.json aus dem BKG-Shapefile VG250-EW.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import * as shapefile from 'shapefile';
import { quantize } from 'topojson-client';
import { topology } from 'topojson-server';
import { presimplify, simplify } from 'topojson-simplify';

const VERSION = 'vg250ew-2025-12-31';
const STAND = '2025-12-31';
const MAX_GZIP_KARTE = 300_000;
/** Mindestfläche (m², planar UTM32) eines Dreiecks, damit ein Stützpunkt bleibt. */
const MIN_GEWICHT = Number(process.env.GEO_MIN_GEWICHT ?? 150_000);
const QUANTISIERUNG = Number(process.env.GEO_QUANT ?? 100_000);
const VERBAND_BEZ = new Set([
  'Samtgemeinde',
  'Amt',
  'Verbandsgemeinde',
  'Verwaltungsgemeinschaft',
  'Verwaltungsverband',
]);
const ERWARTET: Record<string, number> = { L: 16, K: 400, V: 1165, G: 10949 };

const [ordner, out = new URL('../../apps/web/public/geo', import.meta.url).pathname] = process.argv.slice(2);
if (!ordner) {
  console.error('Aufruf: node packages/geo/build.ts <ordner-vg250-ew_ebenen_1231> [ausgabe-wurzel]');
  process.exit(1);
}
const eingabe: string = ordner;

type Props = Record<string, string | number | null>;
interface Feat {
  geometry: unknown;
  properties: Props;
}

async function lies(ebene: string): Promise<Feat[]> {
  const src = await shapefile.open(join(eingabe, `VG250_${ebene}.shp`), join(eingabe, `VG250_${ebene}.dbf`), {
    encoding: 'utf-8',
  });
  const res: Feat[] = [];
  for (let r = await src.read(); !r.done; r = await src.read()) {
    const f = r.value as unknown as Feat;
    if (String(f.properties.GF) === '4') res.push(f);
  }
  return res;
}

/** Katasterfläche km² mit 2 Nachkommastellen -> Hektar ohne Fließkomma (Ziffern ohne Punkt). */
function flaecheHa(kfl: unknown): number {
  const s = Number(kfl).toFixed(2);
  return Number.parseInt(s.replace('.', ''), 10);
}

const lan = await lies('LAN');
const krs = await lies('KRS');
const vwg = await lies('VWG');
const gem = await lies('GEM');

// Gebietsliste
const verbaende = vwg.filter((f) => VERBAND_BEZ.has(String(f.properties.BEZ)));
const verbandIds = new Set(verbaende.map((f) => String(f.properties.ARS)));
type Zeile = [string, string, string, string, string | null, number, number];
const zeilen: Zeile[] = [];
const zeile = (f: Feat, ebene: string, parent: string | null): void => {
  const p = f.properties;
  zeilen.push([String(p.ARS), String(p.GEN), ebene, String(p.BEZ), parent, Number(p.EWZ), flaecheHa(p.KFL)]);
};
for (const f of lan) zeile(f, 'L', null);
for (const f of krs) zeile(f, 'K', String(f.properties.ARS).slice(0, 2));
for (const f of verbaende) zeile(f, 'V', String(f.properties.ARS).slice(0, 5));
for (const f of gem) {
  const ars = String(f.properties.ARS);
  const v = ars.slice(0, 9);
  zeile(f, 'G', verbandIds.has(v) ? v : ars.slice(0, 5));
}
zeilen.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));

const zaehl: Record<string, number> = { L: 0, K: 0, V: 0, G: 0 };
for (const z of zeilen) zaehl[z[2]] = (zaehl[z[2]] ?? 0) + 1;
for (const [k, n] of Object.entries(ERWARTET)) {
  if (zaehl[k] !== n) throw new Error(`Anzahl Ebene ${k}: ${zaehl[k]}, erwartet ${n}`);
}
const arsSet = new Set(zeilen.map((z) => z[0]));
if (arsSet.size !== zeilen.length) throw new Error('ARS nicht eindeutig');
for (const z of zeilen)
  if (z[4] !== null && !arsSet.has(z[4])) throw new Error(`Elter fehlt: ${z[0]} -> ${z[4]}`);

// Karte
const sammlung = (fs: Feat[]) => ({
  type: 'FeatureCollection',
  features: fs.map((f) => ({
    type: 'Feature',
    id: String(f.properties.ARS),
    properties: { ars: String(f.properties.ARS), name: String(f.properties.GEN) },
    geometry: f.geometry,
  })),
});
// biome-ignore lint/suspicious/noExplicitAny: topojson-Typen verlangen GeoJSON-Objekte, hier ungetypt aus shapefile
let topo: any = topology({ laender: sammlung(lan), kreise: sammlung(krs) } as any);
topo = presimplify(topo);
topo = simplify(topo, MIN_GEWICHT);
topo = quantize(topo, QUANTISIERUNG);

const dir = join(out, VERSION);
mkdirSync(dir, { recursive: true });
const topoJson = JSON.stringify(topo);
const topoGz = gzipSync(topoJson, { level: 9 }).byteLength;
if (topoGz >= MAX_GZIP_KARTE)
  throw new Error(`karte.topo.json ${topoGz} Byte gzip, Grenze ${MAX_GZIP_KARTE}`);
writeFileSync(join(dir, 'karte.topo.json'), topoJson);

const gebJson = JSON.stringify({
  version: VERSION,
  stand: STAND,
  felder: ['ars', 'name', 'ebene', 'bez', 'parent', 'einwohner', 'flaecheHa'],
  zeilen,
});
writeFileSync(join(dir, 'gebiete.json'), gebJson);
writeFileSync(join(out, 'index.json'), `${JSON.stringify({ version: VERSION })}\n`);

const gz = (s: string) => gzipSync(s, { level: 9 }).byteLength;
console.log(`Anzahlen: ${JSON.stringify(zaehl)} (${zeilen.length})`);
console.log(`karte.topo.json: ${Buffer.byteLength(topoJson)} Byte raw, ${topoGz} Byte gzip`);
console.log(`gebiete.json: ${Buffer.byteLength(gebJson)} Byte raw, ${gz(gebJson)} Byte gzip`);
