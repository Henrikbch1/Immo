/** Lesesichten der Steuer-Engine auf den Bestand (Z12): Baujahr, Kaufpreisaufteilung und Objekte eines Jahres. */
import type { Objekt } from '../bestand/typen.ts';
import { bp } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { einheitIdFuer } from '../vermietung/uebernahme.ts';
import { type Aufteilung, aufteilen, referenzBodenanteilBp } from './aufteilung.ts';
import type { Steuerjahr } from './typen.ts';

type Quelle = Pick<Spielstand, 'objekte' | 'einheiten' | 'angebote' | 'steuer'>;

export function objektOrNull(s: Pick<Spielstand, 'objekte'>, objektId: string): Objekt | undefined {
  return Object.hasOwn(s.objekte, objektId) ? s.objekte[objektId] : undefined;
}

/** Objekte im Bestand nach Id sortiert. */
export function bestandObjekte(s: Pick<Spielstand, 'objekte'>): Objekt[] {
  return Object.keys(s.objekte)
    .sort()
    .map((id) => s.objekte[id] as Objekt);
}

/** Objekte, die im Jahr schon dir gehörten (Nutzen-Lasten-Wechsel spätestens im Dezember des Jahres). */
export function objekteImJahr(s: Pick<Spielstand, 'objekte'>, jahr: number): Objekt[] {
  const ende = monthIndex(jahr, 12);
  return bestandObjekte(s).filter((o) => o.nlw <= ende);
}

/** Fertigstellungsjahr: die Einheit kennt das Baujahr, sonst das Angebot (Wahrheit des Kaufs). */
export function objektBaujahr(s: Pick<Spielstand, 'einheiten' | 'angebote'>, o: Objekt): number {
  const e = Object.hasOwn(s.einheiten, einheitIdFuer(o.id)) ? s.einheiten[einheitIdFuer(o.id)] : undefined;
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
