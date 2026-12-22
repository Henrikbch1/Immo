import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SRC = join(import.meta.dirname, '..');
/** Die Fußzeile nennt den Stand des Builds, dort gehört die Sprintnummer hin. */
const ERLAUBT = ['shell/Fusszeile.tsx', 'sprint.ts', 'buildinfo.ts'];

describe('Texte der Oberfläche', () => {
  it('versprechen keine Sprints, Phasen oder Fertigstellungen (U-02)', () => {
    const funde: string[] = [];
    for (const datei of readdirSync(SRC, { recursive: true, encoding: 'utf8' })) {
      if (!/\.tsx?$/.test(datei) || /\.test\.tsx?$/.test(datei) || ERLAUBT.includes(datei)) continue;
      const ohneKommentare = readFileSync(join(SRC, datei), 'utf8')
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|\s)\/\/.*$/gm, '');
      for (const m of ohneKommentare.matchAll(/.*(\bSprint\b|\bPhase P\d|Lernbereich fertig ist).*/g))
        funde.push(`${datei}: ${m[0].trim()}`);
    }
    expect(funde).toEqual([]);
  });
});
