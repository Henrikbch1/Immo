import type { Mietgrenze, MietPruefung } from '@immo/sim-core';
import { TriangleAlert } from 'lucide-react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { StrahlZeile } from '../../komponenten/StrahlZeile.tsx';
import { euro } from '../../spiel/texte.ts';

const BREITE = 560;
const RAND = 12;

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
  const grenze = g.grenzeCent;
  // Skala um die Vergleichsmiete; sehr hohe Eingaben stehen am rechten Rand, damit das Band lesbar bleibt.
  const unten = Math.min(v * 0.8, grenze ?? v, wunschCent ?? v);
  const oben = Math.max(v * 1.3, grenze ?? v, Math.min(wunschCent ?? v, v * 1.6));
  const x = (c: number) => {
    const k = Math.min(oben, Math.max(unten, c));
    return RAND + ((k - unten) / Math.max(1, oben - unten)) * (BREITE - 2 * RAND);
  };
  const anteil = (c: number) => x(c) / BREITE;
  const ueber = grenze !== null && wunschCent !== null && wunschCent > grenze;
  return (
    <figure className="m-0 mt-3 max-w-xl">
      <StrahlZeile
        marken={
          wunschCent !== null
            ? [
                {
                  anteil: anteil(wunschCent),
                  text: `${euro(wunschCent, true)}${ueber ? ', über der Grenze' : ''}`,
                  betont: true,
                },
              ]
            : []
        }
      />
      <svg
        viewBox={`0 0 ${BREITE} 28`}
        role="img"
        aria-label={mietbandText(g, wunschCent)}
        className="block w-full"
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
          y={10}
          width={x(oben) - x(unten)}
          height={12}
          rx={4}
          className="fill-border-decor"
        />
        {grenze !== null ? (
          <>
            <rect
              x={x(unten)}
              y={10}
              width={x(grenze) - x(unten)}
              height={12}
              rx={4}
              className="fill-positive-tint"
            />
            <rect
              x={x(grenze)}
              y={10}
              width={x(oben) - x(grenze)}
              height={12}
              fill="url(#mietband-schraffur)"
              opacity={0.5}
            />
            <line x1={x(grenze)} x2={x(grenze)} y1={4} y2={28} className="stroke-fg" strokeWidth={2} />
          </>
        ) : null}
        <line
          x1={x(v)}
          x2={x(v)}
          y1={8}
          y2={24}
          className="stroke-muted"
          strokeWidth={2}
          strokeDasharray="3 2"
        />
        {wunschCent !== null ? (
          <path
            d={`M ${x(wunschCent)} 9 l -6 -9 h 12 Z`}
            className={ueber ? 'fill-critical' : 'fill-primary'}
          />
        ) : null}
      </svg>
      <StrahlZeile marken={[{ anteil: anteil(v), text: `Vergleich ${euro(v, true)}, geschätzt` }]} />
      {grenze !== null ? (
        <StrahlZeile
          marken={[{ anteil: anteil(grenze), text: `Grenze ${euro(grenze, true)}`, betont: true }]}
        />
      ) : null}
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
        {`Warnung: Diese Miete liegt über der Mietpreisbremse (höchstens ${euro(p.grenze.grenzeCent ?? 0, true)}). Im Spiel bleibt das Inserat trotzdem möglich (milde Härte).`}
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
      Diese Miete liegt deutlich über der <Begriff id="mieterhoehung">ortsüblichen Vergleichsmiete</Begriff>.
      Wer so viel verlangt, riskiert Ärger, und es melden sich weniger Bewerber.
    </p>
  ) : null;
}
