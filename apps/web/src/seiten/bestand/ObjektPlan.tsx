import type { EinheitStatus, ObjektDetail, Spielstand } from '@immo/sim-core';
import { useMemo } from 'react';
import { PlanAnsicht, planAus } from '../../komponenten/grundriss/PlanAnsicht.tsx';

/** In diesen Zuständen wohnt jemand in der Einheit. */
const BEWOHNT: ReadonlySet<EinheitStatus> = new Set<EinheitStatus>([
  'AKTIV',
  'KUENDIGUNG',
  'RAEUMUNG',
  'SELBST',
]);

/** Grundriss oder Haus im Bestand (S-21, Reiter Einheiten): Zieht ein Mieter aus, ist die Wohnung auch hier leer. */
export function ObjektPlan({ stand, d }: { stand: Spielstand; d: ObjektDetail }) {
  const objekt = stand.objekte[d.objektId];
  const angebot = objekt ? stand.angebote[objekt.angebotId] : undefined;
  const seed = stand.meta.seed;
  const plan = useMemo(() => (angebot ? planAus(seed, angebot) : null), [seed, angebot?.id]);
  if (!plan) return null;
  // Einheiten eines Hauses heißen `E<Objekt>-<Nummer>`, die einer Wohnung nur `E<Objekt>`.
  const status = new Map(d.einheiten.map((e) => [Number(e.id.split('-')[1] ?? 1), e.status] as const));
  return (
    <div className="mt-8">
      <PlanAnsicht
        plan={plan}
        bewohnt={(nr) => {
          const s = status.get(nr);
          return s !== undefined && BEWOHNT.has(s);
        }}
        erklaeren={false}
        ebene={3}
      />
    </div>
  );
}
