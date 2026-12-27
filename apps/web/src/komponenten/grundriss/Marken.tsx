import type { Stelle } from '@immo/sim-core';
import type { MouseEvent } from 'react';
import './grundriss.css';

export interface Marke {
  stelle: Stelle;
  x: number;
  y: number;
  stand: 'OFFEN' | 'GESEHEN' | 'ANGESTRICHEN';
  gewaehlt: boolean;
}

export interface MarkenProps {
  marken: readonly Marke[];
  /** Maßstab der Zeichnung in Einheiten je Pixel: Marken sind auf jedem Gerät gleich groß. */
  jePx: number;
  /** Drehung der Zeichnung in Grad, damit der Haken gerade steht. */
  drehung?: number;
  waehle?: ((stelle: Stelle) => void) | undefined;
}

/** Halbe Trefferfläche in Pixeln: 44 px im Durchmesser. */
const ZIEL = 22;

/**
 * Die Stellen des Rundgangs auf einer Zeichnung (ZR T7): offen ein Ring, gesehen ein Punkt, angestrichen ein Haken in Karmin. Die
 * Marken sind eine Abkürzung für Maus und Finger; die Liste daneben hat dieselben Stellen für Tastatur und Vorlesen. Liegen zwei
 * Trefferflächen übereinander, gewinnt die nähere Marke.
 */
export function Marken({ marken, jePx, drehung = 0, waehle }: MarkenProps) {
  const klick = (e: MouseEvent<SVGGElement>) => {
    let beste: { stelle: Stelle; d: number } | null = null;
    for (const el of e.currentTarget.querySelectorAll<SVGGElement>('[data-stelle]')) {
      const r = el.getBoundingClientRect();
      const d = Math.hypot(r.x + r.width / 2 - e.clientX, r.y + r.height / 2 - e.clientY);
      if (!beste || d < beste.d) beste = { stelle: el.dataset.stelle as Stelle, d };
    }
    if (beste) waehle?.(beste.stelle);
  };
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Abkürzung mit der Maus, die Liste daneben ist bedienbar
    <g className={waehle ? 'marken waehlbar-marken' : 'marken'} onClick={waehle ? klick : undefined}>
      {marken.map((m) => (
        <g
          key={m.stelle}
          data-stelle={m.stelle}
          data-stand={m.stand}
          transform={`translate(${m.x} ${m.y}) rotate(${-drehung}) scale(${jePx})`}
          className={`marke ${m.stand.toLowerCase()}`}
        >
          <circle r={ZIEL} className="ziel" />
          {m.gewaehlt ? <circle r={15} className="wahl" /> : null}
          {m.stand === 'ANGESTRICHEN' ? (
            <>
              <path d="M-8 0L-2 7L10 -9" className="hof" />
              <path d="M-8 0L-2 7L10 -9" className="haken" />
            </>
          ) : (
            <circle r={m.stand === 'OFFEN' ? 8 : 6.5} className="punkt" />
          )}
        </g>
      ))}
    </g>
  );
}
