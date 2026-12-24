import type { Grundriss, Lageplan as Plan } from '@immo/sim-core';
import { aufBlatt, type Sonnenstand } from './sonne.ts';
import { pfad, Umgebung } from './Umgebung.tsx';
import './grundriss.css';

const HALB = 3_300;
const GRAD = Math.PI / 180;

export interface LageplanProps {
  plan: Plan;
  /** Die Wohnung, um die es geht; ihr Umriss liegt in denselben Achsen wie der Plan. */
  g: Pick<Grundriss, 'strasse' | 'umriss'>;
  titel: string;
  sonne?: Sonnenstand | null;
}

/** Lageplan von oben als kolorierte Flurkarte, Norden oben. Das eigene Haus ist umrandet, die Wohnung darin voll. */
export function Lageplan({ plan, g, titel, sonne = null }: LageplanProps) {
  const [mx, my] = plan.mitte;
  let schatten: [number, number] = [0, 0];
  if (sonne && sonne.hoehe > 0) {
    const [sx, sy] = aufBlatt(sonne.azimut, g.strasse);
    const l = 1 / Math.tan(sonne.hoehe * GRAD);
    schatten = [-sx * l, -sy * l];
  }
  const eigenes = plan.haeuser.find((h) => h.art === 'EIGEN');
  return (
    <svg
      viewBox={`${-HALB} ${-HALB} ${2 * HALB} ${2 * HALB}`}
      className="lageplan"
      role="img"
      aria-label={titel}
    >
      <rect x={-HALB} y={-HALB} width={2 * HALB} height={2 * HALB} className="rasen" />
      <g transform={`rotate(${g.strasse * 45 - 180}) translate(${-mx} ${-my})`}>
        <Umgebung plan={plan} schattenJeCm={schatten} />
        {eigenes ? <path d={pfad(eigenes.umriss)} className="eigen" /> : null}
        <path d={pfad(g.umriss)} className="wohnung" />
      </g>
      <g transform={`translate(${HALB - 480} ${-HALB + 620})`} className="kompass">
        <circle r={340} />
        <path d="M0 -260L95 150L0 60L-95 150Z" />
      </g>
      <g transform={`translate(${-HALB + 260} ${HALB - 260})`} className="massstab">
        <rect x={-120} y={-330} width={1_240} height={470} />
        <path d="M0 -60V0H1000V-60" />
        <text x={500} y={-110} fontSize={230} textAnchor="middle">
          10 m
        </text>
      </g>
    </svg>
  );
}
