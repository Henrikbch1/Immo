/** Viele Angebote einer Region für Zählungen und Mittelwerte. Nur für Tests, nicht aus `index.ts` exportiert. */
import { erzeugeAngebote } from '../angebote/logik.ts';
import { type AngebotParameter, angebotParameter } from '../angebote/parameter.ts';
import type { Angebot } from '../angebote/typen.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { regionStart } from '../region/logik.ts';
import { regionParameter } from '../region/parameter.ts';
import type { WeltLand } from '../welt/typen.ts';
import { bremen, SEED } from './bestand.ts';

export function vieleAngebote(
  n: number,
  p: Partial<AngebotParameter> = {},
  land: WeltLand = 'HB',
): Angebot[] {
  const statisch = { ...bremen(), land };
  const region = { ...regionStart(statisch, regionParameter()), phase: 'ERHOLUNG' as const };
  const alle: Angebot[] = [];
  for (let m = 322 as MonthIndex; alle.length < n; m = plusMonate(m, 1))
    alle.push(
      ...erzeugeAngebote({
        monat: m,
        statisch,
        region,
        rng: (name, ...k) => strom(SEED, name, ...k),
        p: { ...angebotParameter(), ...p },
      }),
    );
  return alle;
}
