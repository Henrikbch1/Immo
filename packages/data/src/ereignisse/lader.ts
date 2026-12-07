/**
 * Lader des Ereigniskatalogs (Z11 T4): validiert rohes JSON gegen das Schema, prüft es mit dem Linter und liefert
 * typisierte Einträge in fester Reihenfolge (nach ID sortiert, damit der Katalog-Hash und die Prüfreihenfolge der
 * Auslöser deterministisch sind, 02 §2.15).
 */

import { type LintKontext, lintKatalog } from './linter.ts';
import { type Ereignis, KatalogDatei } from './schema.ts';

export class KatalogFehler extends Error {
  readonly meldungen: string[];
  constructor(meldungen: string[]) {
    super(`Ereigniskatalog verletzt den Vertrag:\n${meldungen.join('\n')}`);
    this.name = 'KatalogFehler';
    this.meldungen = meldungen;
  }
}

/** Sortiert nach ID mit Ordnungsvergleich ohne Locale (stabil auf jeder Plattform). */
export function sortiereKatalog(katalog: readonly Ereignis[]): Ereignis[] {
  return [...katalog].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** Ein Katalog aus mehreren Dateien: Schema, dann Linter. Wirft `KatalogFehler` mit allen Meldungen. */
export function ladeKatalog(dateien: readonly unknown[], ctx: LintKontext): Ereignis[] {
  const meldungen: string[] = [];
  const eintraege: Ereignis[] = [];
  dateien.forEach((roh, i) => {
    const r = KatalogDatei.safeParse(roh);
    if (r.success) eintraege.push(...r.data);
    else
      for (const x of r.error.issues) {
        const id = typeof x.path[0] === 'number' ? (roh as { id?: string }[])[x.path[0]]?.id : undefined;
        meldungen.push(`datei[${i}]${id ? ` ${id}` : ''}/${x.path.slice(1).join('.')}: ${x.message}`);
      }
  });
  if (meldungen.length > 0) throw new KatalogFehler(meldungen);
  meldungen.push(...lintKatalog(eintraege, ctx));
  if (meldungen.length > 0) throw new KatalogFehler(meldungen);
  return sortiereKatalog(eintraege);
}
