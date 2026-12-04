/**
 * Merkliste (03 S-16): Angebote mit Stern, Preis beim Merken und eigener Notiz. Reine Funktionen auf dem Spielstand;
 * die Befehle `merken`, `entmerken` und `merkNotiz` (befehle.ts) rufen sie auf. Ein gemerktes Angebot bleibt im
 * Zustand, auch wenn es weggekauft oder zurückgezogen wird (nur sein Status ändert sich, `angebote/engine.ts`).
 */
import type { Fehler } from '../befehle/befehle.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

/** Längste Notiz in Zeichen (Eingabegrenze der Oberfläche, keine Fachzahl). */
export const NOTIZ_MAX = 500;

export function istGemerkt(s: Pick<Spielstand, 'merkliste'>, angebotId: string): boolean {
  return Object.hasOwn(s.merkliste, angebotId);
}

/** Gemerkte Angebote, sortiert nach Id (stabil). */
export function gemerkteIds(s: Pick<Spielstand, 'merkliste'>): string[] {
  return Object.keys(s.merkliste).sort();
}

export function merkFehler(
  s: Spielstand,
  typ: 'merken' | 'entmerken' | 'merkNotiz',
  angebotId: string,
  notiz?: string,
): Fehler | null {
  if (typ === 'merken') {
    if (!Object.hasOwn(s.angebote, angebotId)) return { code: 'ANGEBOT_UNBEKANNT', params: { angebotId } };
    if (istGemerkt(s, angebotId)) return { code: 'BEREITS_GEMERKT', params: { angebotId } };
    return null;
  }
  if (!istGemerkt(s, angebotId)) return { code: 'NICHT_GEMERKT', params: { angebotId } };
  if (typ === 'merkNotiz' && (notiz ?? '').length > NOTIZ_MAX) {
    return { code: 'NOTIZ_ZU_LANG', params: { max: NOTIZ_MAX, laenge: (notiz ?? '').length } };
  }
  return null;
}

export function merke(s: Spielstand, angebotId: string): Spielstand {
  const a = s.angebote[angebotId];
  if (!a) throw new RangeError(`Angebot unbekannt: ${angebotId}`);
  return {
    ...s,
    merkliste: { ...s.merkliste, [angebotId]: { seit: s.uhr.monat, preisBeimMerkenCent: a.preisCent } },
  };
}

export function entmerke(s: Spielstand, angebotId: string): Spielstand {
  const { [angebotId]: _entfernt, ...rest } = s.merkliste;
  return { ...s, merkliste: rest };
}

/** Leerer Text entfernt die Notiz. */
export function setzeNotiz(s: Spielstand, angebotId: string, text: string): Spielstand {
  const alt = s.merkliste[angebotId];
  if (!alt) throw new RangeError(`Nicht gemerkt: ${angebotId}`);
  const { notiz: _alt, ...ohne } = alt;
  const neu = text.trim() === '' ? ohne : { ...ohne, notiz: text.trim() };
  return { ...s, merkliste: { ...s.merkliste, [angebotId]: neu } };
}
