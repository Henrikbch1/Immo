import { extent } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import { area, line } from 'd3-shape';
import { useEffect, useRef, useState } from 'react';
import { euro, monatKurz } from '../../spiel/texte.ts';
import { kurzEuro } from './skalen.ts';

export interface BandPunkt {
  monat: number;
  p10Cent: number;
  p50Cent: number;
  p90Cent: number;
}

const RAND = { oben: 12, rechts: 16, unten: 28, links: 64 };
const HOEHE = 260;

/**
 * Verlauf mit Band (pessimistisch bis optimistisch) und Median, optional mit Referenzlinie (Reserve). Farben nur aus
 * Tokens: Band `--series-1` flächig hell, Median `--series-1` voll, Referenz `--series-2` gestrichelt. Der Monat wird
 * per Pfeiltasten gewählt und mit drei Werten als Text angezeigt; die Tabelle als Alternative baut die Seite.
 */
export function Bandverlauf({
  punkte,
  referenzCent,
  referenzName,
  beschreibung,
}: {
  punkte: readonly BandPunkt[];
  referenzCent?: number;
  referenzName?: string;
  beschreibung: string;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(640);
  const [aktiv, setAktiv] = useState<number | null>(null);

  useEffect(() => {
    const el = huelle.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && setBreite(Math.max(300, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  if (punkte.length === 0) return null;
  const innenB = breite - RAND.links - RAND.rechts;
  const innenH = HOEHE - RAND.oben - RAND.unten;
  const werte = [
    ...punkte.flatMap((p) => [p.p10Cent, p.p90Cent]),
    ...(referenzCent !== undefined ? [referenzCent] : []),
  ];
  const [min, max] = extent(werte) as [number, number];
  const y = scaleLinear().domain([min, max]).range([innenH, 0]).nice(4);
  const [m0, m1] = extent(punkte.map((p) => p.monat)) as [number, number];
  const x = scaleLinear()
    .domain([m0, m1 === m0 ? m0 + 1 : m1])
    .range([0, innenB]);
  const band = area<BandPunkt>()
    .x((p) => x(p.monat))
    .y0((p) => y(p.p10Cent))
    .y1((p) => y(p.p90Cent))(punkte as BandPunkt[]);
  const kante = (f: (p: BandPunkt) => number) =>
    line<BandPunkt>()
      .x((p) => x(p.monat))
      .y((p) => y(f(p)))(punkte as BandPunkt[]);
  const median = line<BandPunkt>()
    .x((p) => x(p.monat))
    .y((p) => y(p.p50Cent))(punkte as BandPunkt[]);
  const gewaehlt = aktiv !== null ? punkte[aktiv] : undefined;
  const text = (p: BandPunkt) =>
    `${monatKurz(p.monat as never)}: pessimistisch ${euro(p.p10Cent, true)}, Mitte ${euro(p.p50Cent, true)}, optimistisch ${euro(p.p90Cent, true)}`;
  const xTicks = [punkte[0], punkte[Math.floor((punkte.length - 1) / 2)], punkte.at(-1)].filter(
    (p, i, a): p is BandPunkt => p !== undefined && a.findIndex((q) => q?.monat === p.monat) === i,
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
        onPointerDown={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          const px = ((e.clientX - r.left) / r.width) * breite - RAND.links;
          const monat = x.invert(Math.min(innenB, Math.max(0, px)));
          let best = 0;
          punkte.forEach((p, i) => {
            if (Math.abs(p.monat - monat) < Math.abs((punkte[best] as BandPunkt).monat - monat)) best = i;
          });
          setAktiv(best);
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
                <line x1={0} x2={innenB} y1={y(t)} y2={y(t)} stroke="var(--border-decor)" />
                <text x={-8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="12" fill="var(--text-muted)">
                  {kurzEuro(t)}
                </text>
              </g>
            ))}
            {y(0) >= 0 && y(0) <= innenH ? (
              <line x1={0} x2={innenB} y1={y(0)} y2={y(0)} stroke="var(--text-muted)" />
            ) : null}
            {referenzCent !== undefined ? (
              <g>
                <line
                  x1={0}
                  x2={innenB}
                  y1={y(referenzCent)}
                  y2={y(referenzCent)}
                  stroke="var(--series-2)"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                />
                <text
                  x={innenB}
                  y={y(referenzCent) - 6}
                  textAnchor="end"
                  fontSize="12"
                  fill="var(--text-default)"
                >
                  {referenzName ?? 'Referenz'}
                </text>
              </g>
            ) : null}
            <path d={band ?? ''} fill="var(--series-1)" fillOpacity={0.2} stroke="none" />
            <path
              d={kante((p) => p.p10Cent) ?? ''}
              fill="none"
              stroke="var(--series-1)"
              strokeWidth={1}
              strokeDasharray="2 3"
            />
            <path
              d={kante((p) => p.p90Cent) ?? ''}
              fill="none"
              stroke="var(--series-1)"
              strokeWidth={1}
              strokeDasharray="2 3"
            />
            {(() => {
              const l = punkte[punkte.length - 1] as BandPunkt;
              const marken: Array<[string, number, number]> = [
                ['günstig', l.p90Cent, -5],
                ['Mitte', l.p50Cent, -5],
                ['ungünstig', l.p10Cent, 13],
              ];
              return marken.map(([name, wert, dy]) => (
                <text
                  key={name}
                  x={innenB - 4}
                  y={y(wert) + dy}
                  textAnchor="end"
                  fontSize="12"
                  fill="var(--text-default)"
                >
                  {name}
                </text>
              ));
            })()}
            <path
              d={median ?? ''}
              fill="none"
              stroke="var(--series-1)"
              strokeWidth={2}
              strokeLinejoin="round"
            />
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
              <g>
                <line
                  x1={x(gewaehlt.monat)}
                  x2={x(gewaehlt.monat)}
                  y1={0}
                  y2={innenH}
                  stroke="var(--text-muted)"
                />
                <circle
                  cx={x(gewaehlt.monat)}
                  cy={y(gewaehlt.p50Cent)}
                  r={4.5}
                  fill="var(--series-1)"
                  stroke="var(--bg-raised)"
                  strokeWidth={2}
                />
              </g>
            ) : null}
          </g>
        </svg>
      </div>
      <p className="mt-1 mb-0 min-h-5 text-sm text-muted">{gewaehlt ? text(gewaehlt) : ''}</p>
    </div>
  );
}
