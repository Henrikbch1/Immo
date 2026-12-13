/** Die Szenario-Dateien des Spiels (`packages/data/szenarien/*.json`), geprüft gegen das Schema. */
import k1 from '../szenarien/k1.json' with { type: 'json' };
import k2 from '../szenarien/k2.json' with { type: 'json' };
import k3 from '../szenarien/k3.json' with { type: 'json' };
import { ladeSzenario, type Szenario } from './szenario.ts';

const ROH: readonly unknown[] = [k1, k2, k3];

/** Alle Szenarien nach ID sortiert. Wirft `SzenarioDateiFehler`, wenn eine Datei den Vertrag verletzt. */
export const SZENARIEN: readonly Szenario[] = ROH.map((r) => ladeSzenario(r)).sort((a, b) =>
  a.id < b.id ? -1 : a.id > b.id ? 1 : 0,
);

export function szenarioPerId(id: string): Szenario | undefined {
  return SZENARIEN.find((s) => s.id === id);
}
