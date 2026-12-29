/**
 * Felder für Bedingungen des Ereigniskatalogs (02 §2.15). Jedes Feld ist eine reine Lesefunktion auf den Spielstand und die
 * Kontext-Verweise der Instanz; der Linter in `@immo/data` prüft jeden Feldpfad gegen `EREIGNIS_FELDER`. Felder der
 * verdeckten Wahrheit (INV-09) dürfen Auslöser und Raten steuern, erscheinen aber nie in einer Optionsbedingung.
 */

import { bauteilVon } from '../gebaeude/bauteile.ts';
import { gebaeudeOrNull } from '../gebaeude/select.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { lebenRuhig } from '../spieler/leben.ts';
import { kuendigungsSchwelleCent } from '../vermietung/eskalation.ts';
import { unveraendertSeit } from '../vermietung/mieterhoehung.ts';
import type { Mietvertrag } from '../vermietung/typen.ts';
import { einheitIdFuer } from '../vermietung/uebernahme.ts';
import { leerstandMonate, policeAktiv, policenVonObjekt } from '../versicherung/select.ts';
import { wegVonObjekt } from '../weg/hausgeld.ts';
import type { Feldwert } from './typen.ts';

/** Verweise der Instanz auf den Kontext (`objektId`, `mvId`, `schadenId`, …). */
export type KontextRefs = Readonly<Record<string, string>>;

type Leser = (s: Spielstand, refs: KontextRefs, monat: MonthIndex) => Feldwert | undefined;

function mvVon(s: Spielstand, refs: KontextRefs): Mietvertrag | undefined {
  const id = refs.mvId;
  return id !== undefined && Object.hasOwn(s.mietvertraege, id) ? s.mietvertraege[id] : undefined;
}

function bauteilAusgefallen(
  s: Spielstand,
  refs: KontextRefs,
  typ: 'HEIZUNG' | 'DACH' | 'LEITUNGEN',
): boolean | undefined {
  const g = refs.objektId === undefined ? undefined : gebaeudeOrNull(s, refs.objektId);
  return g ? bauteilVon(g, typ).ausgefallenSeit !== undefined : undefined;
}

export const EREIGNIS_FELDER: Readonly<Record<string, Leser>> = {
  'spieler.leben': (s) => s.spieler.leben !== undefined,
  'spieler.angestellt': (s) => s.spieler.beschaeftigung === 'ANGESTELLT',
  /** Gerade läuft nichts Besonderes (Kurzarbeit, Krankheit, Probezeit …) und nichts wartet auf deine Entscheidung. */
  'spieler.ruhig': (s, _, m) => lebenRuhig(s, m),
  /** Die Schonzeit nach dem Spielstart ist vorbei. */
  'spieler.nachSchonzeit': (s, _, m) => m - s.meta.startMonat >= pw('leben.schonzeit'),
  'einheit.status': (s, r) => {
    const id = r.einheitId ?? (r.objektId ? einheitIdFuer(r.objektId) : undefined);
    return id !== undefined && Object.hasOwn(s.einheiten, id) ? s.einheiten[id]?.status : undefined;
  },
  'einheit.leerMonate': (s, r, m) => (r.objektId ? leerstandMonate(s, r.objektId, m) : undefined),
  'mv.unter': (s, r) => mvVon(s, r)?.unter,
  'mv.rueckstandCent': (s, r) => mvVon(s, r)?.rueckstandCent,
  'mv.kuendigungsreif': (s, r) => {
    const mv = mvVon(s, r);
    return mv ? mv.rueckstandCent >= kuendigungsSchwelleCent(mv) : undefined;
  },
  'mv.art': (s, r) => mvVon(s, r)?.art,
  'mv.monateUnveraendert': (s, r, m) => {
    const mv = mvVon(s, r);
    return mv ? m - unveraendertSeit(mv) : undefined;
  },
  'mv.minderungBp': (s, r) => mvVon(s, r)?.minderungBp ?? 0,
  'gebaeude.baujahr': (s, r) => (r.objektId ? gebaeudeOrNull(s, r.objektId)?.baujahr : undefined),
  'gebaeude.heizungAusgefallen': (s, r) => bauteilAusgefallen(s, r, 'HEIZUNG'),
  'gebaeude.dachAusgefallen': (s, r) => bauteilAusgefallen(s, r, 'DACH'),
  'gebaeude.leitungenAusgefallen': (s, r) => bauteilAusgefallen(s, r, 'LEITUNGEN'),
  'schaden.status': (s, r) => (r.schadenId ? s.versicherung.schaeden[r.schadenId]?.status : undefined),
  'schaden.gefahr': (s, r) => (r.schadenId ? s.versicherung.schaeden[r.schadenId]?.gefahr : undefined),
  'police.art': (s, r) => (r.policeId ? s.versicherung.policen[r.policeId]?.art : undefined),
  'police.vomVersichererGekuendigt': (s, r) =>
    r.policeId ? s.versicherung.policen[r.policeId]?.vomVersichererGekuendigt === true : undefined,
  'projekt.status': (s, r) => (r.projektId ? s.projekte[r.projektId]?.status : undefined),
  'projekt.umfang': (s, r) => (r.projektId ? s.projekte[r.projektId]?.umfang : undefined),
  'projekt.mehrkostenCent': (s, r) => (r.projektId ? s.projekte[r.projektId]?.mehrkostenCent : undefined),
  'projekt.umlageErklaert': (s, r) =>
    r.projektId ? s.projekte[r.projektId]?.umlage !== undefined : undefined,
  'objekt.elementarAktiv': (s, r, m) =>
    r.objektId
      ? policenVonObjekt(s, r.objektId).some((p) => p.art === 'ELEMENTAR' && policeAktiv(p, m))
      : undefined,
  'schaden.betragCent': (s, r) =>
    r.schadenId ? s.versicherung.schaeden[r.schadenId]?.betragCent : undefined,
  'weg.ruecklageAnteilBp': (s, r) => {
    const w = r.objektId ? wegVonObjekt(s, r.objektId) : undefined;
    return w && w.ruecklageSollCent > 0
      ? Math.floor((w.ruecklageCent * 10_000) / w.ruecklageSollCent)
      : undefined;
  },
};

/** Feldpfade für den Linter. */
export const EREIGNIS_FELDPFADE: ReadonlySet<string> = new Set(Object.keys(EREIGNIS_FELDER));

/** Wert eines Feldes; `undefined`, wenn der Kontext fehlt (eine Bedingung auf ein fehlendes Feld ist falsch). */
export function feldWert(
  s: Spielstand,
  refs: KontextRefs,
  monat: MonthIndex,
  pfad: string,
): Feldwert | undefined {
  const leser = Object.hasOwn(EREIGNIS_FELDER, pfad) ? EREIGNIS_FELDER[pfad] : undefined;
  return leser ? leser(s, refs, monat) : undefined;
}
