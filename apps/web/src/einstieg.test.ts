import { existsSync, readFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = dirname(fileURLToPath(import.meta.url));
/** Statische Importe mit Namen; `import type` fällt beim Bauen weg, `import()` ist genau der erlaubte Weg. */
const IMPORT = /^(?:import|export)\s+(?!type\b)(?:([^;'"]*?)\s+from\s+)?['"]([^'"]+)['"]/gm;

/** Alles, was mit `main.tsx` ohne weiteren Abruf ins Bündel kommt: eigene Dateien und je Paket die benutzten Namen. */
function einstieg(): { dateien: string[]; pakete: Map<string, Set<string>> } {
  const dateien = new Set<string>();
  const pakete = new Map<string, Set<string>>();
  const offen = [join(SRC, 'main.tsx')];
  while (offen.length > 0) {
    const datei = offen.pop() as string;
    if (dateien.has(datei) || !existsSync(datei)) continue;
    dateien.add(datei);
    for (const [, namen = '', ziel = ''] of readFileSync(datei, 'utf8').matchAll(IMPORT)) {
      if (/\.tsx?$/.test(ziel) && ziel.startsWith('.')) offen.push(join(dirname(datei), ziel));
      else if (!ziel.startsWith('.')) {
        const werte = (/\{([\s\S]*)\}/.exec(namen)?.[1] ?? '')
          .split(',')
          .map((n) => n.trim())
          .filter((n) => n !== '' && !n.startsWith('type '));
        const bisher = pakete.get(ziel) ?? new Set<string>();
        for (const w of werte) bisher.add(w);
        if (werte.length > 0) pakete.set(ziel, bisher);
      }
    }
  }
  return { dateien: [...dateien].map((d) => relative(SRC, d)), pakete };
}

describe('Einstieg bleibt klein (P-03)', () => {
  const e = einstieg();

  it('findet den Rahmen und die Startseite (sonst prüfte der Test nichts)', () => {
    expect(e.dateien).toEqual(
      expect.arrayContaining(['router.tsx', 'shell/AppShell.tsx', 'seiten/Start.tsx']),
    );
  });

  it('lädt Rechenkern, Welt, Speicher, Texte und Spielteile nicht statisch', () => {
    for (const schwer of [
      'spiel/maschine.ts',
      'spiel/store.ts',
      'spiel/welt.ts',
      'spiel/texte.ts',
      'texte/kennzahlen.ts',
      'shell/SpielTeile.tsx',
    ])
      expect(e.dateien).not.toContain(schwer);
    for (const paket of ['@immo/content', '@immo/data', '@immo/geo', '@immo/storage', 'zod', 'dexie'])
      expect([...e.pakete.keys()]).not.toContain(paket);
  });

  it('nimmt aus dem Kern nur, was ohne Parameter-Registry auskommt', () => {
    // Neue Namen nur, wenn ihr Modul in `sim-core` weder `parameter/parameter.ts` noch Engines importiert.
    const erlaubt = ['jahrVon', 'monatVon', 'monthIndex', 'offeneEntscheidungen', 'startMonat'];
    expect([...(e.pakete.get('@immo/sim-core') ?? [])].filter((n) => !erlaubt.includes(n))).toEqual([]);
  });
});
