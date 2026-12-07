/**
 * Ansicht des Debriefs (S-36, O-09 Phase E, Z12): fünf Karten nach dem After Action Review. Die Karten selbst rechnen nichts;
 * hier steht, welche Karten die Sequenz hat, wo sie fortsetzt und was auf Karte 2 (geplant) und 5 (Vorsatz) steht.
 * Nicht Teil von Z12: Schattenrechnung (AK-O09-3: ohne Informationsstand-Snapshot zeigt das Spiel sie nicht, statt zu raten).
 */
import { jahresabschlussOrNull, jahrVon, type Spielstand } from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';
import {
  berichtAnsicht,
  type ChronikZeile,
  chronikZeilen,
  type FristKurz,
  fristenImJahr,
  type JahresberichtAnsicht,
  type RasterAnsicht,
} from '../berichte/ansicht.ts';

export {
  type JahresberichtSuche as DebriefSuche,
  jahresberichtSucheAus as debriefSucheAus,
} from '../berichte/ansicht.ts';

export const KARTEN = 5;
const MAX_VORSCHLAEGE = 3;

export interface GeplantAnsicht {
  /** Jahr, dessen Vorsatz hier steht (das Vorjahr). */
  vorjahr: number;
  vorsatz: string | null;
  erwartungen: string[];
}

export interface DebriefAnsicht {
  bericht: JahresberichtAnsicht;
  jahr: number;
  /** Karten der Sequenz (Indizes 0 bis 4); ohne Objekt entfallen die mittleren. */
  karten: number[];
  /** Position in `karten`, an der die Sequenz beginnt (zuletzt gezeigte Karte, wenn unterbrochen). */
  startPosition: number;
  status: JahresberichtAnsicht['debrief'];
  geplant: GeplantAnsicht;
  chronik: ChronikZeile[];
  vorschlaege: string[];
  vorsatz: string;
  naechstesJahr: number;
  fristen: FristKurz[];
  /** Hinweis, dass es für den Debrief keine Schattenrechnung gibt. */
  raster: RasterAnsicht[];
}

function erwartungen(s: Spielstand, jahr: number): string[] {
  return Object.keys(s.objekte)
    .sort()
    .flatMap((id) => {
      const o = s.objekte[id];
      const e = o ? s.deals[o.dealId]?.erwartung : undefined;
      if (!o || !e || jahrVon(o.nlw) > jahr || jahrVon(o.nlw) < jahr - 1) return [];
      return [
        `Objekt ${id}: Beim Kauf hast du ${euro(e.kaltmieteCent, true)} Kaltmiete und ${euro(e.cfVorSteuernCent, true)} Cashflow vor Steuern im Monat erwartet.`,
      ];
    });
}

export function debriefAnsicht(s: Spielstand, jahr: number): DebriefAnsicht | null {
  const bericht = berichtAnsicht(s, jahr);
  const z = jahresabschlussOrNull(s, jahr);
  if (!bericht || !z) return null;
  const karten = bericht.ohneObjekt ? [0, 4] : [0, 1, 2, 3, 4];
  const gemerkt = karten.indexOf(z.karte);
  const vor = jahresabschlussOrNull(s, jahr - 1);
  return {
    bericht,
    jahr,
    karten,
    startPosition: z.debrief === 'ABGESCHLOSSEN' || gemerkt < 0 ? 0 : gemerkt,
    status: z.debrief,
    geplant: { vorjahr: jahr - 1, vorsatz: vor?.vorsatz ?? null, erwartungen: erwartungen(s, jahr) },
    chronik: chronikZeilen(s, jahr),
    vorschlaege: bericht.raster
      .filter((r) => r.stufe === 'SCHWACH' || r.stufe === 'MITTEL')
      .sort((a, b) => (a.stufe === b.stufe ? 0 : a.stufe === 'SCHWACH' ? -1 : 1))
      .slice(0, MAX_VORSCHLAEGE)
      .map((r) => r.vorschlag),
    vorsatz: z.vorsatz ?? '',
    naechstesJahr: jahr + 1,
    fristen: fristenImJahr(s, jahr + 1).slice(0, 3),
    raster: bericht.raster,
  };
}
