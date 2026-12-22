/**
 * Sicht der Chronik (03 S-10): „Wann ist was passiert, und was habe ich damals entschieden?“ Rein aus dem Spielstand (INV-08),
 * ohne eigenen Speicher: Entscheidungen und Ereignisse aus dem Befehlslog und den Katalog-Nachrichten, dazu die Pflichtereignisse
 * (Kauf, Kreditabschluss, Einzug, Auszug, Sanierungsende) aus Hauptbuch, Nachrichten und Bauprojekten (AK-S10-1).
 * Einen Verkauf gibt es im Spiel noch nicht (er kommt mit P5); seine Zeile entsteht, sobald das Spiel ihn kennt.
 */
import { chronikDesJahres, jahrVon, type MonthIndex, type Spielstand } from '@immo/sim-core';
import { objektName } from '../../spiel/namen.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { chronikZeile } from '../berichte/ansicht.ts';

export type ChronikTyp = 'ENTSCHEIDUNG' | 'EREIGNIS' | 'STATUS' | 'BUCHUNG';
export const CHRONIK_TYPEN: readonly ChronikTyp[] = ['ENTSCHEIDUNG', 'EREIGNIS', 'STATUS', 'BUCHUNG'];
export const TYP_NAME: Readonly<Record<ChronikTyp, string>> = {
  ENTSCHEIDUNG: 'Entscheidung',
  EREIGNIS: 'Ereignis',
  STATUS: 'Statuswechsel',
  BUCHUNG: 'Große Buchung',
};

/** Buchungen ab diesem Betrag (Cent) stehen in der Chronik, sofern sie kein Alltagsposten sind. */
const BUCHUNG_SCHWELLE_CENT = 100_000;
const GROSSE_ARTEN: Readonly<Record<string, string>> = {
  EST_BESCHEID: 'Einkommensteuerbescheid',
  SONDERUMLAGE: 'Sonderumlage',
  MODERNISIERUNG: 'Modernisierung',
  INSTANDHALTUNG: 'Instandhaltung',
};

export interface ChronikEintrag {
  id: string;
  monat: MonthIndex;
  monatText: string;
  typ: ChronikTyp;
  titel: string;
  detail: string | null;
  objektId: string | null;
  betragCent: number | null;
  nachrichtId: string | null;
}

export interface ChronikSuche {
  typ?: ChronikTyp;
  objekt?: string;
  /** Jahre, einschließlich. */
  von?: number;
  bis?: number;
  suche?: string;
}

export function chronikSucheAus(s: Record<string, unknown>): ChronikSuche {
  const jahr = (x: unknown): number | undefined =>
    typeof x === 'number' && Number.isInteger(x) && x >= 1900 && x <= 2200
      ? x
      : typeof x === 'string' && /^\d{4}$/.test(x)
        ? Number(x)
        : undefined;
  const typ = CHRONIK_TYPEN.find((t) => t === s.typ);
  const von = jahr(s.von);
  const bis = jahr(s.bis);
  return {
    ...(typ ? { typ } : {}),
    ...(typeof s.objekt === 'string' && s.objekt ? { objekt: s.objekt } : {}),
    ...(von !== undefined ? { von } : {}),
    ...(bis !== undefined ? { bis } : {}),
    ...(typeof s.suche === 'string' && s.suche.trim() ? { suche: s.suche.trim() } : {}),
  };
}

function eintrag(
  s: Spielstand,
  e: Omit<ChronikEintrag, 'monatText' | 'detail' | 'objektId' | 'betragCent' | 'nachrichtId'> &
    Partial<Pick<ChronikEintrag, 'detail' | 'objektId' | 'betragCent' | 'nachrichtId'>>,
): ChronikEintrag {
  void s;
  return {
    detail: null,
    objektId: null,
    betragCent: null,
    nachrichtId: null,
    ...e,
    monatText: monatLang(e.monat),
  };
}

function objektVon(s: Spielstand, params: Record<string, number | string>): string | null {
  if (typeof params.objektId === 'string') return params.objektId;
  const einheit = typeof params.einheitId === 'string' ? s.einheiten[params.einheitId] : undefined;
  return einheit?.objektId ?? null;
}

