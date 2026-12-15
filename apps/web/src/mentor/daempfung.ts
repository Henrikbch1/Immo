/**
 * Dämpfung des Mentors (03 O-03, Z20 T6): höchstens ein proaktiver Hinweis je Bildschirmbesuch, höchstens drei
 * verschiedene Themen je Spielmonat. „Später“ wartet bis zum nächsten Spielmonat,
 * „Nicht mehr zu diesem Thema“ gilt, bis du es in den Einstellungen wieder einschaltest. Ein Thema, das sich
 * mehrmals von selbst erledigt hat, zeigt im Standard keinen Hinweis mehr (Expertise-Umkehr).
 */
import { MENTOR, type MentorDaempfung, type Reaktion, type ThemaId } from '@immo/content';
import type { Hilfestufe } from '@immo/sim-core';

export interface MentorVerlauf {
  /** Proaktive Hinweise an (Einstellungen S-04). */
  an: boolean;
  /** „Nicht mehr zu diesem Thema“. */
  aus: ThemaId[];
  /** „Später“: ausgesetzt bis einschließlich dieses Spielmonats. */
  spaeter: Partial<Record<ThemaId, number>>;
  /** Im Spielmonat `monat` gezeigte Themen. */
  gezeigt: { monat: number; themen: ThemaId[] };
  /** Gezeigt, die Lage besteht noch. */
  offen: ThemaId[];
  /** So oft hat sich ein gezeigtes Thema erledigt. */
  erledigt: Partial<Record<ThemaId, number>>;
}

export const LEERER_VERLAUF: MentorVerlauf = {
  an: true,
  aus: [],
  spaeter: {},
  gezeigt: { monat: -1, themen: [] },
  offen: [],
  erledigt: {},
};

const STUFE: Readonly<Record<Hilfestufe, 'lernmodus' | 'standard' | 'profi'>> = {
  1: 'lernmodus',
  2: 'standard',
  3: 'profi',
};

export function reaktion(thema: ThemaId, stufe: Hilfestufe): Reaktion {
  return MENTOR.themen[thema].reaktion[STUFE[stufe]];
}

export interface Hinweis {
  thema: ThemaId;
  reaktion: Exclude<Reaktion, 'AUS'>;
}

/**
 * Der eine Hinweis für diesen Bildschirmbesuch oder `null`. `besuch` ist das Thema, das in diesem Besuch schon
 * gezeigt wurde: es bleibt stehen, solange die Lage besteht, und kein zweites kommt dazu.
 */
export function waehleHinweis(
  kandidaten: readonly ThemaId[],
  kontext: { stufe: Hilfestufe; monat: number; besuch: ThemaId | null },
  v: MentorVerlauf,
  d: MentorDaempfung = MENTOR.daempfung,
): Hinweis | null {
  if (!v.an) return null;
  const monatThemen = v.gezeigt.monat === kontext.monat ? v.gezeigt.themen : [];
  const zeigbar = (t: ThemaId): Hinweis | null => {
    const r = reaktion(t, kontext.stufe);
    if (r === 'AUS' || v.aus.includes(t)) return null;
    if ((v.spaeter[t] ?? -1) >= kontext.monat) return null;
    return { thema: t, reaktion: r };
  };
  if (kontext.besuch !== null) return kandidaten.includes(kontext.besuch) ? zeigbar(kontext.besuch) : null;
  for (const t of kandidaten) {
    // Höchstens `jeMonat` verschiedene Themen im Monat; schon gezeigte dürfen wiederkommen, bis du „Später“ wählst.
    if (!monatThemen.includes(t) && monatThemen.length >= d.jeMonat) continue;
    if (kontext.stufe === 2 && (v.erledigt[t] ?? 0) >= d.kompetenz) continue;
    const h = zeigbar(t);
    if (h) return h;
  }
  return null;
}

/** Ein Hinweis wurde gezeigt: zählt für den Monat und gilt als offen. */
export function gezeigt(v: MentorVerlauf, thema: ThemaId, monat: number): MentorVerlauf {
  const themen = v.gezeigt.monat === monat ? v.gezeigt.themen : [];
  return {
    ...v,
    gezeigt: { monat, themen: themen.includes(thema) ? themen : [...themen, thema] },
    offen: v.offen.includes(thema) ? v.offen : [...v.offen, thema],
  };
}

/** Offene Themen, deren Lage nicht mehr besteht, zählen als erledigt (Kompetenz). */
export function abgleichen(v: MentorVerlauf, aktiv: readonly ThemaId[]): MentorVerlauf {
  const fertig = v.offen.filter((t) => !aktiv.includes(t));
  if (fertig.length === 0) return v;
  const erledigt = { ...v.erledigt };
  for (const t of fertig) erledigt[t] = (erledigt[t] ?? 0) + 1;
  return { ...v, offen: v.offen.filter((t) => aktiv.includes(t)), erledigt };
}

export function spaeter(v: MentorVerlauf, thema: ThemaId, monat: number): MentorVerlauf {
  return { ...v, spaeter: { ...v.spaeter, [thema]: monat } };
}

export function ausblenden(v: MentorVerlauf, thema: ThemaId): MentorVerlauf {
  return v.aus.includes(thema) ? v : { ...v, aus: [...v.aus, thema] };
}

export function einblenden(v: MentorVerlauf, thema: ThemaId): MentorVerlauf {
  return { ...v, aus: v.aus.filter((t) => t !== thema) };
}
