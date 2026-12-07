/**
 * Folgenvorschau der Massenaktionen (S-20): Was passiert, bevor du es tust. Die Prüfung der Mieterhöhung ist eine
 * reine Auskunft (der Assistent je Einheit führt sie aus); „Verwaltung beauftragen“ zeigt Honorar und AP je Objekt.
 */
import {
  delegationOrNull,
  honorarMonatCent,
  type Rolle,
  type Spielstand,
  vergleich,
  type Welt,
} from '@immo/sim-core';
import { zeilen } from '../einheiten/ansicht.ts';

export interface ErhoehungVorschau {
  /** Einheiten der Auswahl, für die jetzt eine Erhöhung zulässig ist. */
  einheiten: number;
  /** Davon Objekte. */
  objekte: number;
  potenzialCent: number;
}

export function erhoehungVorschau(
  s: Spielstand,
  welt: Welt,
  ausgewaehlt: ReadonlySet<string>,
): ErhoehungVorschau {
  const treffer = zeilen(s, welt).filter((z) => ausgewaehlt.has(z.objektId) && z.erhoehung.jetzt);
  return {
    einheiten: treffer.length,
    objekte: new Set(treffer.map((z) => z.objektId)).size,
    potenzialCent: treffer.reduce((a, z) => a + Math.max(0, z.erhoehung.potenzialCent ?? 0), 0),
  };
}

export interface VerwaltungVorschau {
  /** Objekte, die die Rolle noch nicht haben und beauftragt würden. */
  objekte: readonly string[];
  /** Schon so beauftragte Objekte (bleiben unverändert). */
  schonBeauftragt: number;
  honorarCent: number;
  apFreiDelta: number;
}

export function verwaltungVorschau(
  s: Spielstand,
  ausgewaehlt: ReadonlySet<string>,
  rolle: Rolle,
): VerwaltungVorschau {
  const objekte: string[] = [];
  let schon = 0;
  let honorar = 0;
  let ap = 0;
  for (const id of [...ausgewaehlt].sort()) {
    if (!Object.hasOwn(s.objekte, id)) continue;
    if (delegationOrNull(s, id)?.rolle === rolle) {
      schon += 1;
      continue;
    }
    objekte.push(id);
    honorar += honorarMonatCent(s, id, rolle);
    ap += vergleich(s, id, rolle).apFreiDelta;
  }
  return { objekte, schonBeauftragt: schon, honorarCent: honorar, apFreiDelta: ap };
}
