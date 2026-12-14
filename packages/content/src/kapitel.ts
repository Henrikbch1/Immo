/** Die Kapitel des Lernpfads (`daten/kapitel/*.json`), geprüft gegen Schema und Linter. */
import { SZENARIEN } from '@immo/data';
import k1 from '../daten/kapitel/k1.json' with { type: 'json' };
import k2 from '../daten/kapitel/k2.json' with { type: 'json' };
import k3 from '../daten/kapitel/k3.json' with { type: 'json' };
import k4 from '../daten/kapitel/k4.json' with { type: 'json' };
import k5 from '../daten/kapitel/k5.json' with { type: 'json' };
import { ladeKapitel } from './lader.ts';
import type { Kapitel } from './schema/kapitel.ts';

export const KAPITEL: readonly Kapitel[] = ladeKapitel(
  [k1, k2, k3, k4, k5],
  new Set(SZENARIEN.map((s) => s.id)),
);

export function kapitelPerId(id: string): Kapitel | undefined {
  return KAPITEL.find((k) => k.id === id);
}
