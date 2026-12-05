import type { Bildschirm } from './skript.ts';

/** Ordnet einen Pfad (Hash-Route ohne `#`) dem Bildschirm des Skripts zu; `null`, wenn dort kein Hinweis vorgesehen ist. */
export function bildschirmVon(pfad: string): Bildschirm | null {
  if (pfad === '/') return 'start';
  const m = /^\/spiel\/[^/]+\/([^/]+)(?:\/(.*))?$/.exec(pfad);
  if (!m) return null;
  const [, bereich, rest] = m;
  switch (bereich) {
    case 'cockpit':
      return 'cockpit';
    case 'post':
      return 'posteingang';
    case 'markt':
      if (rest?.startsWith('kaeufe')) return 'kauf';
      if (rest?.endsWith('/muster')) return 'muster';
      return 'markt';
    case 'bestand':
      return 'bestand';
    case 'bericht':
      return 'bericht';
    case 'finanzen':
      return null;
    default:
      return null;
  }
}
