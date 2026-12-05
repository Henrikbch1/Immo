/** Reiter und Suchparameter der Finanzen (S-27, S-28). Eigene Datei, damit der Router sie ohne die Seite lädt. */
export const FINANZEN_REITER = [
  { id: 'liquiditaet', titel: 'Liquidität' },
  { id: 'kredite', titel: 'Kredite' },
  { id: 'werkzeuge', titel: 'Werkzeuge' },
] as const;
export type FinanzenReiter = (typeof FINANZEN_REITER)[number]['id'];

export interface FinanzenSuche {
  reiter?: FinanzenReiter;
}

export function finanzenSucheAus(s: Record<string, unknown>): FinanzenSuche {
  const r = FINANZEN_REITER.find((x) => x.id === s.reiter);
  return r ? { reiter: r.id } : {};
}
