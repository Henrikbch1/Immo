/**
 * Umlage eines abgenommenen Projekts auf den Mietvertrag (§ 559 ff. BGB): sammelt Wohnfläche, Miete, bisherige Umlagen und
 * Förderung aus dem Spielstand und ruft die reine Rechnung auf. Eine Wohnung je Objekt (`einheitIdFuer`).
 */
import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { staffelLaeuft } from '../vermietung/mietart.ts';
import type { Mietvertrag } from '../vermietung/typen.ts';
import { einheitIdFuer } from '../vermietung/uebernahme.ts';
import { gesamtkostenCent } from './massnahmen.ts';
import { gebaeudeOrNull, projekteVonObjekt } from './select.ts';
import type { Bauprojekt } from './typen.ts';
import {
  berechneUmlage,
  type ModernisierungsUmlage,
  type UmlageEingabe,
  type UmlageVerfahren,
} from './umlage559.ts';

export type UmlageSperre =
  | 'KEIN_PROJEKT'
  | 'KEIN_MIETVERTRAG'
  | 'ERHOEHUNG_LAEUFT'
  | 'BEREITS_ERKLAERT'
  | 'KEINE_MODERNISIERUNG';

export interface ProjektUmlage {
  mvId?: string;
  eingabe?: UmlageEingabe;
  ergebnis?: ModernisierungsUmlage;
  sperre?: UmlageSperre;
}

/** Projekte eines Objekts, auf die noch keine Umlage erklärt wurde (abgenommene Modernisierungen). */
export function umlagefaehigeProjekte(s: Pick<Spielstand, 'projekte'>, objektId: string): Bauprojekt[] {
  return projekteVonObjekt(s, objektId).filter(
    (p) => p.status === 'ABGENOMMEN' && p.umfang === 'MODERNISIERUNG' && p.umlage === undefined,
  );
}

export function pruefeProjektUmlage(
  s: Spielstand,
  p: Bauprojekt,
  verfahren: UmlageVerfahren,
  monat: MonthIndex = s.uhr.monat,
): ProjektUmlage {
  if (p.status !== 'ABGENOMMEN') return { sperre: 'KEIN_PROJEKT' };
  if (p.umfang !== 'MODERNISIERUNG') return { sperre: 'KEINE_MODERNISIERUNG' };
  if (p.umlage !== undefined) return { sperre: 'BEREITS_ERKLAERT' };
  const g = gebaeudeOrNull(s, p.objektId);
  const e = Object.hasOwn(s.einheiten, einheitIdFuer(p.objektId))
    ? s.einheiten[einheitIdFuer(p.objektId)]
    : undefined;
  const mv: Mietvertrag | undefined =
    e?.mvId && Object.hasOwn(s.mietvertraege, e.mvId) ? s.mietvertraege[e.mvId] : undefined;
  if (!g || !e || !mv || e.status !== 'AKTIV') return { sperre: 'KEIN_MIETVERTRAG' };
  if (mv.vormerkung !== undefined) return { mvId: mv.id, sperre: 'ERHOEHUNG_LAEUFT' };
  const eingabe: UmlageEingabe = {
    verfahren,
    kostenCent: gesamtkostenCent(p),
    foerderungCent: p.foerderungCent,
    erhaltungsanteilBp: p.erhaltungsanteilBp,
    flaecheM2x100: g.flaecheM2x100,
    kaltmieteCent: mv.kaltmieteCent,
    monat,
    bisherige: mv.umlagen559 ?? [],
    ...(staffelLaeuft(mv, monat) ? { staffel: true } : {}),
    ...(mv.art === 'INDEX' ? { index: true } : {}),
  };
  return { mvId: mv.id, eingabe, ergebnis: berechneUmlage(eingabe) };
}
