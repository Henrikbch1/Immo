import { useEffect, useRef, useState } from 'react';
import { euro, euroMitVorzeichen } from '../../spiel/texte.ts';
import {
  kurzEuro,
  type WasserfallEingabe,
  wasserfallBalken,
  wasserfallRandLinks,
  wasserfallSkalen,
} from './skalen.ts';

const RAND = { oben: 8, rechts: 96, unten: 28 };
const ZEILE = 34;
const ZEILENHOEHE_TEXT = 15;

/**
 * Wasserfall (waagerecht, eine Wertachse): Anfangsstand, Veränderungen, Endstand. Zuflüsse tragen `--series-1`,
 * Abflüsse `--series-2`, Summen die gedämpfte Textfarbe; jede Zeile nennt den Wert mit Vorzeichen im Text, damit
 * Farbe nie allein trägt. Die Bewegung der Balken ist kurz (80 ms) und entfällt bei reduzierter Bewegung.
 * Die Alternative ist die Tabelle in `Monatsbericht` (Umschalter dort).
 */
export function Wasserfall({
  zeilen,
  beschreibung,
}: {
  zeilen: readonly WasserfallEingabe[];
  /** Eine Zeile Klartext für Screenreader und als sichtbare Zusammenfassung. */
  beschreibung: string;
}) {
  const huelle = useRef<HTMLDivElement>(null);
  const [breite, setBreite] = useState(640);

  useEffect(() => {
    const el = huelle.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(([e]) => e && setBreite(Math.max(300, e.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const balken = wasserfallBalken(zeilen);
  // Der linke Rand richtet sich nach den Beschriftungen; lange Beschriftungen brechen um statt abgeschnitten zu werden.
  const rand = wasserfallRandLinks(
    balken.map((b) => b.label),
    breite,
  );
  const links = rand.links;
  const mehrzeilig = Math.max(1, ...rand.zeilen.map((z) => z.length));
  const zeile = Math.max(ZEILE, mehrzeilig * ZEILENHOEHE_TEXT + 8);
  const innenB = breite - links - RAND.rechts;
  const innenH = balken.length * zeile;
  const hoehe = RAND.oben + innenH + RAND.unten;
  const s = wasserfallSkalen(balken, innenB, innenH);
  const nullX = links + s.x(0);

  return (
    <div ref={huelle} className="w-full min-w-0 overflow-hidden">
      <svg
        width="100%"
        height={hoehe}
        viewBox={`0 0 ${breite} ${hoehe}`}
        preserveAspectRatio="xMinYMin meet"
        role="img"
        aria-label={beschreibung}
        className="block"
      >
        {s.ticks.map((t) => (
          <g key={t}>
            <line
              x1={links + s.x(t)}
              x2={links + s.x(t)}
              y1={RAND.oben}
              y2={RAND.oben + innenH}
              stroke="var(--border-decor)"
            />
            <text x={links + s.x(t)} y={hoehe - 8} textAnchor="middle" fontSize="12" fill="var(--text-muted)">
              {kurzEuro(t)}
            </text>
          </g>
        ))}
        <line x1={nullX} x2={nullX} y1={RAND.oben} y2={RAND.oben + innenH} stroke="var(--text-muted)" />
        {balken.map((b, i) => {
          const labelZeilen = rand.zeilen[i] ?? [b.label];
          const y = RAND.oben + s.zeile(b.schluessel);
          const x1 = links + s.x(Math.min(b.von, b.bis));
          const x2 = links + s.x(Math.max(b.von, b.bis));
          const farbe =
            b.art === 'summe' ? 'var(--text-muted)' : b.wertCent >= 0 ? 'var(--series-1)' : 'var(--series-2)';
          const endeX = links + s.x(Math.max(b.von, b.bis, 0));
          return (
            <g key={b.schluessel}>
              <text
                x={links - 10}
                y={y + s.hoeheZeile / 2 - ((labelZeilen.length - 1) * ZEILENHOEHE_TEXT) / 2}
                textAnchor="end"
                fontSize="13"
                fill="var(--text-default)"
              >
                {labelZeilen.map((z, n) => (
                  <tspan key={z} x={links - 10} dy={n === 0 ? '0.32em' : ZEILENHOEHE_TEXT}>
                    {z}
                  </tspan>
                ))}
              </text>
              <rect
                x={x1}
                y={y}
                width={Math.max(x2 - x1, 2)}
                height={s.hoeheZeile}
                rx={3}
                fill={farbe}
                className="transition-[x,width] duration-75 motion-reduce:transition-none"
              />
              <text
                x={endeX + 8}
                y={y + s.hoeheZeile / 2}
                dy="0.32em"
                fontSize="13"
                fill="var(--text-default)"
              >
                {b.art === 'summe' ? euro(b.wertCent, true) : euroMitVorzeichen(b.wertCent, true)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
