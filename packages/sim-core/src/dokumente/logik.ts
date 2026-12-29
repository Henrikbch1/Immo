/**
 * Ablauf der Unterlagen (Z25, 02 §2.4): Der Stapel kommt, du öffnest Dokumente, streichst an und schließt ab. Liest du nicht, arbeitet deine
 * Checkliste ihn ab und findet, was die Unterlagen belegen (`aufdecken`).
 */
import { type AufdeckungsErgebnis, aufdecken, uebernehme } from '../akquise/aufdeckung.ts';
import { akquiseParameter } from '../akquise/parameter.ts';
import {
  type AngebotsWissen,
  type EinheitWissen,
  MANGEL_JE_MERKMAL,
  type Wissensstand,
} from '../akquise/typen.ts';
import type { Angebot } from '../angebote/typen.ts';
import { bp, type Cents, cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Hilfestufe } from '../speichern/spielstand.ts';
import { stapel } from './stapel.ts';
import {
  type Beitrag,
  DOKUMENT_ARTEN,
  type Dokument,
  type DokumentArt,
  type DokumentWissen,
  type StellenId,
} from './typen.ts';

export function neuerStapel(geliefert: MonthIndex, stufe: Hilfestufe): DokumentWissen {
  return { geliefert, offen: true, selbst: true, stufe, gelesen: [], angestrichen: [] };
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
  return d ? stapel(a, seed, d.geliefert, d.stufe === 3) : [];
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

/** Lernmodus: Was du überliest, siehst du sofort, und es kommt trotzdem in deine Akte (Q27). */
export const traegtNach = (d: Pick<DokumentWissen, 'selbst' | 'stufe'>): boolean => d.selbst && d.stufe === 1;

const geprueft = (wert: number, monat: MonthIndex): Wissensstand => ({
  stufe: 'GEPRUEFT',
  wert,
  genauigkeitBp: bp(akquiseParameter().genauigkeitGeprueftBp),
  quelle: 'UNTERLAGE',
  monat,
});

/** Schließt den Stapel so ab, wie er liegt: Deine Anstriche stehen ab jetzt in der Akte, alles andere nicht. */
export function schliesseAb(w: AngebotsWissen, a: Angebot, seed: string, monat: MonthIndex): AngebotsWissen {
  const d = w.dokumente as DokumentWissen;
  const beitraege = stapelZu(w, a, seed)
    .flatMap((x) => x.stellen)
    .filter((x) => d.angestrichen.includes(x.id) || (traegtNach(d) && x.urteil === 'WICHTIG'))
    .flatMap((x) => x.beitrag ?? []);
  return trageEin(aendere(w, { offen: false }), beitraege, a, monat);
}

function trageEin(
  w: AngebotsWissen,
  beitraege: readonly Beitrag[],
  a: Angebot,
  monat: MonthIndex,
): AngebotsWissen {
  const erg: AufdeckungsErgebnis = { merkmale: {}, befunde: {}, bauteile: {} };
  let neu = w;
  for (const b of beitraege) {
    if (b.art === 'MERKMAL') erg.merkmale[b.merkmal] = geprueft(b.wert, monat);
    else if (b.art === 'BEFUND') {
      erg.befunde[b.code] = b.kostenCent;
      if (b.bauteil) erg.bauteile[b.code] = b.bauteil;
      const merkmal = MANGEL_JE_MERKMAL[b.code];
      // Zur Ist-Miete gehört die Miete aus dem Vertrag, nicht der Rückstand.
      if (merkmal !== 'IST_MIETE') erg.merkmale[merkmal] = geprueft(b.kostenCent, monat);
    } else if (b.art === 'HAUSGELD')
      neu = { ...neu, hausgeld: { gesamtCent: b.gesamtCent, eigenCent: b.eigenCent } };
    else if (b.art === 'RUECKLAGE') neu = { ...neu, ruecklageAnteilCent: b.anteilCent };
    else if (b.art === 'ERHOEHUNG')
      neu = { ...neu, letzteErhoehung: { monat: b.monat, naechsteAb: b.naechsteAb } };
  }
  mieterliste(beitraege, a, monat, erg);
  return uebernehme(neu, erg);
}

/**
 * Haus: Es zählen nur die angestrichenen Zeilen der Mieterliste. Fehlt eine, gilt für sie weiter das Exposé, und die Summe bleibt eine
 * Angabe.
 */
function mieterliste(
  beitraege: readonly Beitrag[],
  a: Angebot,
  monat: MonthIndex,
  erg: AufdeckungsErgebnis,
): void {
  const zeilen = beitraege.filter((b) => b.art === 'EINHEIT');
  const laut = a.expose.einheiten;
  if (!laut || zeilen.length === 0) return;
  const zu = (i: number) => zeilen.find((z) => z.nr === i + 1);
  const stand = (wert: number): Wissensstand =>
    zeilen.length === laut.length ? geprueft(wert, monat) : { stufe: 'ANGABE', quelle: 'VERKAEUFER', wert };
  const summe = (f: (e: { istMieteCent: Cents; flaecheM2x100: number }) => number) =>
    laut.reduce((x, e, i) => x + f(zu(i) ?? e), 0);
  erg.merkmale.IST_MIETE = stand(summe((e) => e.istMieteCent));
  erg.merkmale.WOHNFLAECHE = stand(summe((e) => e.flaecheM2x100));
  erg.einheiten = laut.map((_, i): EinheitWissen => {
    const z = zu(i);
    return z
      ? { istMiete: geprueft(z.istMieteCent, monat), rueckstandCent: z.rueckstandCent }
      : { istMiete: { stufe: 'UNBEKANNT' }, rueckstandCent: cents(0) };
  });
  const offen = zeilen.reduce((x, z) => x + z.rueckstandCent, 0);
  if (offen > 0) erg.befunde.MIETRUECKSTAND = cents(offen);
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
