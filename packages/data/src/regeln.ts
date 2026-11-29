import type { Regel } from './schema.ts';

export interface RegelFilter {
  thema?: string;
  /** Regel gilt, wenn ihr Geltungsbereich Bund ist, das Land passt oder die Region passt. */
  landId?: string;
  regionId?: string;
}

/** Regeln, die am Stichtag (ISO-Datum) gelten: gueltig_ab <= Stichtag <= gueltig_bis (Ende inklusive, offen wenn fehlt). */
export function regelnGueltigAm(
  regeln: readonly Regel[],
  stichtag: string,
  filter: RegelFilter = {},
): Regel[] {
  return regeln.filter((r) => {
    if (r.gueltig_ab > stichtag) return false;
    if (r.gueltig_bis !== undefined && r.gueltig_bis < stichtag) return false;
    if (filter.thema !== undefined && r.thema !== filter.thema) return false;
    const g = r.geltungsbereich;
    if (g.ebene === 'bund') return true;
    if (g.ebene === 'land') return filter.landId === undefined || g.id === filter.landId;
    return filter.regionId === undefined || g.id === filter.regionId;
  });
}
