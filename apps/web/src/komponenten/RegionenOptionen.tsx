import type { WeltLand } from '@immo/sim-core';
import type { ReactNode } from 'react';
import { nachLaendern } from '../regionen/laender.ts';

/** Einträge einer Regionsauswahl, nach Bundesland gruppiert. `vorLand` setzt einen Eintrag an den Anfang der Gruppe. */
export function RegionenOptionen<T extends { id: string; name: string; land: WeltLand }>({
  regionen,
  text = (r) => r.name,
  vorLand,
}: {
  regionen: readonly T[];
  text?: (region: T) => string;
  vorLand?: (land: WeltLand, name: string, regionen: readonly T[]) => ReactNode;
}) {
  return nachLaendern(regionen).map((g) => (
    <optgroup key={g.land} label={g.name}>
      {vorLand?.(g.land, g.name, g.regionen)}
      {g.regionen.map((r) => (
        <option key={r.id} value={r.id}>
          {text(r)}
        </option>
      ))}
    </optgroup>
  ));
}
