// Aufruf: node packages/data/build.ts <spiel-export/<version>> [ausgabe-wurzel]
import { bauePaketNachVerzeichnis } from './src/bauen.ts';

const [exportDir, out = new URL('../../apps/web/public/data', import.meta.url).pathname] =
  process.argv.slice(2);
if (!exportDir) {
  console.error('Aufruf: node packages/data/build.ts <spiel-export/<version>> [ausgabe-wurzel]');
  process.exit(1);
}
const r = bauePaketNachVerzeichnis(exportDir, out);
console.log(`Datenpaket: ${r.verzeichnis} (${r.jsonBytes} Byte, ${r.gzipBytes} Byte gzip)`);
