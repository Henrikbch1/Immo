/**
 * Auslöser des Ereigniskatalogs (02 §2.15): Kandidaten des Kontexts, Bedingung, Cooldown, Rate und Wurf. `HAZARD` würfelt
 * je `(EVENTS, Monat, Katalog-ID, Kontext)`, `ZUSTAND` ist deterministisch, `TIMER` hängt am Monat im Jahr. Die Dichte der
 * Schwierigkeit skaliert nur die Rate, nie Optionen oder Folgen. `KETTE` und `EXTERN` entstehen in `engine.ts`.
 */

import { einheitenVon } from '../bestand/select.ts';
import { jahrVon, type MonthIndex } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { ALLE_PARAMETER, type ParameterId } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { einheitIdFuer } from '../vermietung/uebernahme.ts';
import { wegIdFuer } from '../weg/hausgeld.ts';
import { wertBedingung } from './bedingung.ts';
import { feldWert, type KontextRefs } from './felder.ts';
import type { EreignisKatalogEintrag } from './typen.ts';

const EINS = 10_000;

/** Wert eines Registry-Parameters per Textschlüssel (Katalog); 0 für unbekannte Schlüssel (der Linter verhindert sie). */
export function parameterWert(id: string): number {
  return Object.hasOwn(ALLE_PARAMETER, id) ? (ALLE_PARAMETER[id as ParameterId]?.wert ?? 0) : 0;
}

/** Kontext-Schlüssel einer Kandidatenmenge: stabil und eindeutig je Objekt, Schaden, Projekt oder Police. */
export function kontextSchluessel(refs: KontextRefs): string {
  return Object.keys(refs)
    .sort()
    .map((k) => `${k}=${refs[k]}`)
    .join('|');
}

/** Mögliche Kontexte eines Eintrags, nach Schlüssel sortiert (feste Reihenfolge für den Zufall). */
export function kontextKandidaten(s: Spielstand, kontext: readonly string[]): KontextRefs[] {
  const liste: KontextRefs[] = [];
  if (kontext.includes('spieler')) {
    liste.push({ spielerId: 'S1' });
  } else if (kontext.includes('schaden')) {
    for (const id of Object.keys(s.versicherung.schaeden).sort()) {
      const x = s.versicherung.schaeden[id];
      if (x) liste.push({ objektId: x.objektId, schadenId: x.id });
    }
  } else if (kontext.includes('projekt')) {
    for (const id of Object.keys(s.projekte).sort()) {
      const p = s.projekte[id];
      if (p) liste.push({ objektId: p.objektId, projektId: p.id });
    }
  } else if (kontext.includes('police')) {
    for (const id of Object.keys(s.versicherung.policen).sort()) {
      const p = s.versicherung.policen[id];
      if (p) liste.push({ objektId: p.objektId, policeId: p.id });
    }
  } else {
    for (const id of Object.keys(s.objekte).sort()) {
      // Ereignisse am Mietvertrag gelten je Einheit (MFH: jede Einheit des Hauses). Alles andere betrifft das Objekt
      // (Heizung, Elementarschutz, Grundsteuer, Leerstand der Police) und entsteht einmal, bezogen auf die erste Einheit.
      const alle = einheitenVon(s, id);
      const einheiten = kontext.includes('mv') ? alle : alle.slice(0, 1);
      for (const e of einheiten.length > 0 ? einheiten : [undefined]) {
        const einheitId = e?.id ?? einheitIdFuer(id);
        const refs: Record<string, string> = { objektId: id, einheitId };
        if (e?.mvId) refs.mvId = e.mvId;
        if (Object.hasOwn(s.weg, wegIdFuer(id))) refs.wegId = wegIdFuer(id);
        liste.push(refs);
      }
    }
  }
  return liste;
}

/** Wert eines Feldes für die Bedingung dieses Kontexts. */
export function feldLeser(s: Spielstand, refs: KontextRefs, monat: MonthIndex) {
  return (pfad: string) => feldWert(s, refs, monat, pfad);
}

/** Rate in bp je Monat nach Dichte und Faktoren (Faktoren in bp, 10.000 = neutral). */
export function effektiveRateBp(
  e: EreignisKatalogEintrag,
  s: Spielstand,
  refs: KontextRefs,
  monat: MonthIndex,
  dichteBp: number,
): number {
  const r = e.ausloeser.rate;
  if (!r) return 0;
  let rate = (parameterWert(r.param) * dichteBp) / EINS;
  for (const f of r.faktoren ?? []) {
    const w = feldWert(s, refs, monat, f);
    rate = (rate * (typeof w === 'number' ? w : EINS)) / EINS;
  }
  return Math.round(rate);
}

export interface Kandidat {
  eintrag: EreignisKatalogEintrag;
  refs: KontextRefs;
}

/**
 * Prüft alle Auslöser `HAZARD`, `ZUSTAND` und `TIMER` in Katalogreihenfolge (nach ID sortiert) und liefert die auslösenden
 * Kandidaten. Cooldown und offene Instanzen prüft der Aufrufer (`engine.ts`). `wirf` liefert den Zufall je (Eintrag, Kontext).
 */
export function pruefeAusloeser(
  s: Spielstand,
  katalog: readonly EreignisKatalogEintrag[],
  monat: MonthIndex,
  wirf: (katalogId: string, schluessel: string) => Zufall,
  dichteBp: number,
  frei: (e: EreignisKatalogEintrag, refs: KontextRefs) => boolean,
): Kandidat[] {
  const treffer: Kandidat[] = [];
  const sortiert = [...katalog].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
  for (const e of sortiert) {
    const a = e.ausloeser;
    if (a.typ !== 'HAZARD' && a.typ !== 'ZUSTAND' && a.typ !== 'TIMER') continue;
    if (a.typ === 'TIMER' && ((monat % 12) + 1 !== a.monatImJahr || jahrVon(monat) < 0)) continue;
    for (const refs of kontextKandidaten(s, e.kontext)) {
      if (!frei(e, refs)) continue;
      if (!wertBedingung(a.bedingung, feldLeser(s, refs, monat))) continue;
      if (a.typ === 'HAZARD') {
        const rate = effektiveRateBp(e, s, refs, monat, dichteBp);
        if (rate <= 0) continue;
        if (wirf(e.id, kontextSchluessel(refs)).ganz(0, EINS - 1, 0) >= rate) continue;
      }
      treffer.push({ eintrag: e, refs });
    }
  }
  return treffer;
}
