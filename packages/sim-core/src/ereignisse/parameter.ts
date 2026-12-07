/**
 * Parameter des Ereignissystems (02 §2.15, ADR 0009): Grenzen und Dichte. Die Raten der einzelnen Ereignisse
 * (`events.rate.<id>`) stehen bei den Katalogeinträgen in `katalogParameter.ts`; keine Rate ist belegt (LR-36, LR-37, LR-44).
 */
import type { Parameter } from '../parameter/parameter.ts';

const STAND = '2026-12-07';
const QUELLE = '02 §2.15 Ereignissystem; Spielmechanik Z11';

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  hinweis?: string,
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status: 'DESIGN',
      quelle: QUELLE,
      stand: STAND,
      ...(hinweis ? { hinweis } : {}),
    },
  ];
}

export const EREIGNIS_PARAMETER = Object.fromEntries([
  p(
    'events.maxOffen',
    'Höchstzahl offener Ereignisse je Objekt',
    3,
    'anteil',
    'Verhindert, dass sich Ereignisse stauen.',
  ),
  p('events.cooldown', 'Standard-Cooldown eines Ereignisses je Objekt in Monaten', 3, 'monate'),
  p(
    'events.dichte.NORMAL',
    'Dichte der Zufallsereignisse im Normalmodus in Basispunkten (10.000 = Rate laut Katalog)',
    10_000,
    'bp',
    'Die Schwierigkeit skaliert nur die Raten der Auslöser, nie die Optionen.',
  ),
  p('events.dichte.LEICHT', 'Dichte der Zufallsereignisse im leichten Modus', 6_000, 'bp'),
  p('events.dichte.SCHWER', 'Dichte der Zufallsereignisse im schweren Modus', 15_000, 'bp'),
]) as Record<EreignisParameterId, Parameter>;

export type EreignisParameterId =
  | 'events.maxOffen'
  | 'events.cooldown'
  | 'events.dichte.NORMAL'
  | 'events.dichte.LEICHT'
  | 'events.dichte.SCHWER';
