import { extent } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import { useEffect, useRef, useState } from 'react';
import { monatKurz } from '../../spiel/texte.ts';
import { verteileMarken } from './skalen.ts';

export interface LinienPunkt {
  /** Monatsindex, fortlaufend. */
  monat: number;
  /** Ein Wert je Reihe, in deren Reihenfolge. */
  werte: readonly number[];
}

const RAND = { oben: 12, rechts: 84, unten: 28, links: 52 };
const HOEHE = 260;
const FARBEN = ['var(--series-1)', 'var(--series-2)'] as const;
const MARKEN_ABSTAND = 15;

/**
 * Bis zu zwei Linien über die Zeit an einer gemeinsamen Achse, die Namen stehen an ihren Enden. Die zweite Linie ist gestrichelt,
 * damit Farbe nie allein trägt. Zeiger oder Pfeiltasten wählen einen Monat, seine Werte stehen als Text darunter; die Tabelle als
 * Alternative baut die Seite.
 */
export function Linien({
  punkte,
  reihen,
  format,
  achse,
  beschreibung,
}: {
  punkte: readonly LinienPunkt[];
  reihen: readonly string[];
  /** Wert mit Einheit für Text. */
  format: (wert: number) => string;
  /** Wert für die Achse. */
  achse: (wert: number) => string;
  beschreibung: string;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(640);
  const [aktiv, setAktiv] = useState<number | null>(null);

  useEffect(() => {
    const el = huelle.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && setBreite(Math.max(280, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (punkte.length === 0) return null;
  const innenB = breite - RAND.links - RAND.rechts;
  const innenH = HOEHE - RAND.oben - RAND.unten;
  const [min, max] = extent([0, ...punkte.flatMap((p) => p.werte)]) as [number, number];
  const y = scaleLinear()
    .domain(min === max ? [-1, 1] : [min, max])
    .range([innenH, 0])
    .nice(4);
  const [m0, m1] = extent(punkte.map((p) => p.monat)) as [number, number];
  const x = scaleLinear()
    .domain([m0, m1 === m0 ? m0 + 1 : m1])
    .range([0, innenB]);
  const wert = (p: LinienPunkt, r: number) => p.werte[r] ?? 0;
  const pfad = (r: number) =>
    line<LinienPunkt>()
      .x((p) => x(p.monat))
      .y((p) => y(wert(p, r)))(punkte as LinienPunkt[]) ?? '';
  const ende = punkte.at(-1) as LinienPunkt;
  // `verteileMarken` erwartet die Enden von oben nach unten.
  const marken = reihen
    .map((name, r) => ({ name, r, y: y(wert(ende, r)) }))
    .sort((a, b) => a.y - b.y || a.r - b.r);
  const plaetze = verteileMarken(
    marken.map((m) => m.y),
    MARKEN_ABSTAND,
    0,
    innenH,
  );
  const gewaehlt = aktiv !== null ? punkte[aktiv] : undefined;
  const text = (p: LinienPunkt) =>
    `${monatKurz(p.monat as never)}: ${reihen.map((name, r) => `${name} ${format(wert(p, r))}`).join(', ')}`;
  const naechster = (px: number) => {
    const monat = x.invert(Math.min(innenB, Math.max(0, px)));
    let best = 0;
    punkte.forEach((p, i) => {
      if (Math.abs(p.monat - monat) < Math.abs((punkte[best] as LinienPunkt).monat - monat)) best = i;
    });
    return best;
  };
  const xTicks = [punkte[0], punkte[Math.floor((punkte.length - 1) / 2)], punkte.at(-1)].filter(
    (p, i, a): p is LinienPunkt => p !== undefined && a.findIndex((q) => q?.monat === p.monat) === i,
  );

  return (
    <div ref={huelle} className="w-full min-w-0 overflow-hidden">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Monat im Verlauf wählen (Pfeiltasten links und rechts)"
        aria-valuemin={0}
        aria-valuemax={punkte.length - 1}
        aria-valuenow={aktiv ?? 0}
        aria-valuetext={gewaehlt ? text(gewaehlt) : 'Kein Monat gewählt'}
        className="rounded-bedien"
        onBlur={() => setAktiv(null)}
        onPointerLeave={() => setAktiv(null)}
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          setAktiv(naechster(((e.clientX - r.left) / r.width) * breite - RAND.links));
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') setAktiv((a) => Math.min((a ?? -1) + 1, punkte.length - 1));
          else if (e.key === 'ArrowLeft') setAktiv((a) => Math.max((a ?? 1) - 1, 0));
          else if (e.key === 'Home') setAktiv(0);
          else if (e.key === 'End') setAktiv(punkte.length - 1);
          else if (e.key === 'Escape') setAktiv(null);
          else return;
          e.preventDefault();
        }}
      >
        <svg
          width="100%"
          height={HOEHE}
          viewBox={`0 0 ${breite} ${HOEHE}`}
          preserveAspectRatio="xMinYMin meet"
          role="img"
          aria-label={beschreibung}
          className="block"
        >
          <g transform={`translate(${RAND.links},${RAND.oben})`}>
            {y.ticks(4).map((t) => (
              <g key={t}>
                <line
                  x1={0}
                  x2={innenB}
                  y1={y(t)}
                  y2={y(t)}
                  stroke={t === 0 ? 'var(--text-muted)' : 'var(--border-decor)'}
                />
                <text x={-8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="12" fill="var(--text-muted)">
                  {achse(t)}
                </text>
              </g>
            ))}
            {xTicks.map((p) => (
              <text
                key={p.monat}
                x={x(p.monat)}
                y={innenH + 18}
                textAnchor={x(p.monat) > innenB - 24 ? 'end' : x(p.monat) < 24 ? 'start' : 'middle'}
                fontSize="12"
                fill="var(--text-muted)"
              >
                {monatKurz(p.monat as never)}
              </text>
            ))}
            {gewaehlt ? (
              <line
                x1={x(gewaehlt.monat)}
                x2={x(gewaehlt.monat)}
                y1={0}
                y2={innenH}
                stroke="var(--text-muted)"
              />
            ) : null}
            {marken.map((m, i) => {
              const ziel = plaetze[i] as number;
              const farbe = FARBEN[m.r] ?? FARBEN[0];
              return (
                <g key={m.name}>
                  <path
                    d={pfad(m.r)}
                    fill="none"
                    stroke={farbe}
                    strokeWidth={2}
                    strokeLinejoin="round"
                    strokeDasharray={m.r === 1 ? '6 4' : undefined}
                  />
                  {Math.abs(ziel - m.y) > 2 ? (
                    <line x1={innenB + 1} x2={innenB + 8} y1={m.y} y2={ziel} stroke="var(--text-muted)" />
                  ) : null}
                  <text x={innenB + 11} y={ziel} dy="0.32em" fontSize="12" fill="var(--text-default)">
                    {m.name}
                  </text>
                  {gewaehlt ? (
                    <circle
                      cx={x(gewaehlt.monat)}
                      cy={y(wert(gewaehlt, m.r))}
                      r={4.5}
                      fill={farbe}
                      stroke="var(--bg-raised)"
                      strokeWidth={2}
                    />
                  ) : null}
                </g>
              );
            })}
          </g>
        </svg>
      </div>
      <p aria-hidden className="mt-1 mb-0 min-h-5 text-sm text-muted">
        {gewaehlt ? text(gewaehlt) : ''}
      </p>
    </div>
  );
}
