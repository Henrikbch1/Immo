import { extent } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import { useEffect, useMemo, useRef, useState } from 'react';

export interface StreifenPunkt {
  id: string;
  wert: number;
  /** Was die Fahne zu diesem Punkt sagt. */
  text: string;
}

const R = 5;
const R_EIGEN = 7;
const RAND = 14;
/** Höhe über der Punktreihe für die Namen „Mitte“ und „dieses Angebot“. */
const OBEN = 40;
const UNTEN = 26;

/**
 * Punkte auf einer Achse, damit man sieht, wo ein Angebot unter den anderen steht. Gleiche Werte stapeln sich nach oben und unten.
 * Andere Angebote sind grau, das eigene trägt die Reihenfarbe, einen größeren Punkt und seinen Namen. Die Werte stehen zusätzlich als
 * Tabelle auf der Seite.
 */
export function Streifen({
  andere,
  eigen,
  mitte,
  mitteName = 'Mitte',
  format,
  beschreibung,
}: {
  andere: readonly StreifenPunkt[];
  eigen: StreifenPunkt;
  mitte: number;
  /** Name der gestrichelten Linie. */
  mitteName?: string;
  format: (wert: number) => string;
  beschreibung: string;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(360);
  const [aktiv, setAktiv] = useState<string | null>(null);
  useEffect(() => {
    const el = huelle.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && setBreite(Math.max(260, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { lage, x, halb } = useMemo(() => {
    const [min, max] = extent([...andere.map((p) => p.wert), eigen.wert, mitte]) as [number, number];
    const x = scaleLinear()
      .domain(min === max ? [min * 0.9, max * 1.1 || 1] : [min, max])
      .range([RAND, breite - RAND]);
    // Schwarm: Jeder Punkt nimmt die Zeile, die der Mitte am nächsten ist und auf der er keinen anderen berührt.
    const gesetzt: { px: number; zeile: number; r: number }[] = [];
    const lage = [
      { p: eigen, r: R_EIGEN },
      ...[...andere].sort((a, b) => a.wert - b.wert).map((p) => ({ p, r: R })),
    ].map(({ p, r }) => {
      const px = x(p.wert);
      let zeile = 0;
      for (let k = 0; k < 24; k++) {
        zeile = k % 2 === 0 ? k / 2 : -(k + 1) / 2;
        const frei = gesetzt.every(
          (g) => Math.hypot(g.px - px, (g.zeile - zeile) * (2 * R + 2)) >= g.r + r + 1,
        );
        if (frei) break;
      }
      gesetzt.push({ px, zeile, r });
      return { p, r, px, zeile };
    });
    const halb = Math.max(1, ...gesetzt.map((g) => Math.abs(g.zeile))) * (2 * R + 2) + R + 2;
    return { lage, x, halb };
  }, [andere, eigen, mitte, breite]);

  const hoehe = OBEN + 2 * halb + UNTEN;
  const cy = OBEN + halb;
  const xm = x(mitte);
  const xe = x(eigen.wert);
  const anker = (px: number) => (px < 70 ? 'start' : px > breite - 70 ? 'end' : 'middle');
  const gewaehlt = lage.find((l) => l.p.id === aktiv);

  return (
    <div ref={huelle} className="relative w-full min-w-0">
      <svg
        width="100%"
        height={hoehe}
        viewBox={`0 0 ${breite} ${hoehe}`}
        role="img"
        aria-label={beschreibung}
        className="block"
        onPointerLeave={() => setAktiv(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const mx = ((e.clientX - r.left) / r.width) * breite;
          const my = ((e.clientY - r.top) / r.height) * hoehe;
          let best: { id: string; d: number } | null = null;
          for (const l of lage) {
            const d = Math.hypot(l.px - mx, cy + l.zeile * (2 * R + 2) - my);
            if (d < 18 && (!best || d < best.d)) best = { id: l.p.id, d };
          }
          setAktiv(best?.id ?? null);
        }}
      >
        <line x1={RAND} x2={breite - RAND} y1={cy} y2={cy} stroke="var(--border-decor)" />
        <line x1={xm} x2={xm} y1={OBEN - 6} y2={cy + halb} stroke="var(--text-muted)" strokeDasharray="4 3" />
        <text x={xm} y={14} textAnchor={anker(xm)} fontSize="12" fill="var(--text-muted)">
          {mitteName} {format(mitte)}
        </text>
        {lage
          .filter((l) => l.p.id !== eigen.id)
          .map((l) => (
            <circle
              key={l.p.id}
              cx={l.px}
              cy={cy + l.zeile * (2 * R + 2)}
              r={R}
              fill="var(--border-control)"
              stroke={l.p.id === aktiv ? 'var(--text-default)' : 'var(--bg-surface)'}
              strokeWidth={l.p.id === aktiv ? 2 : 1}
            />
          ))}
        <circle
          cx={xe}
          cy={cy}
          r={R_EIGEN}
          fill="var(--series-1)"
          stroke="var(--bg-surface)"
          strokeWidth={2}
        />
        <text x={xe} y={31} textAnchor={anker(xe)} fontSize="12" fontWeight="600" fill="var(--text-default)">
          dieses Angebot
        </text>
        {[x.domain()[0] as number, x.domain()[1] as number].map((w, i) => (
          <text
            key={w}
            x={i === 0 ? RAND : breite - RAND}
            y={hoehe - 6}
            textAnchor={i === 0 ? 'start' : 'end'}
            fontSize="12"
            fill="var(--text-muted)"
          >
            {format(w)}
          </text>
        ))}
      </svg>
      {gewaehlt ? (
        <div
          className="pointer-events-none absolute z-10 rounded-bedien border border-border-control bg-raised px-2 py-1 text-sm"
          style={{
            left: `${Math.min(Math.max((gewaehlt.px / breite) * 100, 22), 78)}%`,
            top: cy + gewaehlt.zeile * (2 * R + 2) + 10,
            transform: 'translateX(-50%)',
          }}
        >
          {gewaehlt.p.text}
        </div>
      ) : null}
    </div>
  );
}
