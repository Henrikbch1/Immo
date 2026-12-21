/**
 * Ansicht des Lektionsspielers (S-35, Z20 T3). Der Fall der Lektion kommt aus dem Beispiel oder, auf Wunsch, aus dem
 * eigenen Spiel (nur Spieler-Sicht, INV-09). Rechnungen laufen über `lektion/rechnungen.ts`.
 */
import { type FallFeld, LEKTIONEN, type Lektion, type LektionSchritt } from '@immo/content';
import { type RegionStatisch, type Spielstand, spielerSicht } from '@immo/sim-core';
import { BEISPIEL_FALL, type Fall, fallAusSicht } from '../../lektion/rechnungen.ts';

export function startFall(l: Lektion, eigener?: Fall | null): Fall {
  return eigener ? { ...eigener } : { ...BEISPIEL_FALL, ...l.fall };
}

/** Wert eines Reglers: auf die Spanne und das Raster des Reglers gesetzt. */
export function reglerWert(s: Extract<LektionSchritt, { art: 'REGLER' }>, wert: number): number {
  const [von, bis] = s.spanne;
  const geklemmt = Math.min(bis, Math.max(von, wert));
  return von + Math.round((geklemmt - von) / s.schritt) * s.schritt;
}

export function setzeFeld(f: Fall, feld: FallFeld, wert: number): Fall {
  return { ...f, [feld]: wert };
}

/** Rechnet die Lektion mit einer Wohnung? Der Rechtsform-Vergleich nutzt nur Überschuss und Einkommen (Z22). */
export function mitObjekt(l: Lektion): boolean {
  return l.schritte.some((s) => s.art === 'RECHNUNG' && s.funktion !== 'RECHTSFORM');
}

export interface EigenerFall {
  fall: Fall;
  /** Woher die Zahlen kommen, als Satzteil: „deinem Objekt in Bremen“. */
  herkunft: string;
}

/**
 * Fall aus dem Spiel: erst eigene Objekte (über das gekaufte Angebot), dann das erste offene Angebot im Markt.
 * `null`, wenn es kein Spiel gibt oder kein Angebot genug Werte hat.
 */
export function eigenerFall(s: Spielstand | null, regionen: readonly RegionStatisch[]): EigenerFall | null {
  if (!s) return null;
  const eigene = Object.values(s.objekte)
    .map((o) => s.deals[o.dealId]?.angebotId)
    .filter((id): id is string => Boolean(id && Object.hasOwn(s.angebote, id)));
  const offene = Object.keys(s.angebote)
    .filter((id) => s.angebote[id]?.status === 'AKTIV')
    .sort();
  for (const [ids, wort] of [
    [eigene, 'deinem Objekt'],
    [offene, 'einem Angebot'],
  ] as const) {
    for (const id of ids) {
      const sicht = spielerSicht(s, id);
      const region = regionen.find((r) => r.id === sicht.regionId);
      const fall = fallAusSicht(sicht, region);
      if (fall) return { fall, herkunft: `${wort} in ${region?.name ?? 'deiner Region'}` };
    }
  }
  return null;
}

export function naechsteLektion(id: string): Lektion | undefined {
  const i = LEKTIONEN.findIndex((l) => l.id === id);
  return i >= 0 ? LEKTIONEN[i + 1] : undefined;
}

export function dauerText(minuten: number): string {
  return `etwa ${minuten} Minuten`;
}