/** Alle Einträge, neueste zuerst; innerhalb eines Monats in stabiler Reihenfolge. */
export function chronikEintraege(s: Spielstand): ChronikEintrag[] {
  const aus: ChronikEintrag[] = [];
  for (let j = jahrVon(s.meta.startMonat); j <= jahrVon(s.uhr.monat); j++) {
    for (const e of chronikDesJahres(s, j)) {
      const z = chronikZeile(s, e);
      const n = z.nachrichtId ? s.posteingang[z.nachrichtId] : undefined;
      aus.push(
        eintrag(s, {
          id: z.id,
          monat: z.monat,
          typ: z.art,
          titel: z.titel,
          detail: z.detail,
          objektId: n ? objektVon(s, n.params) : null,
          nachrichtId: z.nachrichtId,
        }),
      );
    }
  }
  for (const [i, b] of s.journal.entries()) {
    if (b.art === 'KAUFPREIS')
      aus.push(
        eintrag(s, {
          id: `K:${i}`,
          monat: b.monat,
          typ: 'STATUS',
          titel: b.objektId ? `Kauf: ${objektName(s, b.objektId)}` : 'Kauf',
          detail: `Kaufpreis ${euro(-b.betragCent, true)}`,
          objektId: b.objektId ?? null,
          betragCent: b.betragCent,
        }),
      );
    else if (b.art === 'DARLEHEN_AUSZAHLUNG')
      aus.push(
        eintrag(s, {
          id: `D:${i}`,
          monat: b.monat,
          typ: 'STATUS',
          titel: 'Kreditabschluss: Darlehen ausgezahlt',
          detail: `${euro(b.betragCent, true)} ausgezahlt`,
          objektId: b.objektId ?? null,
          betragCent: b.betragCent,
        }),
      );
    else if (b.art in GROSSE_ARTEN && Math.abs(b.betragCent) >= BUCHUNG_SCHWELLE_CENT)
      aus.push(
        eintrag(s, {
          id: `G:${i}`,
          monat: b.monat,
          typ: 'BUCHUNG',
          titel: GROSSE_ARTEN[b.art] as string,
          objektId: b.objektId ?? null,
          betragCent: b.betragCent,
        }),
      );
  }
  for (const id of Object.keys(s.posteingang).sort()) {
    const n = s.posteingang[id];
    if (!n) continue;
    if (n.code === 'MIETVERTRAG_BEGINNT' || n.code === 'MIETER_AUSZUG')
      aus.push(
        eintrag(s, {
          id: `N:${n.id}`,
          monat: n.monat,
          typ: 'STATUS',
          titel: n.code === 'MIETVERTRAG_BEGINNT' ? 'Einzug eines Mieters' : 'Auszug eines Mieters',
          objektId: objektVon(s, n.params),
          nachrichtId: n.id,
        }),
      );
  }
  for (const id of Object.keys(s.projekte).sort()) {
    const p = s.projekte[id];
    if (p?.abnahmeMonat !== undefined)
      aus.push(
        eintrag(s, {
          id: `S:${p.id}`,
          monat: p.abnahmeMonat,
          typ: 'STATUS',
          titel: 'Sanierung abgenommen',
          objektId: p.objektId,
          betragCent: -(p.kostenCent + p.mehrkostenCent),
        }),
      );
  }
  return aus.sort((a, b) => b.monat - a.monat || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function passt(e: ChronikEintrag, f: ChronikSuche): boolean {
  if (f.typ && e.typ !== f.typ) return false;
  if (f.objekt && e.objektId !== f.objekt) return false;
  const jahr = jahrVon(e.monat);
  if (f.von !== undefined && jahr < f.von) return false;
  if (f.bis !== undefined && jahr > f.bis) return false;
  if (f.suche) {
    const heu = `${e.titel} ${e.detail ?? ''} ${e.monatText}`.toLowerCase();
    if (!heu.includes(f.suche.toLowerCase())) return false;
  }
  return true;
}

export function filtereChronik(alle: readonly ChronikEintrag[], f: ChronikSuche): ChronikEintrag[] {
  return alle.filter((e) => passt(e, f));
}

export interface MonatsGruppe {
  monat: MonthIndex;
  monatText: string;
  eintraege: ChronikEintrag[];
}

/** Gruppen je Monat (neueste zuerst); die Oberfläche macht aus jedem Monat eine Überschrift (A11y: Überschriftensprung). */
export function gruppiereNachMonat(liste: readonly ChronikEintrag[]): MonatsGruppe[] {
  const gruppen: MonatsGruppe[] = [];
  for (const e of liste) {
    const letzte = gruppen[gruppen.length - 1];
    if (letzte && letzte.monat === e.monat) letzte.eintraege.push(e);
    else gruppen.push({ monat: e.monat, monatText: e.monatText, eintraege: [e] });
  }
  return gruppen;
}

/** Vorschlag, wenn ein Filter nichts findet: den engsten Filter lockern. */
export function lockerung(alle: readonly ChronikEintrag[], f: ChronikSuche): string | null {
  if (alle.length === 0) return null;
  const schritte: Array<[keyof ChronikSuche, string]> = [
    ['suche', 'den Suchbegriff'],
    ['typ', 'die Art'],
    ['objekt', 'das Objekt'],
    ['von', 'den Zeitraum'],
  ];
  for (const [feld, text] of schritte) {
    // Der Zeitraum zählt als gesetzt, wenn eine der beiden Grenzen gesetzt ist.
    if (f[feld] === undefined && !(feld === 'von' && f.bis !== undefined)) continue;
    // Zeitraum lockern heißt beide Grenzen entfernen.
    const lockerer: ChronikSuche = { ...f };
    delete lockerer[feld];
    if (feld === 'von') delete lockerer.bis;
    const n = filtereChronik(alle, lockerer).length;
    if (n > 0) return `Ohne ${text} gibt es ${n} ${n === 1 ? 'Eintrag' : 'Einträge'}.`;
  }
  return null;
}
