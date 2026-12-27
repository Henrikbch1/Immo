/**
 * Lesesichten des Gebäudemodells (Z11). Die Sicht für den Spieler enthält nur Wissen und sichtbare Merkmale, nie
 * `zustandWahr` oder `restnutzungWahrMonate` (INV-09, INV-32).
 */
import type { Objekt } from '../bestand/typen.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import {
  alterMonate,
  austauschKostenCent,
  bauteilVon,
  lebensdauerMonate,
  registerWerte,
} from './bauteile.ts';
import type { Bauprojekt, BauteilTyp, BauteilWissen, Gebaeude, ProjektStatus } from './typen.ts';

export function gebaeudeOrNull(s: Pick<Spielstand, 'gebaeude'>, objektId: string): Gebaeude | undefined {
  return Object.hasOwn(s.gebaeude, objektId) ? s.gebaeude[objektId] : undefined;
}

export function projektOrNull(s: Pick<Spielstand, 'projekte'>, id: string): Bauprojekt | undefined {
  return Object.hasOwn(s.projekte, id) ? s.projekte[id] : undefined;
}

/** Projekte eines Objekts, nach Id sortiert. */
export function projekteVonObjekt(s: Pick<Spielstand, 'projekte'>, objektId: string): Bauprojekt[] {
  return Object.keys(s.projekte)
    .sort()
    .map((id) => s.projekte[id] as Bauprojekt)
    .filter((p) => p.objektId === objektId);
}

export const LAUFEND: readonly ProjektStatus[] = ['ANGEKUENDIGT', 'BEAUFTRAGT', 'BAU'];

/** Offenes Projekt für ein Bauteil (alles außer `ABGENOMMEN`). */
export function offenesProjekt(
  s: Pick<Spielstand, 'projekte'>,
  objektId: string,
  bauteil: BauteilTyp,
): Bauprojekt | undefined {
  return projekteVonObjekt(s, objektId).find((p) => p.bauteil === bauteil && p.status !== 'ABGENOMMEN');
}

/** Ist die Heizung ausgefallen und noch nicht ersetzt? Grundlage von E-26 und der Minderung. */
export function heizungAusgefallen(g: Gebaeude): boolean {
  return bauteilVon(g, 'HEIZUNG').ausgefallenSeit !== undefined;
}

/** Minderung durch laufende Bauarbeiten in der Wohnung (innen) oder am Haus (außen), in bp der Kaltmiete. */
export function bauMinderungBp(s: Pick<Spielstand, 'projekte'>, objektId: string): Bp {
  let max = 0;
  for (const p of projekteVonObjekt(s, objektId)) {
    if (p.status !== 'BAU') continue;
    const aussen = p.bauteil === 'DACH' || p.bauteil === 'FASSADE' || p.bauteil === 'FENSTER';
    max = Math.max(max, pw(aussen ? 'building.bau.minderung.AUSSEN' : 'building.bau.minderung.INNEN'));
  }
  return bp(max);
}

/**
 * Mietminderung wegen Mangel in Basispunkten der Kaltmiete (0 ohne Mangel): Heizungsausfall, sichtbare Feuchte (ZF) oder
 * Bauarbeiten, der größte Wert.
 */
export function mangelMinderungBp(
  s: Pick<Spielstand, 'gebaeude' | 'projekte'> & Partial<Pick<Spielstand, 'objekte'>>,
  objektId: string,
): Bp {
  const g = gebaeudeOrNull(s, objektId);
  const heizung = g && heizungAusgefallen(g) ? pw('building.minderung.HEIZUNG') : 0;
  const nass = s.objekte?.[objektId]?.maengel?.some((m) => m.code === 'FEUCHTE' && m.status === 'AKUT');
  const feuchte = nass ? pw('mangel.feuchte.minderung') : 0;
  return bp(Math.max(heizung, feuchte, bauMinderungBp(s, objektId)));
}

export interface BauteilSicht {
  typ: BauteilTyp;
  eigentum: 'SE' | 'GE';
  einbauJahr: number;
  alterJahre: number;
  /** Lebensdauer laut Registry; die verbleibende Nutzung kennst du nur als Spanne. */
  lebensdauerJ: number;
  wissen: BauteilWissen | null;
  /** Erwartete Erneuerung als Spanne in Jahren ab heute (aus Wissen und Lebensdauer; ohne Wissen die ganze Lebensdauer). */
  erneuerungJahreVon: number;
  erneuerungJahreBis: number;
  kostenCent: Cents;
  ausgefallen: boolean;
}

/**
 * Sicht ohne verdeckte Wahrheit: Alter und Wissen sichtbar, `zustandWahr` nie. Steckt in einem Bauteil ein Mangel, den du noch
 * nicht kennst (`objekt.maengel`), stehen hier Lebensdauer und Kosten der Registry statt der des Mangels (ZF).
 */
export function bauteilSichten(
  g: Gebaeude,
  monat: MonthIndex,
  objekt: Pick<Objekt, 'maengel'> | undefined,
): BauteilSicht[] {
  return g.bauteile.map((wahr) => {
    const verdeckt = objekt?.maengel?.some((m) => m.status === 'VERDECKT' && m.bauteil === wahr.typ);
    const b = verdeckt ? { ...wahr, ...registerWerte(wahr.typ) } : wahr;
    const wissen = g.wissen[b.typ] ?? null;
    const alterJ = Math.floor(alterMonate(b, monat) / 12);
    const lebJ = Math.round(lebensdauerMonate(b) / 12);
    let von: number;
    let bis: number;
    if (wissen) {
      // Geschätzter Zustand z mit Spanne ±s: Restnutzung ≈ Lebensdauer × z/100.
      const z1 = Math.max(0, wissen.zustandGeschaetzt - wissen.spanne);
      const z2 = Math.min(100, wissen.zustandGeschaetzt + wissen.spanne);
      von = Math.max(0, roundHalfAwayFromZero((lebJ * z1) / 100));
      bis = Math.max(von, roundHalfAwayFromZero((lebJ * z2) / 100));
    } else {
      von = 0;
      bis = Math.max(0, lebJ - alterJ);
    }
    return {
      typ: b.typ,
      eigentum: b.eigentum,
      einbauJahr: b.einbauJahr,
      alterJahre: alterJ,
      lebensdauerJ: lebJ,
      wissen,
      erneuerungJahreVon: von,
      erneuerungJahreBis: bis,
      kostenCent: austauschKostenCent(g, b),
      ausgefallen: b.ausgefallenSeit !== undefined,
    };
  });
}

/** Fälliges Gemeinschaftseigentum im Planungszeitraum: Austauschkosten für die ganze WEG (Wohnungsanteil ÷ MEA). */
export function faelligeGeKostenGesamtCent(
  g: Gebaeude,
  meaBp: number,
  horizontMonate: number,
): { bauteil: BauteilTyp; gesamtCent: Cents } | null {
  let treffer: { bauteil: BauteilTyp; gesamtCent: Cents } | null = null;
  for (const b of g.bauteile) {
    if (b.eigentum !== 'GE') continue;
    const faellig = b.ausgefallenSeit !== undefined || b.restnutzungWahrMonate <= horizontMonate;
    if (!faellig || meaBp <= 0) continue;
    const gesamt = cents(roundHalfAwayFromZero((austauschKostenCent(g, b) * 10_000) / meaBp));
    if (!treffer || gesamt > treffer.gesamtCent) treffer = { bauteil: b.typ, gesamtCent: gesamt };
  }
  return treffer;
}

export { bauteilplan, iibvSatzCent } from './bauteile.ts';
