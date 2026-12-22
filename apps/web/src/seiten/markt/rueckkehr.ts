/**
 * Rückkehr aus dem Exposé in den Markt (AK-S11-2): Scrollposition und zuletzt geöffnete Karte werden beim Öffnen
 * gemerkt und beim Zurückkehren wiederhergestellt (Fokus auf die Karte). Nur in der Browsersitzung.
 */
const SCHLUESSEL = 'immo.markt.rueckkehr';

export interface MarktPosition {
  id: string;
  y: number;
  /** So viele Karten waren offen (Liste in Portionen). */
  offen?: number;
}

function speicher(): Storage | null {
  try {
    return typeof sessionStorage === 'undefined' ? null : sessionStorage;
  } catch {
    return null;
  }
}

export function merkeMarktPosition(id: string, offen?: number): void {
  const pos: MarktPosition = { id, y: window.scrollY, ...(offen !== undefined ? { offen } : {}) };
  speicher()?.setItem(SCHLUESSEL, JSON.stringify(pos));
}

export function holeMarktPosition(): MarktPosition | null {
  const roh = speicher()?.getItem(SCHLUESSEL);
  if (!roh) return null;
  try {
    const p = JSON.parse(roh) as Partial<MarktPosition>;
    if (typeof p.id !== 'string' || typeof p.y !== 'number') return null;
    return { id: p.id, y: p.y, ...(Number.isInteger(p.offen) ? { offen: p.offen as number } : {}) };
  } catch {
    return null;
  }
}

export function loescheMarktPosition(): void {
  speicher()?.removeItem(SCHLUESSEL);
}
