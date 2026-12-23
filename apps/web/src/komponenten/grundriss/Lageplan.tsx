import type { Grundriss, Lageplan as Plan } from '@immo/sim-core';
import { aufBlatt, type Sonnenstand } from './sonne.ts';
import './grundriss.css';

const HALB = 3_300;
const GRAD = Math.PI / 180;

function pfad(p: readonly (readonly [number, number])[]): string {
  return `M${p.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L')}Z`;
}

/**
 * Schatten eines Hauses: Grundfläche, um die Schattenlänge verschoben, und die Flächen dazwischen. Einzelne Pfade, weil sich
 * gegenläufige Teile in einem gemeinsamen Pfad aufheben würden.
 */
function schatten(umriss: Plan['wohnung'], dx: number, dy: number): string[] {
  const teile = [pfad(umriss.map(([x, y]) => [x + dx, y + dy]))];
  umriss.forEach(([x, y], i) => {
    const [x2, y2] = umriss[(i + 1) % umriss.length] as [number, number];
    teile.push(
      pfad([
        [x, y],
        [x2, y2],
        [x2 + dx, y2 + dy],
        [x + dx, y + dy],
      ]),
    );
  });
  return teile;
}

export interface LageplanProps {
  plan: Plan;
  g: Pick<Grundriss, 'strasse'>;
  titel: string;
  sonne?: Sonnenstand | null;
}

/** Lageplan von oben, Norden oben. Das eigene Haus ist getönt, die Wohnung darin voll. */
export function Lageplan({ plan, g, titel, sonne = null }: LageplanProps) {
  const [mx, my] = plan.mitte;
  let dx = 0;
  let dy = 0;
  if (sonne && sonne.hoehe > 0) {
    const [sx, sy] = aufBlatt(sonne.azimut, g.strasse);
    // Schatten je cm Höhe.
    const l = 1 / Math.tan(sonne.hoehe * GRAD);
    dx = -sx * l;
    dy = -sy * l;
  }
  return (
    <svg
      viewBox={`${-HALB} ${-HALB} ${2 * HALB} ${2 * HALB}`}
      className="lageplan"
      role="img"
      aria-label={titel}
    >
      <rect x={-HALB} y={-HALB} width={2 * HALB} height={2 * HALB} className="grund" />
      <g transform={`rotate(${g.strasse * 45 - 180}) translate(${-mx} ${-my})`}>
        {plan.wege.map((r) => (
          <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.b} height={r.t} className="weg" />
        ))}
        {plan.strassen.map((r) => (
          <g key={`${r.x}-${r.y}`}>
            <rect x={r.x} y={r.y} width={r.b} height={r.t} className="fahrbahn" />
            <path d={`M${r.x} ${r.y}H${r.x + r.b}M${r.x} ${r.y + r.t}H${r.x + r.b}`} className="bordstein" />
          </g>
        ))}
        <path
          d={plan.grenzen.map(([a, b]) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`).join('')}
          className="grenze"
        />
        {sonne ? (
          <g className="schatten">
            {plan.haeuser
              .flatMap((h) => schatten(h.umriss, dx * h.hoehe, dy * h.hoehe))
              .map((d, i) => (
                <path key={i} d={d} />
              ))}
          </g>
        ) : null}
        {plan.haeuser.map((h, i) => (
          <g key={i}>
            <path d={pfad(h.umriss)} className={h.art === 'EIGEN' ? 'haus eigen' : 'haus'} />
            {h.first ? (
              <path d={`M${h.first[0].join(' ')}L${h.first[1].join(' ')}`} className="first" />
            ) : null}
          </g>
        ))}
        <path d={pfad(plan.wohnung)} className="wohnung" />
        {plan.baeume.map((b) => (
          <g key={`${b.x}-${b.y}`} className="baum">
            <circle cx={b.x} cy={b.y} r={b.r} />
            <circle cx={b.x} cy={b.y} r={22} className="stamm" />
          </g>
        ))}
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
