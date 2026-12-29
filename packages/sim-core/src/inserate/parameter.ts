/**
 * Parameter der Inserate (Sprint ZP, ADR 0009). Dass Objekte auf mehreren Portalen stehen, gelöscht und neu eingestellt werden, ist
 * Praxis; wie oft, ist nicht belegt: GESCHÄTZT mit LR-97.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-28';
const Q = 'docs/plan/sprints/ZP.md; Zahlenwert Annahme ZP';

function p<I extends string>(
  id: I,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  hinweis: string,
  status: ParameterStatus = 'GESCHÄTZT',
): [I, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: Q,
      stand: STAND,
      hinweis,
      ...(status === 'GESCHÄTZT' ? { luecke: 'LR-97' } : {}),
    },
  ];
}

const LISTE = [
  p(
    'inserat.makler.portal',
    'Anteil der Maklerangebote, die auch auf dem bundesweiten Portal stehen',
    9_000,
    'bp',
    'Annahme.',
  ),
  p(
    'inserat.makler.zeitung',
    'Anteil der Maklerangebote, die auch in der Regionalzeitung stehen',
    3_000,
    'bp',
    'Annahme.',
  ),
  p(
    'inserat.privat.portal',
    'Anteil der privaten Angebote auf dem bundesweiten Portal',
    7_500,
    'bp',
    'Annahme.',
  ),
  p('inserat.privat.brett', 'Anteil der privaten Angebote in den Kleinanzeigen', 6_500, 'bp', 'Annahme.'),
  p(
    'inserat.verzug.max',
    'So viele Monate später erscheint ein Objekt höchstens auf der zweiten Plattform',
    1,
    'monate',
    'Annahme.',
  ),
  p(
    'inserat.neu.anteil',
    'Anteil der weiteren Inserate, die gelöscht und neu eingestellt werden',
    3_500,
    'bp',
    'Annahme. Das Inserat sieht dann frisch aus, obwohl das Objekt länger am Markt ist.',
  ),
  p('inserat.neu.nach.min', 'Neu eingestellt nach mindestens so vielen Monaten', 3, 'monate', 'Annahme.'),
  p('inserat.neu.nach.max', 'Neu eingestellt nach höchstens so vielen Monaten', 5, 'monate', 'Annahme.'),
  p(
    'inserat.preis.verzug',
    'Anteil der weiteren Inserate, die nach einer Preissenkung noch einen Monat den alten Preis zeigen',
    5_000,
    'bp',
    'Annahme.',
  ),
] as const;

export type InseratParameterId = (typeof LISTE)[number][0];
export const INSERAT_PARAMETER = Object.fromEntries(LISTE) as Record<InseratParameterId, Parameter>;
