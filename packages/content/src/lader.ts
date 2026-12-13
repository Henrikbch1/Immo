/** Lader der Kapitel: Schema, dann Linter. Wirft `KapitelFehler` mit allen Meldungen. */

import { lintKapitel } from './linter.ts';
import { Kapitel } from './schema/kapitel.ts';

export class KapitelFehler extends Error {
  readonly meldungen: string[];
  constructor(meldungen: string[]) {
    super(`Kapitel verletzen den Vertrag:\n${meldungen.join('\n')}`);
    this.name = 'KapitelFehler';
    this.meldungen = meldungen;
  }
}

/** Reihenfolge nach Nummer (K1, K2, … K10), nicht nach Text. */
function nummer(k: Kapitel): number {
  return Number(k.id.slice(1));
}

export function ladeKapitel(dateien: readonly unknown[], szenarioIds: ReadonlySet<string>): Kapitel[] {
  const meldungen: string[] = [];
  const kapitel: Kapitel[] = [];
  dateien.forEach((roh, i) => {
    const r = Kapitel.safeParse(roh);
    if (r.success) kapitel.push(r.data);
    else
      for (const x of r.error.issues)
        meldungen.push(
          `datei[${i}]${(roh as { id?: string })?.id ? ` ${(roh as { id: string }).id}` : ''}/${x.path.join('.')}: ${x.message}`,
        );
  });
  if (meldungen.length > 0) throw new KapitelFehler(meldungen);
  meldungen.push(...lintKapitel(kapitel, szenarioIds));
  if (meldungen.length > 0) throw new KapitelFehler(meldungen);
  return kapitel.sort((a, b) => nummer(a) - nummer(b));
}
