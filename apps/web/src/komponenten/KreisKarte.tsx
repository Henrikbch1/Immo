import type { GebietCollection } from '@immo/geo';
import { geoIdentity, geoPath } from 'd3-geo';
import {
  type PointerEvent as ReactPointerEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';

/** Füllklassen der Karte (nur semantische Tokens). */
export const KARTEN_FUELLUNG = {
  d1: 'fill-karte-d1',
  d2: 'fill-karte-d2',
  d3: 'fill-karte-d3',
  d4: 'fill-karte-d4',
  d5: 'fill-karte-d5',
  keine: 'fill-karte-keine',
  teil: 'fill-karte-teil',
  ganz: 'fill-karte-ganz',
  offen: 'fill-karte-offen',
} as const;
export type KartenFuellung = keyof typeof KARTEN_FUELLUNG;

export interface KreisDarstellung {
  fuellung: KartenFuellung;
  /** Zusätzliche Schraffur, damit der Status nicht nur über Farbe läuft. */
  schraffur?: boolean;
  /** Text für den Tooltip, z. B. „Mietpreisbremse: in einzelnen Gemeinden“. */
  text: string;
}

const BREITE = 600;
const HOEHE = 800;
export const SCHRAFFUR_ID = 'kreiskarte-schraffur';

/** Sichtfenster der Karte in SVG-Einheiten (viewBox). */
export interface Ansicht {
  x: number;
  y: number;
  w: number;
  h: number;
}

const GANZ: Ansicht = { x: 0, y: 0, w: BREITE, h: HOEHE };
const MAX_ZOOM = 12;

function begrenze(a: Ansicht): Ansicht {
  const w = Math.min(BREITE, Math.max(BREITE / MAX_ZOOM, a.w));
  const h = (w / BREITE) * HOEHE;
  return {
    x: Math.min(BREITE - w, Math.max(0, a.x)),
    y: Math.min(HOEHE - h, Math.max(0, a.y)),
    w,
    h,
  };
}

/** Zoom um einen Punkt (SVG-Koordinaten); faktor > 1 vergrößert. */
function zoomeUm(a: Ansicht, px: number, py: number, faktor: number): Ansicht {
  const w = a.w / faktor;
  const k = Math.min(BREITE, Math.max(BREITE / MAX_ZOOM, w)) / a.w;
  return begrenze({ x: px - (px - a.x) * k, y: py - (py - a.y) * k, w: a.w * k, h: a.h * k });
}

/** Zustand von Zoom und Verschiebung der großen Karte. */
export function useKartenAnsicht() {
  const [ansicht, setAnsicht] = useState<Ansicht>(GANZ);
  const zuruecksetzen = useCallback(() => setAnsicht(GANZ), []);
  const zoomMitte = useCallback(
    (faktor: number) => setAnsicht((a) => zoomeUm(a, a.x + a.w / 2, a.y + a.h / 2, faktor)),
    [],
  );
  return { ansicht, setAnsicht, zuruecksetzen, zoomMitte, veraendert: ansicht.w !== BREITE };
}

/** SVG-Muster für die Schraffur; einmal je Seite einbinden (Karte und Legende teilen es). */
export function SchraffurMuster({ id = SCHRAFFUR_ID }: { id?: string }) {
  return (
    <pattern id={id} patternUnits="userSpaceOnUse" width="6" height="6" patternTransform="rotate(45)">
      <line x1="0" y1="0" x2="0" y2="6" className="stroke-fg" strokeWidth="1.5" />
    </pattern>
  );
}

/**
 * Kreiskarte (K-13, einfache Form): Kreise gefüllt nach Kennzahl, Ländergrenzen als Linie darüber.
 * Klick wählt einen Kreis. Die Karte ist ein Bild mit Beschreibung; der Tastaturweg ist die Tabelle.
 */
export function KreisKarte({
  kreise,
  laender,
  darstellung,
  ausgewaehlt,
  onWaehle,
  beschreibung,
  zoom,
  musterId = SCHRAFFUR_ID,
  className = 'block h-auto w-full max-w-[760px]',
}: {
  kreise: GebietCollection;
  laender: GebietCollection;
  darstellung: (ars: string) => KreisDarstellung;
  /** ARS des hervorgehobenen Kreises (5 Stellen) oder Landes (2 Stellen). */
  ausgewaehlt?: string | undefined;
  onWaehle: (ars: string) => void;
  beschreibung: string;
  /** Zoom und Verschieben (Mausrad, Pinch, Ziehen); ohne Angabe ist die Karte starr. */
  zoom?: { ansicht: Ansicht; onAnsicht: (a: Ansicht) => void };
  /** Eigene Muster-ID, wenn mehrere Karten gleichzeitig im Dokument stehen. */
  musterId?: string;
  className?: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const zeiger = useRef(new Map<number, { x: number; y: number }>());
  const gezogen = useRef(false);
  const ansicht = zoom?.ansicht ?? GANZ;
  const ansichtRef = useRef(ansicht);
  ansichtRef.current = ansicht;
  const onAnsicht = zoom?.onAnsicht;
  const zoombar = onAnsicht !== undefined;

  /** Bildschirmpunkt in SVG-Koordinaten. */
  const inSvg = (cx: number, cy: number) => {
    const svg = svgRef.current;
    const m = svg?.getScreenCTM();
    if (!svg || !m) return { x: ansichtRef.current.x, y: ansichtRef.current.y };
    const p = new DOMPoint(cx, cy).matrixTransform(m.inverse());
    return { x: p.x, y: p.y };
  };

  // Mausrad braucht einen nicht passiven Listener, damit die Seite nicht mitscrollt.
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg || !onAnsicht) return;
    const rad = (e: WheelEvent) => {
      e.preventDefault();
      const p = inSvg(e.clientX, e.clientY);
      onAnsicht(zoomeUm(ansichtRef.current, p.x, p.y, e.deltaY < 0 ? 1.25 : 0.8));
    };
    svg.addEventListener('wheel', rad, { passive: false });
    return () => svg.removeEventListener('wheel', rad);
  });

  const zeigerAb = (e: ReactPointerEvent<SVGSVGElement>) => {
    if (!zoombar) return;
    zeiger.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    gezogen.current = false;
  };
  const zeigerBewegt = (e: ReactPointerEvent<SVGSVGElement>) => {
    const alt = zeiger.current.get(e.pointerId);
    const svg = svgRef.current;
    if (!zoombar || !onAnsicht || !alt || !svg) return;
    const neu = { x: e.clientX, y: e.clientY };
    const a = ansichtRef.current;
    const skala = svg.getScreenCTM()?.a ?? 1;
    if (zeiger.current.size >= 2) {
      const andere = [...zeiger.current.entries()].find(([id]) => id !== e.pointerId)?.[1];
      if (!andere) return;
      const vorher = Math.hypot(alt.x - andere.x, alt.y - andere.y);
      const jetzt = Math.hypot(neu.x - andere.x, neu.y - andere.y);
      zeiger.current.set(e.pointerId, neu);
      gezogen.current = true;
      if (vorher > 0 && jetzt > 0) {
        const mitte = inSvg((neu.x + andere.x) / 2, (neu.y + andere.y) / 2);
        onAnsicht(zoomeUm(a, mitte.x, mitte.y, jetzt / vorher));
      }
      return;
    }
    const dx = neu.x - alt.x;
    const dy = neu.y - alt.y;
    if (!gezogen.current && Math.hypot(dx, dy) < 5) return;
    if (!gezogen.current) svg.setPointerCapture(e.pointerId);
    gezogen.current = true;
    zeiger.current.set(e.pointerId, neu);
    onAnsicht(begrenze({ ...a, x: a.x - dx / skala, y: a.y - dy / skala }));
  };
  const zeigerAuf = (e: ReactPointerEvent<SVGSVGElement>) => {
    zeiger.current.delete(e.pointerId);
  };

  const pfade = useMemo(() => {
    const projektion = geoIdentity().reflectY(true).fitSize([BREITE, HOEHE], laender);
    const pfad = geoPath(projektion);
    return {
      kreise: kreise.features.map((f) => ({
        ars: f.properties.ars,
        name: f.properties.name,
        d: pfad(f) ?? '',
      })),
      laender: laender.features.map((f) => ({ ars: f.properties.ars, d: pfad(f) ?? '' })),
    };
  }, [kreise, laender]);

  const auswahlPfad = ausgewaehlt
    ? ausgewaehlt.length === 2
      ? pfade.laender.find((l) => l.ars === ausgewaehlt)
      : pfade.kreise.find((k) => k.ars === ausgewaehlt)
    : undefined;

  return (
    <svg
      ref={svgRef}
      viewBox={`${ansicht.x} ${ansicht.y} ${ansicht.w} ${ansicht.h}`}
      role="img"
      aria-label={beschreibung}
      className={className}
      style={zoombar ? { touchAction: 'none' } : undefined}
      onPointerDown={zeigerAb}
      onPointerMove={zeigerBewegt}
      onPointerUp={zeigerAuf}
      onPointerCancel={zeigerAuf}
    >
      <defs>
        <SchraffurMuster id={musterId} />
      </defs>
      <g aria-hidden>
        {pfade.kreise.map((k) => {
          const dar = darstellung(k.ars);
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: Mausweg; der Tastaturweg ist die Gebietstabelle.
            <g
              key={k.ars}
              onClick={() => {
                if (!gezogen.current) onWaehle(k.ars);
              }}
              className="cursor-pointer"
            >
              <title>{`${k.name}. ${dar.text}`}</title>
              <path
                d={k.d}
                className={`${KARTEN_FUELLUNG[dar.fuellung]} stroke-page hover:opacity-80`}
                strokeWidth={0.6}
                vectorEffect="non-scaling-stroke"
              />
              {dar.schraffur ? <path d={k.d} fill={`url(#${musterId})`} pointerEvents="none" /> : null}
            </g>
          );
        })}
        <g pointerEvents="none" fill="none" className="stroke-fg" strokeWidth={1.1} strokeLinejoin="round">
          {pfade.laender.map((l) => (
            <path key={l.ars} d={l.d} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        {auswahlPfad ? (
          <g pointerEvents="none" fill="none" strokeLinejoin="round">
            <path
              d={auswahlPfad.d}
              className="stroke-page"
              strokeWidth={6}
              vectorEffect="non-scaling-stroke"
            />
            <path d={auswahlPfad.d} className="stroke-fg" strokeWidth={3} vectorEffect="non-scaling-stroke" />
          </g>
        ) : null}
      </g>
    </svg>
  );
}
