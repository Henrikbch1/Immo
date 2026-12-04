/**
 * Rückkehr aus dem Exposé in den Markt (AK-S11-2): Scrollposition und zuletzt geöffnete Karte werden beim Öffnen
 * gemerkt und beim Zurückkehren wiederhergestellt (Fokus auf die Karte). Nur in der Browsersitzung.
 */
const SCHLUESSEL = 'immo.markt.rueckkehr';

export interface MarktPosition {
  id: string;
  y: number;
}

function speicher(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function merkeMarktPosition(id: string): void {
  speicher()?.setItem(SCHLUESSEL, JSON.stringify({ id, y: window.scrollY } satisfies MarktPosition));
}

export function holeMarktPosition(): MarktPosition | null {
  const roh = speicher()?.getItem(SCHLUESSEL);
  if (!roh) return null;
  try {
    const p = JSON.parse(roh) as Partial<MarktPosition>;
    return typeof p.id === 'string' && typeof p.y === 'number' ? { id: p.id, y: p.y } : null;
  } catch {
    return null;
  }
}

export function loescheMarktPosition(): void {
  speicher()?.removeItem(SCHLUESSEL);
}
