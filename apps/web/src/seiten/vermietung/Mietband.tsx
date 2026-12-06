import type { Mietgrenze, MietPruefung } from '@immo/sim-core';
import { TriangleAlert } from 'lucide-react';
import { euro } from '../../spiel/texte.ts';

const BREITE = 560;
const RAND = 28;

/** Satz zum Mietband (Textalternative). */
export function mietbandText(g: Mietgrenze, wunschCent: number | null): string {
  const teile = [`Vergleichsmiete etwa ${euro(g.vergleichsmieteCent, true)} (geschätzt)`];
  if (g.grenzeCent !== null) teile.push(`Grenze der Mietpreisbremse ${euro(g.grenzeCent, true)}`);
  else teile.push('keine Grenze durch die Mietpreisbremse');
  if (wunschCent !== null) {
    const ueber = g.grenzeCent !== null && wunschCent > g.grenzeCent;
    teile.push(`deine Miete ${euro(wunschCent, true)}${ueber ? ', über der Grenze' : ''}`);
  }
  return `${teile.join(', ')}.`;
}

/**
 * S-23 Mietband: Skala um die Vergleichsmiete, der erlaubte Bereich bis zur Grenze als Fläche, darüber schraffiert,
 * die eingegebene Miete als Marke. Status nie nur über Farbe: Schraffur, Beschriftung und Satz tragen dieselbe Aussage.
 */
export function Mietband({ g, wunschCent }: { g: Mietgrenze; wunschCent: number | null }) {
  const v = g.vergleichsmieteCent;
  const werte = [v * 0.8, v * 1.3, g.grenzeCent ?? v, wunschCent ?? v];
  const unten = Math.min(...werte);
  const oben = Math.max(...werte);
  const x = (c: number) => RAND + ((c - unten) / Math.max(1, oben - unten)) * (BREITE - 2 * RAND);
  const grenze = g.grenzeCent;
  const ueber = grenze !== null && wunschCent !== null && wunschCent > grenze;
  return (
    <figure className="m-0 mt-3">
      <svg
        viewBox={`0 0 ${BREITE} 76`}
        role="img"
        aria-label={mietbandText(g, wunschCent)}
        className="w-full max-w-xl"
      >
        <defs>
          <pattern
            id="mietband-schraffur"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line x1="0" y1="0" x2="0" y2="6" className="stroke-critical" strokeWidth={2} />
          </pattern>
        </defs>
        <rect
          x={x(unten)}
          y={30}
          width={x(oben) - x(unten)}
          height={12}
          rx={4}
          className="fill-border-decor"
        />
        {grenze !== null ? (
          <>
            <rect
              x={x(unten)}
              y={30}
              width={x(grenze) - x(unten)}
              height={12}
              rx={4}
              className="fill-positive-tint"
            />
            <rect
              x={x(grenze)}
              y={30}
              width={x(oben) - x(grenze)}
              height={12}
              fill="url(#mietband-schraffur)"
              opacity={0.5}
            />
            <line x1={x(grenze)} x2={x(grenze)} y1={24} y2={48} className="stroke-fg" strokeWidth={2} />
            <text x={x(grenze)} y={62} textAnchor="middle" className="fill-fg text-[12px]">
              Grenze {euro(grenze, true)}
            </text>
          </>
        ) : null}
        <line
          x1={x(v)}
          x2={x(v)}
          y1={28}
          y2={44}
          className="stroke-muted"
          strokeWidth={2}
          strokeDasharray="3 2"
        />
        <text
          x={x(v)}
          y={grenze !== null && Math.abs(x(grenze) - x(v)) < 90 ? 74 : 62}
          textAnchor="middle"
          className="fill-muted text-[12px]"
        >
          Vergleich {euro(v, true)}
        </text>
        {wunschCent !== null ? (
          <g>
            <path
              d={`M ${x(wunschCent)} 26 l -6 -10 h 12 Z`}
              className={ueber ? 'fill-critical' : 'fill-primary'}
            />
            <text x={x(wunschCent)} y={12} textAnchor="middle" className="fill-fg text-[12px] font-medium">
              {euro(wunschCent, true)}
              {ueber ? ' über der Grenze' : ''}
            </text>
          </g>
        ) : null}
      </svg>
      <figcaption className="sr-only">{mietbandText(g, wunschCent)}</figcaption>
    </figure>
  );
}

/** Live-Warnung zur eingegebenen Miete (S-23): Sperre über der Bremse, Warnung bei milder Härte, Hinweis nach § 5 WiStrG. */
export function MietWarnung({ p }: { p: MietPruefung }) {
  return p.ueberGrenze && p.wirkung === 'WARNUNG' ? (
    <p
      role="alert"
      className="mt-3 flex max-w-prose items-start gap-2 border-l-3 border-warning bg-warning-tint p-3"
    >
      <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0 text-warning" />
      <span>
        {`Warnung: Diese Miete liegt über der Mietpreisbremse (höchstens ${euro(p.grenze.grenzeCent ?? 0, true)}). Der Mieter kann den Teil darüber zurückfordern.`}
      </span>
    </p>
  ) : p.ueberGrenze ? (
    <p
      role="alert"
      className="mt-3 flex max-w-prose items-start gap-2 border-l-3 border-critical bg-critical-tint p-3"
    >
      <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0 text-critical" />
      <span>
        Diese Miete liegt über der Mietpreisbremse. Erlaubt sind höchstens{' '}
        {euro(p.grenze.grenzeCent ?? 0, true)}. Das Inserat lässt sich so nicht schalten.
      </span>
    </p>
  ) : p.ueberWistrG ? (
    <p className="mt-3 max-w-prose border-l-3 border-info bg-info-tint p-3 text-sm">
      Diese Miete liegt deutlich über der ortsüblichen Vergleichsmiete. Wer so viel verlangt, riskiert Ärger,
      und es melden sich weniger Bewerber.
    </p>
  ) : null;
}
