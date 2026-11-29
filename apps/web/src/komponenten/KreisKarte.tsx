import type { GebietCollection } from '@immo/geo';
import { geoIdentity, geoPath } from 'd3-geo';
import { useMemo } from 'react';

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

/** SVG-Muster für die Schraffur; einmal je Seite einbinden (Karte und Legende teilen es). */
export function SchraffurMuster() {
  return (
    <pattern
      id={SCHRAFFUR_ID}
      patternUnits="userSpaceOnUse"
      width="6"
      height="6"
      patternTransform="rotate(45)"
    >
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
}: {
  kreise: GebietCollection;
  laender: GebietCollection;
  darstellung: (ars: string) => KreisDarstellung;
  /** ARS des hervorgehobenen Kreises (5 Stellen) oder Landes (2 Stellen). */
  ausgewaehlt?: string | undefined;
  onWaehle: (ars: string) => void;
  beschreibung: string;
}) {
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
      viewBox={`0 0 ${BREITE} ${HOEHE}`}
      role="img"
      aria-label={beschreibung}
      className="block h-auto w-full max-w-[520px]"
    >
      <defs>
        <SchraffurMuster />
      </defs>
      <g aria-hidden>
        {pfade.kreise.map((k) => {
          const dar = darstellung(k.ars);
          return (
            // biome-ignore lint/a11y/noStaticElementInteractions: Mausweg; der Tastaturweg ist die Gebietstabelle.
            <g key={k.ars} onClick={() => onWaehle(k.ars)} className="cursor-pointer">
              <title>{`${k.name}. ${dar.text}`}</title>
              <path
                d={k.d}
                className={`${KARTEN_FUELLUNG[dar.fuellung]} stroke-page hover:opacity-80`}
                strokeWidth={0.6}
              />
              {dar.schraffur ? <path d={k.d} fill={`url(#${SCHRAFFUR_ID})`} pointerEvents="none" /> : null}
            </g>
          );
        })}
        <g pointerEvents="none" fill="none" className="stroke-fg" strokeWidth={1.1} strokeLinejoin="round">
          {pfade.laender.map((l) => (
            <path key={l.ars} d={l.d} />
          ))}
        </g>
        {auswahlPfad ? (
          <g pointerEvents="none" fill="none" strokeLinejoin="round">
            <path d={auswahlPfad.d} className="stroke-page" strokeWidth={6} />
            <path d={auswahlPfad.d} className="stroke-fg" strokeWidth={3} />
          </g>
        ) : null}
      </g>
    </svg>
  );
}
