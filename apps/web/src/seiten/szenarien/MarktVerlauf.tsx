import { formatProzentAusBp, formatZahl } from '@immo/ui';
import { extent } from 'd3-array';
import { scaleLinear } from 'd3-scale';
import { line } from 'd3-shape';
import { useEffect, useRef, useState } from 'react';
import { monatKurz } from '../../spiel/texte.ts';
import type { Entscheidung, MarktVerlauf as Verlauf, VerlaufPunkt } from './ansicht.ts';

const RAND = { oben: 10, rechts: 16, unten: 26, links: 56 };
const HOEHE = 170;

const ART_TEXT: Record<Entscheidung['art'], string> = {
  KAUF: 'Kauf',
  DARLEHEN: 'Darlehen',
  ANSCHLUSS: 'Anschluss',
};

interface Panel {
  titel: string;
  punkte: readonly VerlaufPunkt[];
  format: (w: number) => string;
  /** Referenzlinie, z. B. 100 beim Preisindex. */
  referenz?: number;
}

/**
 * Marktverlauf eines Szenarios als zwei kleine Diagramme übereinander (eine Achse je Diagramm, keine Doppelachse):
 * Bauzins und Häuserpreisindex auf gemeinsamer Zeitachse über den ganzen Szenariozeitraum. Deine Entscheidungen
 * stehen als senkrechte Marke mit Dreieck und Text darunter, nie nur als Farbe. Pfeiltasten wählen den Monat in beiden
 * Diagrammen zugleich; die Tabelle als Alternative baut die Seite.
 */
