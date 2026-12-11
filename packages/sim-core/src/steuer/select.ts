/** Lesesichten der Steuer-Engine auf den Bestand (Z12): Baujahr, Kaufpreisaufteilung und Objekte eines Jahres. */
import { einheitenVon } from '../bestand/select.ts';
import type { Objekt } from '../bestand/typen.ts';
import { bp } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { type Aufteilung, aufteilen, referenzBodenanteilBp } from './aufteilung.ts';
import type { Steuerjahr } from './typen.ts';

type Quelle = Pick<Spielstand, 'objekte' | 'einheiten' | 'angebote' | 'steuer' | 'verkauf'>;
type MitVerkauf = Pick<Spielstand, 'objekte' | 'verkauf'>;

/**
 * Objekt des Bestands oder, nach dem Verkauf (Z16), sein Archiv: Die Steuer des Verkaufsjahres rechnet mit dem Objekt bis zum
 * Vollzug (INV-04, AfA bis Verkauf).
 */
export function objektOrNull(s: MitVerkauf, objektId: string): Objekt | undefined {
  if (Object.hasOwn(s.objekte, objektId)) return s.objekte[objektId];
  return Object.hasOwn(s.verkauf.vollzogen, objektId) ? s.verkauf.vollzogen[objektId]?.objekt : undefined;
}

/** Vollzugsmonat des Verkaufs, falls das Objekt verkauft ist. */
export function verkauftIm(s: Pick<Spielstand, 'verkauf'>, objektId: string): MonthIndex | undefined {
  return Object.hasOwn(s.verkauf.vollzogen, objektId) ? s.verkauf.vollzogen[objektId]?.monat : undefined;
}

/** Objekte im Bestand und verkaufte Objekte nach Id sortiert. */
export function bestandObjekte(s: MitVerkauf): Objekt[] {
  const ids = new Set([...Object.keys(s.objekte), ...Object.keys(s.verkauf.vollzogen)]);
  return [...ids]
    .sort()
    .map((id) => objektOrNull(s, id))
    .filter((o): o is Objekt => o !== undefined);
}

/** Objekte, die im Jahr schon dir gehörten und nicht vor dem Jahr verkauft wurden (Nutzen-Lasten-Wechsel spätestens im Dezember). */
export function objekteImJahr(s: MitVerkauf, jahr: number): Objekt[] {
  const ende = monthIndex(jahr, 12);
  return bestandObjekte(s).filter((o) => {
    const verkauft = verkauftIm(s, o.id);
    return o.nlw <= ende && (verkauft === undefined || jahrVon(verkauft) >= jahr);
  });
}

/** Fertigstellungsjahr: die Einheit kennt das Baujahr, sonst das Angebot (Wahrheit des Kaufs). */
export function objektBaujahr(s: Pick<Spielstand, 'einheiten' | 'angebote'>, o: Objekt): number {
  const e = einheitenVon(s, o.id)[0];
  if (e) return e.baujahr;
  const a = Object.hasOwn(s.angebote, o.angebotId) ? s.angebote[o.angebotId] : undefined;
  return a ? a.wahr.baujahr : 1_990;
}

/** Aufteilung des Objekts: vertraglich, wenn du sie gesetzt hast, sonst der Referenz-Bodenanteil. */
export function aufteilungVon(s: Quelle, objektId: string): Aufteilung | undefined {
  const o = objektOrNull(s, objektId);
  if (!o) return undefined;
  const vertrag = Object.hasOwn(s.steuer.objekte, objektId) ? s.steuer.objekte[objektId] : undefined;
  return vertrag
    ? aufteilen(o.kaufpreisCent, o.knkCent, bp(vertrag.bodenanteilBp), 'VERTRAG')
    : aufteilen(o.kaufpreisCent, o.knkCent, referenzBodenanteilBp(), 'REFERENZ');
}

export function steuerjahrOrNull(s: Pick<Spielstand, 'steuer'>, jahr: number) {
  return Object.hasOwn(s.steuer.jahre, String(jahr)) ? s.steuer.jahre[String(jahr)] : undefined;
}

/** Hat eine erklärte oder festgesetzte Veranlagung das Objekt schon erfasst? Dann bleibt die Aufteilung unverändert. */
export function aufteilungGesperrt(s: Pick<Spielstand, 'steuer'>, objektId: string): boolean {
  return Object.keys(s.steuer.jahre).some((k) => {
    const j = s.steuer.jahre[k] as Steuerjahr;
    return j.status !== 'ERKLAERUNG_OFFEN' && j.objekte.some((o) => o.objektId === objektId);
  });
}
