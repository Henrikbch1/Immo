import { extent } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import { useEffect, useMemo, useRef, useState } from 'react';

export interface WolkenPunkt {
  id: string;
  name: string;
  x: number;
  y: number;
  /** Hervorgehoben in der Reihenfarbe, sonst grau. */
  betont: boolean;
  /** Zweite Zeile der Fahne. */
  text: string;
}

const RAND = { oben: 28, rechts: 16, unten: 44, links: 48 };
const HOEHE = 360;
const R = 5;
/** Hervorgehobene Punkte sind auch größer, damit sie ohne Farbe auffallen. */
const R_BETONT = 7;

/**
 * Zwei Kennzahlen je Punkt. Eine Farbe hebt eine Auswahl hervor, der Rest bleibt grau; die Bedeutung steht als Text darüber. Namen
 * tragen nur die hervorgehobenen Punkte und nur, wo Platz ist, alle anderen zeigt die Fahne. Werte stehen in der Tabelle der Seite.
 */
export function Punktwolke({
  punkte,
  xName,
  yName,
  xFormat,
  yFormat,
  beschreibung,
  onWaehle,
}: {
  punkte: readonly WolkenPunkt[];
  xName: string;
  yName: string;
  xFormat: (w: number) => string;
  yFormat: (w: number) => string;
  beschreibung: string;
  onWaehle?: (id: string) => void;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(640);
  const [aktiv, setAktiv] = useState<string | null>(null);
  useEffect(() => {
    const el = huelle.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && setBreite(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const { x, y, lage, namen } = useMemo(() => {
    const skala = (werte: number[], bereich: [number, number]) => {
      const [min, max] = extent(werte) as [number, number];
      const luft = (max - min || Math.abs(max) || 1) * 0.06;
      return scaleLinear()
        .domain([min - luft, max + luft])
        .range(bereich);
    };
    const x = skala(
      punkte.map((p) => p.x),
      [RAND.links, breite - RAND.rechts],
    );
    const y = skala(
      punkte.map((p) => p.y),
      [HOEHE - RAND.unten, RAND.oben],
    );
    const lage = punkte
      .map((p) => ({ p, px: x(p.x), py: y(p.y) }))
      .sort((a, b) => Number(a.p.betont) - Number(b.p.betont));
    // Namen der hervorgehobenen Punkte: rechts, links, darüber oder darunter, wo weder Punkt noch Name liegt.
    const belegt = lage.map((l) => ({
      x0: l.px - R - 1,
      x1: l.px + R + 1,
      y0: l.py - R - 1,
      y1: l.py + R + 1,
    }));
    const namen: { id: string; name: string; px: number; py: number; anker: 'start' | 'end' | 'middle' }[] =
      [];
    // Ein einzelner Name steht immer da, notfalls über einem Punkt: Sein heller Rand hält ihn lesbar.
    const immer = lage.filter((l) => l.p.betont).length === 1;
    for (const l of lage.filter((l) => l.p.betont)) {
      const b = l.p.name.length * 7.2;
      const d = R_BETONT + 4;
      const plaetze = [
        { anker: 'start', x0: l.px + d, py: l.py },
        { anker: 'end', x0: l.px - d - b, py: l.py },
        { anker: 'middle', x0: l.px - b / 2, py: l.py - d - 6 },
        { anker: 'middle', x0: l.px - b / 2, py: l.py + d + 6 },
      ] as const;
      for (const [i, { anker, x0, py }] of plaetze.entries()) {
        const k = { x0, x1: x0 + b, y0: py - 7, y1: py + 7 };
        const frei =
          k.x0 >= RAND.links &&
          k.x1 <= breite - 2 &&
          belegt.every((o) => k.x1 < o.x0 || k.x0 > o.x1 || k.y1 < o.y0 || k.y0 > o.y1);
        if (!frei && !(immer && i === plaetze.length - 1)) continue;
        belegt.push(k);
        namen.push({
          id: l.p.id,
          name: l.p.name,
          px: anker === 'start' ? k.x0 : anker === 'end' ? k.x1 : l.px,
          py,
          anker,
        });
        break;
      }
    }
    return { x, y, lage, namen };
  }, [punkte, breite]);

  const naechster = (clientX: number, clientY: number, el: SVGSVGElement): string | null => {
    const r = el.getBoundingClientRect();
    const mx = ((clientX - r.left) / r.width) * breite;
    const my = ((clientY - r.top) / r.height) * HOEHE;
    let best: { id: string; d: number } | null = null;
    for (const l of lage) {
      const d = Math.hypot(l.px - mx, l.py - my);
      if (d < 24 && (!best || d < best.d)) best = { id: l.p.id, d };
    }
    return best?.id ?? null;
  };
  const gewaehlt = lage.find((l) => l.p.id === aktiv);
  const xTicks = x.ticks(breite < 480 ? 3 : 6);

  return (
    <div ref={huelle} className="relative w-full min-w-0">
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: Mit der Tastatur führt derselbe Weg über die Links der Tabelle. */}
      <svg
        width="100%"
        height={HOEHE}
        viewBox={`0 0 ${breite} ${HOEHE}`}
        role="img"
        aria-label={beschreibung}
        className={`block ${gewaehlt && onWaehle ? 'cursor-pointer' : ''}`}
        onPointerMove={(e) => setAktiv(naechster(e.clientX, e.clientY, e.currentTarget))}
        onPointerLeave={() => setAktiv(null)}
        onClick={(e) => {
          const id = naechster(e.clientX, e.clientY, e.currentTarget);
          if (id) onWaehle?.(id);
        }}
      >
        {y.ticks(5).map((t) => (
          <g key={t}>
            <line
              x1={RAND.links}
              x2={breite - RAND.rechts}
              y1={y(t)}
              y2={y(t)}
              stroke="var(--border-decor)"
            />
            <text
              x={RAND.links - 8}
              y={y(t)}
              dy="0.32em"
              textAnchor="end"
              fontSize="12"
              fill="var(--text-muted)"
            >
              {yFormat(t)}
            </text>
          </g>
        ))}
        {xTicks.map((t) => (
          <text
            key={t}
            x={x(t)}
            y={HOEHE - RAND.unten + 18}
            textAnchor="middle"
            fontSize="12"
            fill="var(--text-muted)"
          >
            {xFormat(t)}
          </text>
        ))}
        <text x={0} y={12} fontSize="12" fill="var(--text-default)">
          {yName}
        </text>
        <text
          x={breite - RAND.rechts}
          y={HOEHE - 4}
          textAnchor="end"
          fontSize="12"
          fill="var(--text-default)"
        >
          {xName}
        </text>
        {lage.map((l) => (
          <circle
            key={l.p.id}
            cx={l.px}
            cy={l.py}
            r={(l.p.betont ? R_BETONT : R) + (l.p.id === aktiv ? 2 : 0)}
            fill={l.p.betont ? 'var(--series-1)' : 'var(--border-control)'}
            stroke={l.p.id === aktiv ? 'var(--text-default)' : 'var(--bg-surface)'}
            strokeWidth={l.p.id === aktiv ? 2 : 1.5}
          />
        ))}
        {namen.map((n) => (
          <text
            key={n.id}
            x={n.px}
            y={n.py}
            dy="0.32em"
            textAnchor={n.anker}
            fontSize="12"
            fill="var(--text-default)"
            stroke="var(--bg-raised)"
            strokeWidth="3"
            paintOrder="stroke"
          >
            {n.name}
          </text>
        ))}
      </svg>
      {gewaehlt ? (
        <div
          className="pointer-events-none absolute z-10 w-max max-w-64 rounded-bedien border border-border-control bg-raised px-2 py-1 text-sm"
          style={{
            left: `${Math.min(Math.max((gewaehlt.px / breite) * 100, 20), 80)}%`,
            top: gewaehlt.py + (gewaehlt.py > HOEHE / 2 ? -14 : 14),
            transform: `translate(-50%, ${gewaehlt.py > HOEHE / 2 ? '-100%' : '0'})`,
          }}
        >
          <span className="block font-semibold">{gewaehlt.p.name}</span>
          {gewaehlt.p.text}
        </div>
      ) : null}
    </div>
  );
}
