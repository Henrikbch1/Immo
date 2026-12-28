/**
 * Lesesichten auf Mängel (Sprint ZF). Drei Fassungen derselben Wahrheit für die eine Wertfunktion (`wertKern`, INV-17):
 * sichtbar (ohne Mängel, danach rechnet der Verkäufer), aktuell (was heute noch besteht) und nach Wissen (was du kennst).
 */
import type { AngebotWahrheit, Mangel, MangelCode } from '../angebote/typen.ts';
import type { Objekt } from '../bestand/typen.ts';
import { type Cents, cents } from '../kern/geld.ts';
import type { ObjektMangel } from './typen.ts';

/** Zustand, den der Verkäufer zeigt: Er nennt die Mängel nicht, also stehen sie auch nicht im Preis. */
export function wahrheitSichtbar(wahr: AngebotWahrheit): AngebotWahrheit {
  return wahr.maengel.length === 0 ? wahr : { ...wahr, maengel: [] };
}

/** Wahrheit mit den Mängeln, die belegt sind (Unterlagen, Gutachter): So rechnet die Bank vor dem Kauf. */
export function wahrheitBelegt(
  wahr: AngebotWahrheit,
  befunde: Partial<Record<MangelCode, Cents>> | undefined,
): AngebotWahrheit {
  const rest: Partial<Record<MangelCode, number>> = { ...befunde };
  const maengel: Mangel[] = [];
  for (const m of wahr.maengel) {
    const belegt = rest[m.code];
    if (belegt === undefined) continue;
    // Beim Haus kann ein Teil der Rückstände belegt sein (Z25): Dann zählt nur dieser.
    const kostenCent = cents(Math.min(m.kostenCent, belegt));
    rest[m.code] = belegt - kostenCent;
    maengel.push(kostenCent === m.kostenCent ? m : { ...m, kostenCent });
  }
  return { ...wahr, maengel };
}

/** Mängel, die noch bestehen. Fehlt die Liste (Spielstände vor ZF), gelten die des Angebots ohne Folgen weiter. */
export function offeneMaengel(o: Pick<Objekt, 'maengel'>, wahr: Pick<AngebotWahrheit, 'maengel'>): Mangel[] {
  if (o.maengel === undefined) return wahr.maengel;
  return o.maengel.filter((m) => m.status !== 'ERLEDIGT');
}

/** Heutige Wahrheit des Objekts: ohne die behobenen Mängel. Nur für Kern und Käufergebote. */
export function wahrheitAktuell(o: Pick<Objekt, 'maengel'>, wahr: AngebotWahrheit): AngebotWahrheit {
  return o.maengel === undefined ? wahr : { ...wahr, maengel: offeneMaengel(o, wahr) };
}

/** Bestehende Mängel, die du kennst (Anzeige, Marktwert, Jahresabschluss, Bank im Bestand). */
export function bekannteMaengel(o: Pick<Objekt, 'maengel'>): ObjektMangel[] {
  return (o.maengel ?? []).filter((m) => m.status === 'BEKANNT' || m.status === 'AKUT');
}

/** Objekt, wie du es kennst: Ein verdeckter Mangel verrät sich nicht über den Wert (02 §1.9, INV-09). */
export function wahrheitNachWissen(o: Pick<Objekt, 'maengel'>, wahr: AngebotWahrheit): AngebotWahrheit {
  return o.maengel === undefined ? wahr : { ...wahr, maengel: bekannteMaengel(o) };
}
