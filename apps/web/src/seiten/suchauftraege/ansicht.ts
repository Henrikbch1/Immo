/** Suchaufträge (S-12): Kriterien in Worten, Weg zwischen Marktfilter und Auftrag, Zeilen der Seite. */
import {
  type Cents,
  gleicheKriterien,
  landVonRegion,
  plusMonate,
  type Spielstand,
  type Suchauftrag,
  type Suchkriterien,
  suchauftraege,
  trifft,
  type Welt,
  type WeltLand,
} from '@immo/sim-core';
import { kriterienText } from '../../spiel/suchText.ts';
import { monatLang } from '../../spiel/texte.ts';
import { ALLE_REGIONEN, landAusSuche, landSuche, type MarktSuche } from '../markt/suche.ts';

/** Was ein Auftrag aus dem Filter übernimmt, und welche Filter er nicht kennt. */
export function kriterienAusSuche(s: MarktSuche): { kriterien: Suchkriterien; ohne: string[] } {
  const land = landAusSuche(s.region) as WeltLand | null;
  const kriterien: Suchkriterien = {
    ...(land ? { land } : s.region && s.region !== ALLE_REGIONEN ? { regionId: s.region } : {}),
    ...(s.art ? { art: s.art } : {}),
    ...(s.preisMax !== undefined ? { bisPreisCent: (s.preisMax * 100) as Cents } : {}),
    ...(s.renditeMin !== undefined ? { abRenditeBp: s.renditeMin } : {}),
  };
  const ohne = [
    s.plattform ? 'Plattform' : null,
    s.bestaetigt ? 'Bestätigung' : null,
    s.gesenkt ? 'Preis gesenkt' : null,
    s.lange ? 'Dauer am Markt' : null,
    s.traegt ? 'Trägt sich selbst' : null,
  ].filter((x) => x !== null);
  return { kriterien, ohne };
}

export function sucheAusKriterien(q: Suchkriterien): MarktSuche {
  return {
    region: q.regionId ?? (q.land ? landSuche(q.land) : ALLE_REGIONEN),
    ...(q.art ? { art: q.art } : {}),
    ...(q.bisPreisCent !== undefined ? { preisMax: Math.floor(q.bisPreisCent / 100) } : {}),
    ...(q.abRenditeBp !== undefined ? { renditeMin: q.abRenditeBp } : {}),
  };
}

export const auftragZu = (s: Spielstand, q: Suchkriterien): Suchauftrag | undefined =>
  suchauftraege(s).find((x) => gleicheKriterien(x.kriterien, q));

export interface AuftragZeile {
  id: string;
  titel: string;
  seit: string;
  /** Aktive Angebote, die heute passen, ob neu oder nicht. */
  treffer: number;
  /** „Zuletzt 3 Treffer im Januar 2027.“, `null` vor der ersten Nachricht. */
  zuletzt: string | null;
  pausiert: boolean;
  haeltAn: boolean;
  suche: MarktSuche;
}

/** Die jüngste Nachricht dieses Auftrags. */
function zuletztText(s: Spielstand, q: Suchauftrag): string | null {
  for (let m = s.uhr.monat; m > q.seit; m = plusMonate(m, -1)) {
    const n = s.posteingang[`SUCHAUFTRAG_TREFFER-${m}-${q.id}`];
    if (n)
      return `Zuletzt ${Number(n.params.neu ?? 0) + Number(n.params.gesenkt ?? 0)} Treffer im ${monatLang(m)}.`;
  }
  return null;
}

export function auftragZeilen(s: Spielstand, welt: Welt): AuftragZeile[] {
  const landVon = landVonRegion(welt);
  const aktiv = Object.values(s.angebote).filter((a) => a.status === 'AKTIV');
  return suchauftraege(s).map((q) => ({
    id: q.id,
    titel: kriterienText(q.kriterien, welt.regionen.find((r) => r.id === q.kriterien.regionId)?.name),
    seit: monatLang(q.seit),
    treffer: aktiv.filter((a) => trifft(a, q.kriterien, landVon.get(a.regionId))).length,
    zuletzt: zuletztText(s, q),
    pausiert: q.pausiert === true,
    haeltAn: q.haeltAn === true,
    suche: sucheAusKriterien(q.kriterien),
  }));
}