export function MarktVerlauf({ verlauf, von, ende }: { verlauf: Verlauf; von: number; ende: number }) {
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

  const monate = verlauf.zins.map((p) => p.monat as number);
  if (monate.length === 0) return null;
  const innenB = breite - RAND.links - RAND.rechts;
  const x = scaleLinear()
    .domain([von, ende === von ? von + 1 : ende])
    .range([0, innenB]);
  const gewaehlt = aktiv !== null ? monate[aktiv] : undefined;
  const wertAm = (ps: readonly VerlaufPunkt[], m: number) => ps.find((p) => p.monat === m)?.wert;
  const panels: Panel[] = [
    { titel: 'Bauzins, 10 Jahre fest', punkte: verlauf.zins, format: (w) => formatProzentAusBp(w) },
    {
      titel: 'Häuserpreise, Start = 100',
      punkte: verlauf.preis,
      format: (w) => formatZahl(w / 100, 1),
      referenz: 10_000,
    },
  ];
  const beschreibe = (m: number) =>
    [
      monatKurz(m as never),
      ...panels.map((p) => {
        const w = wertAm(p.punkte, m);
        return `${p.titel}: ${w === undefined ? 'noch kein Wert' : p.format(w)}`;
      }),
      ...verlauf.entscheidungen.filter((e) => e.monat === m).map((e) => e.text),
    ].join(', ');

  return (
    <div ref={huelle} className="w-full min-w-0 overflow-hidden">
      <div
        role="slider"
        tabIndex={0}
        aria-label="Monat im Marktverlauf wählen (Pfeiltasten links und rechts)"
        aria-valuemin={0}
        aria-valuemax={monate.length - 1}
        aria-valuenow={aktiv ?? 0}
        aria-valuetext={gewaehlt !== undefined ? beschreibe(gewaehlt) : 'Kein Monat gewählt'}
        className="rounded-bedien"
        onBlur={() => setAktiv(null)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') setAktiv((a) => Math.min((a ?? -1) + 1, monate.length - 1));
          else if (e.key === 'ArrowLeft') setAktiv((a) => Math.max((a ?? 1) - 1, 0));
          else if (e.key === 'Home') setAktiv(0);
          else if (e.key === 'End') setAktiv(monate.length - 1);
          else if (e.key === 'Escape') setAktiv(null);
          else return;
          e.preventDefault();
        }}
      >
        {panels.map((p, i) => (
          <PanelSvg
            key={p.titel}
            panel={p}
            x={x}
            breite={breite}
            gewaehlt={gewaehlt}
            entscheidungen={verlauf.entscheidungen}
            mitAchse={i === panels.length - 1}
            von={von}
            ende={ende}
          />
        ))}
      </div>
      <p aria-hidden className="mt-1 mb-0 min-h-5 text-sm text-muted">
        {gewaehlt !== undefined ? beschreibe(gewaehlt) : ''}
      </p>
      {verlauf.entscheidungen.length > 0 ? (
        <ul className="mt-2 mb-0 list-none p-0 text-sm" aria-label="Deine Entscheidungen im Verlauf">
          {verlauf.entscheidungen.map((e) => (
            <li key={`${e.art}-${e.monat}-${e.text}`} className="flex items-center gap-2">
              <Dreieck />
              {e.text}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}

function Dreieck() {
  return (
    <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden className="shrink-0">
      <path d="M5 0 L10 10 L0 10 Z" fill="var(--text-default)" />
    </svg>
  );
}

function PanelSvg({
  panel,
  x,
  breite,
  gewaehlt,
  entscheidungen,
  mitAchse,
  von,
  ende,
}: {
  panel: Panel;
  x: (m: number) => number;
  breite: number;
  gewaehlt: number | undefined;
  entscheidungen: readonly Entscheidung[];
  mitAchse: boolean;
  von: number;
  ende: number;
}) {
  const unten = mitAchse ? RAND.unten : 10;
  const hoehe = HOEHE - (mitAchse ? 0 : RAND.unten - 10);
  const innenB = breite - RAND.links - RAND.rechts;
  const innenH = hoehe - RAND.oben - unten;
  const werte = [
    ...panel.punkte.map((p) => p.wert),
    ...(panel.referenz !== undefined ? [panel.referenz] : []),
  ];
  const [min, max] = (werte.length > 0 ? extent(werte) : [0, 1]) as [number, number];
  const y = scaleLinear()
    .domain([min, max === min ? min + 1 : max])
    .range([innenH, 0])
    .nice(3);
  const pfad = line<VerlaufPunkt>()
    .x((p) => x(p.monat))
    .y((p) => y(p.wert))(panel.punkte as VerlaufPunkt[]);
  const punkt = gewaehlt !== undefined ? panel.punkte.find((p) => p.monat === gewaehlt) : undefined;
  const jahre: number[] = [];
  for (let m = von; m <= ende; m++) if ((m - von) % 12 === 0) jahre.push(m);
  const jahrTicks = jahre.length > 6 ? jahre.filter((_, i) => i % 2 === 0) : jahre;

  return (
    <figure className="m-0 mt-3 first:mt-0">
      <figcaption className="text-sm font-medium">{panel.titel}</figcaption>
      <svg
        width="100%"
        height={hoehe}
        viewBox={`0 0 ${breite} ${hoehe}`}
        preserveAspectRatio="xMinYMin meet"
        aria-hidden
        className="block"
      >
        <g transform={`translate(${RAND.links},${RAND.oben})`}>
          {y.ticks(3).map((t) => (
            <g key={t}>
              <line x1={0} x2={innenB} y1={y(t)} y2={y(t)} stroke="var(--border-decor)" />
              <text x={-8} y={y(t)} dy="0.32em" textAnchor="end" fontSize="12" fill="var(--text-muted)">
                {panel.format(t)}
              </text>
            </g>
          ))}
          {panel.referenz !== undefined ? (
            <line
              x1={0}
              x2={innenB}
              y1={y(panel.referenz)}
              y2={y(panel.referenz)}
              stroke="var(--text-muted)"
              strokeDasharray="4 4"
            />
          ) : null}
          {entscheidungen.map((e) => (
            <g key={`${e.art}-${e.monat}-${e.text}`}>
              <line x1={x(e.monat)} x2={x(e.monat)} y1={0} y2={innenH} stroke="var(--text-default)" />
              <path
                d={`M${x(e.monat)} ${innenH - 9} l5 9 l-10 0 Z`}
                fill="var(--text-default)"
                stroke="var(--bg-raised)"
                strokeWidth={2}
              >
                <title>{`${ART_TEXT[e.art]}: ${e.text}`}</title>
              </path>
            </g>
          ))}
          <path d={pfad ?? ''} fill="none" stroke="var(--series-1)" strokeWidth={2} strokeLinejoin="round" />
          {mitAchse
            ? jahrTicks.map((m) => (
                <text
                  key={m}
                  x={x(m)}
                  y={innenH + 18}
                  textAnchor={x(m) > innenB - 24 ? 'end' : x(m) < 24 ? 'start' : 'middle'}
                  fontSize="12"
                  fill="var(--text-muted)"
                >
                  {monatKurz(m as never)}
                </text>
              ))
            : null}
          {gewaehlt !== undefined ? (
            <line x1={x(gewaehlt)} x2={x(gewaehlt)} y1={0} y2={innenH} stroke="var(--text-muted)" />
          ) : null}
          {punkt ? (
            <circle
              cx={x(punkt.monat)}
              cy={y(punkt.wert)}
              r={4.5}
              fill="var(--series-1)"
              stroke="var(--bg-raised)"
              strokeWidth={2}
            />
          ) : null}
        </g>
      </svg>
    </figure>
  );
}
