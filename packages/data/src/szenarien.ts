/** Die Szenario-Dateien des Spiels (`packages/data/szenarien/*.json`), geprüft gegen das Schema. */
import c1 from '../szenarien/c1.json' with { type: 'json' };
import c2 from '../szenarien/c2.json' with { type: 'json' };
import c3 from '../szenarien/c3.json' with { type: 'json' };
import c4 from '../szenarien/c4.json' with { type: 'json' };
import c5 from '../szenarien/c5.json' with { type: 'json' };
import h2 from '../szenarien/h2.json' with { type: 'json' };
import h4 from '../szenarien/h4.json' with { type: 'json' };
import k1 from '../szenarien/k1.json' with { type: 'json' };
import k2 from '../szenarien/k2.json' with { type: 'json' };
import k3 from '../szenarien/k3.json' with { type: 'json' };
import k4 from '../szenarien/k4.json' with { type: 'json' };
import k5 from '../szenarien/k5.json' with { type: 'json' };
import { ladeSzenario, type Szenario } from './szenario.ts';

const ROH: readonly unknown[] = [k1, k2, k3, k4, k5, h2, h4, c1, c2, c3, c4, c5];

/** Alle Szenarien nach ID sortiert. Wirft `SzenarioDateiFehler`, wenn eine Datei den Vertrag verletzt. */
export const SZENARIEN: readonly Szenario[] = ROH.map((r) => ladeSzenario(r)).sort((a, b) =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
);

/** Historische Szenarien (Z19): Modus HISTORISCH oder GEMISCHT, nach Start sortiert. */
export const HISTORISCHE_SZENARIEN: readonly Szenario[] = SZENARIEN.filter((s) => s.modus !== 'MODELL').sort(
  (a, b) => (a.start < b.start ? -1 : 1),
);

export function szenarioPerId(id: string): Szenario | undefined {
  return SZENARIEN.find((s) => s.id === id);
}
