/**
 * Ablauf der Unterlagen (Z25, 02 §2.4): Der Stapel kommt, du öffnest Dokumente, streichst an und schließt ab. Liest du nicht, arbeitet deine
 * Checkliste ihn ab und findet, was die Unterlagen belegen (`aufdecken`).
 */
import { type AufdeckungsErgebnis, aufdecken, uebernehme } from '../akquise/aufdeckung.ts';
import type { AngebotsWissen } from '../akquise/typen.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { stapel } from './stapel.ts';
import {
  DOKUMENT_ARTEN,
  type Dokument,
  type DokumentArt,
  type DokumentWissen,
  type StellenId,
} from './typen.ts';

/** `zusatz`: auch die unwichtigen Seiten (Profi). Es zählt die Stufe bei der Lieferung. */
export function neuerStapel(geliefert: MonthIndex, zusatz: boolean): DokumentWissen {
  return {
    geliefert,
    offen: true,
    selbst: true,
    ...(zusatz ? { zusatz: true as const } : {}),
    gelesen: [],
    angestrichen: [],
  };
}

/** Was schon mit der Lieferung in deiner Akte steht: Einbaujahre und die Schätzung nach dem Alter. Alles andere steht in den Dokumenten. */
export function beiLieferung(a: Angebot, seed: string, monat: MonthIndex): AufdeckungsErgebnis {
  const { merkmale, einbauJahre } = aufdecken(a, 'UNTERLAGEN', monat, seed);
  return {
    merkmale: merkmale.GEWERKE ? { GEWERKE: merkmale.GEWERKE } : {},
    befunde: {},
    bauteile: {},
    ...(einbauJahre ? { einbauJahre } : {}),
  };
}

export function stapelZu(w: AngebotsWissen, a: Angebot, seed: string): Dokument[] {
  const d = w.dokumente;
  return d ? stapel(a, seed, d.geliefert, d.zusatz === true) : [];
}

const aendere = (w: AngebotsWissen, teil: Partial<DokumentWissen>): AngebotsWissen => ({
  ...w,
  dokumente: { ...(w.dokumente as DokumentWissen), ...teil },
});

export function lese(w: AngebotsWissen, art: DokumentArt): AngebotsWissen {
  const gelesen = new Set([...(w.dokumente?.gelesen ?? []), art]);
  // Feste Reihenfolge, damit derselbe Stand denselben Hash hat.
  return aendere(w, { gelesen: DOKUMENT_ARTEN.filter((x) => gelesen.has(x)) });
}

export function streicheStelleAn(
  w: AngebotsWissen,
  a: Angebot,
  stelle: StellenId,
  an: boolean,
  seed: string,
): AngebotsWissen {
  const menge = new Set(w.dokumente?.angestrichen ?? []);
  if (an) menge.add(stelle);
  else menge.delete(stelle);
  const reihe = stapelZu(w, a, seed).flatMap((d) => d.stellen.map((x) => x.id));
  return aendere(w, { angestrichen: reihe.filter((id) => menge.has(id)) });
}

/** Schließt den Stapel so ab, wie er liegt. */
export function schliesseAb(w: AngebotsWissen): AngebotsWissen {
  return aendere(w, { offen: false });
}

/**
 * Deine Checkliste: alles, was die Unterlagen belegen. Hausgeld, Rücklage und letzte Mieterhöhung stehen nicht darauf, die findet nur, wer
 * selbst liest.
 */
export function stapelNachCheckliste(
  w: AngebotsWissen,
  a: Angebot,
  seed: string,
  monat: MonthIndex,
): { wissen: AngebotsWissen; ergebnis: AufdeckungsErgebnis } {
  const ergebnis = aufdecken(a, 'UNTERLAGEN', monat, seed);
  return { wissen: uebernehme(aendere(w, { offen: false, selbst: false }), ergebnis), ergebnis };
}
