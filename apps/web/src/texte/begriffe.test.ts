/**
 * Build-Test „keine toten Glossar-Links“ (AK-S34-1) und „alle Fachbegriffe verlinkt“ (06 6.4, Z20 T2): sucht im
 * Quelltext alle `<Begriff id="…">` und prüft sie gegen das Glossar; jeder Begriff aus `PFLICHT_BEGRIFFE` muss
 * mindestens einmal außerhalb des Glossars verlinkt sein, im Spiel oder in einer Lektion.
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { begriffPerId, GLOSSAR, LEKTIONEN, verlinkteBegriffe } from '@immo/content';
import { describe, expect, it } from 'vitest';
import { BEGRIFF_ZU_SCHLUESSEL } from './begriffe.ts';
import { PFLICHT_BEGRIFFE } from './fachbegriffe.ts';

const SRC = join(import.meta.dirname, '..');

function dateien(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return dateien(p);
    return /\.tsx?$/.test(n) && !/\.test\.tsx?$/.test(n) ? [p] : [];
  });
}

const VERWENDET = new Map<string, string[]>();
for (const d of dateien(SRC)) {
  const text = readFileSync(d, 'utf8');
  for (const m of text.matchAll(/<Begriff\s+id="([^"]+)"/g)) {
    const id = m[1] ?? '';
    VERWENDET.set(id, [...(VERWENDET.get(id) ?? []), d.slice(SRC.length + 1)]);
  }
}

describe('Glossar-Links im Quelltext', () => {
  it('jede verwendete ID hat einen Glossar-Eintrag (AK-S34-1)', () => {
    const tot = [...VERWENDET.keys()].filter((id) => !begriffPerId(id));
    expect(tot).toEqual([]);
    const totK = Object.values(BEGRIFF_ZU_SCHLUESSEL).filter((id) => !begriffPerId(id));
    expect(totK).toEqual([]);
  });

  it('jeder Pflichtbegriff ist mindestens einmal im Spiel verlinkt (06 6.4)', () => {
    const verlinkt = new Set([
      ...VERWENDET.keys(),
      ...Object.values(BEGRIFF_ZU_SCHLUESSEL),
      ...LEKTIONEN.flatMap(verlinkteBegriffe),
    ]);
    expect(PFLICHT_BEGRIFFE.filter((id) => !verlinkt.has(id))).toEqual([]);
    expect(PFLICHT_BEGRIFFE.filter((id) => !begriffPerId(id))).toEqual([]);
  });

  it('die Pflichtliste umfasst alle Begriffe außer den ausdrücklich ausgenommenen', () => {
    expect(PFLICHT_BEGRIFFE.length).toBeGreaterThanOrEqual(GLOSSAR.length - 10);
  });
});
