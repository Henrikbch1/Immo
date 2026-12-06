/** Reiter des Objekt-Details (03 S-21). Der Reiter steht in der URL; je Objekt merkt sich der Browser den letzten (AK-S21-4). */
export const REITER = [
  { id: 'ueberblick', titel: 'Überblick' },
  { id: 'einheiten', titel: 'Einheiten und Mieter' },
  { id: 'finanzierung', titel: 'Finanzierung' },
  { id: 'kosten', titel: 'Kosten und Instandhaltung', ab: 'Z11' },
  { id: 'steuern', titel: 'Steuern', ab: 'Z12' },
  { id: 'wert', titel: 'Wertentwicklung', ab: 'Z12' },
  { id: 'dokumente', titel: 'Dokumente', ab: 'Z13' },
  { id: 'chronik', titel: 'Chronik', ab: 'Z13' },
] as const;

export type ReiterId = (typeof REITER)[number]['id'];

export interface BestandSuche {
  reiter?: ReiterId;
}

export function istReiter(x: unknown): x is ReiterId {
  return typeof x === 'string' && REITER.some((r) => r.id === x);
}

export function bestandSucheAus(s: Record<string, unknown>): BestandSuche {
  return istReiter(s.reiter) ? { reiter: s.reiter } : {};
}

const SCHLUESSEL = 'immo.bestand.reiter';

type Speicher = Pick<Storage, 'getItem' | 'setItem'>;

function speicher(): Speicher | null {
  try {
    return globalThis.localStorage ?? null;
  } catch {
    return null;
  }
}

function lies(s: Speicher): Record<string, ReiterId> {
  try {
    const roh = JSON.parse(s.getItem(SCHLUESSEL) ?? '{}') as Record<string, unknown>;
    return Object.fromEntries(Object.entries(roh).filter(([, v]) => istReiter(v))) as Record<
      string,
      ReiterId
    >;
  } catch {
    return {};
  }
}

/** Letzter Reiter dieses Objekts, sonst „Überblick“. */
export function letzterReiter(objektId: string, s: Speicher | null = speicher()): ReiterId {
  return (s ? lies(s)[objektId] : undefined) ?? 'ueberblick';
}

export function merkeReiter(objektId: string, reiter: ReiterId, s: Speicher | null = speicher()): void {
  if (!s) return;
  try {
    s.setItem(SCHLUESSEL, JSON.stringify({ ...lies(s), [objektId]: reiter }));
  } catch {
    // Speicher voll oder gesperrt: der Reiter steht trotzdem in der URL.
  }
}
