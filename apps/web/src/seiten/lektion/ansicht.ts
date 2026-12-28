/**
 * Ansicht des Lektionsspielers (S-35, Z20 T3). Der Fall der Lektion kommt aus dem Beispiel oder, auf Wunsch, aus dem
 * eigenen Spiel (nur Spieler-Sicht, INV-09). Rechnungen laufen über `lektion/rechnungen.ts`.
 */
import {
  type FallFeld,
  LEKTIONEN_JE_BEREICH,
  type Lektion,
  type LektionBereich,
  type LektionSchritt,
} from '@immo/content';
import { type RegionStatisch, type Spielstand, spielerSicht } from '@immo/sim-core';
import { BEISPIEL_FALL, type Fall, fallAusSicht } from '../../lektion/rechnungen.ts';

export function startFall(l: Lektion, eigener?: Fall | null): Fall {
  return eigener ? { ...eigener } : { ...BEISPIEL_FALL, ...l.fall };
}

/**
 * Spanne eines Reglers. Liegt der Startwert (eigene Zahlen) außerhalb, reicht sie im Raster bis ein Zehntel über ihn
 * hinaus, damit Regler und Rechnung denselben Wert zeigen und beide Richtungen offen bleiben.
 */
export function reglerSpanne(
  s: Pick<Extract<LektionSchritt, { art: 'REGLER' }>, 'spanne' | 'schritt'>,
  start: number,
): [number, number] {
  const [von, bis] = s.spanne;
  const raster = (weite: number) => Math.ceil(weite / s.schritt) * s.schritt;
  if (start < von) return [Math.max(0, von - raster(von - start * 0.9)), bis];
  if (start > bis) return [von, bis + raster(start * 1.1 - bis)];
  return [von, bis];
}

export function setzeFeld(f: Fall, feld: FallFeld, wert: number): Fall {
  return { ...f, [feld]: wert };
}

/** Bereiche der Akademie mit Namen und einem Satz, was man dort lernt. */
export const BEREICH: Readonly<Record<LektionBereich, { titel: string; text: string }>> = {
  RECHNEN: { titel: 'Rechnen', text: 'Rendite, Cashflow, Nebenkosten und was der Zins damit macht.' },
  WOHNUNG: {
    titel: 'Wohnung und Haus lesen',
    text: 'Grundriss, Licht, Fläche, Ausstattung und die Bauteile, die Geld kosten.',
  },
  LAGE: { titel: 'Lage lesen', text: 'Vom Leerstand der Stadt bis zum Lärm vor dem Schlafzimmer.' },
  VERMIETEN: {
    titel: 'Vermieten',
    text: 'Wer welche Wohnung sucht, wie du Mieter findest und wann du die Miete erhöhst.',
  },
  UNTERLAGEN: {
    titel: 'Unterlagen lesen',
    text: 'Energieausweis, Hausgeld, Handwerkerangebote und Verkaufsunterlagen.',
  },
  FINANZIEREN: {
    titel: 'Finanzieren und entscheiden',
    text: 'Was die Bank sehen will, wie viel Puffer bleibt und wann du absagst.',
  },
};

/** Braucht die Lektion einen Fall? Lektionen nur mit Zeichnungen und Tabellen zeigen keine Rechenzeile. */
export function mitRechnung(l: Lektion): boolean {
  return l.schritte.some((s) => s.art === 'RECHNUNG');
}

/** Überschrift eines Schritts nach „Schritt 2 von 6“. */
export function schrittTitel(s: LektionSchritt): string {
  switch (s.art) {
    case 'RECHNUNG':
    case 'LISTE':
    case 'TABELLE':
    case 'PLAN':
      return `: ${s.titel}`;
    case 'SUCHBILD':
      return ': Suchbild';
    case 'VERGLEICH':
      return ': Vergleich';
    case 'FRAGE':
      return ': Abschlussfrage';
    default:
      return '';
  }
}

/** Platz der Lektion in ihrem Bereich: „Lektion 2 von 5“. */
export function platz(l: Lektion): { nr: number; von: number } {
  const liste = LEKTIONEN_JE_BEREICH.find((b) => b.bereich === l.bereich)?.lektionen ?? [];
  return { nr: liste.findIndex((x) => x.id === l.id) + 1, von: liste.length };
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

/** Nächste Lektion im selben Bereich, danach die erste des nächsten Bereichs. */
export function naechsteLektion(id: string): Lektion | undefined {
  const alle = LEKTIONEN_JE_BEREICH.flatMap((b) => b.lektionen);
  const i = alle.findIndex((l) => l.id === id);
  return i >= 0 ? alle[i + 1] : undefined;
}

export function dauerText(minuten: number): string {
  return `etwa ${minuten} Minuten`;
}
