/** Schnellfilter der Einheitentabelle (S-39); eigene Datei, damit der Router den Rechenkern nicht lädt. */
export const FILTER = [
  { id: 'alle', titel: 'Alle' },
  { id: 'erhoehung', titel: 'Erhöhung jetzt möglich' },
  { id: 'rueckstand', titel: 'Rückstand' },
  { id: 'leer', titel: 'Leer' },
] as const;

export type EinheitenFilter = (typeof FILTER)[number]['id'];

export function filterAus(s: Record<string, unknown>): { filter?: EinheitenFilter } {
  const f = s.filter;
  return typeof f === 'string' && f !== 'alle' && FILTER.some((x) => x.id === f)
    ? { filter: f as EinheitenFilter }
    : {};
}
