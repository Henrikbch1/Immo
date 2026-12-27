import { BETRKV_KATALOG, type KostenArt, pw, type Schnitt, type SchnittCode } from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';
import type { BriefDaten } from './Brief.tsx';
import type { NkErgebnis, NkFall } from './nebenkostenFall.ts';

const MERKMAL: Readonly<Record<SchnittCode, string>> = {
  FORM: 'die Form der Zimmer',
  WEGE: 'die Wege: ob jedes Zimmer eine eigene Tür zum Flur hat',
  LICHT: 'Licht und Himmelsrichtung',
  FLUR: 'der Anteil des Flurs',
  BAD: 'das Bad',
  BALKON: 'der Balkon',
  MOEBEL: 'der Platz für Möbel',
};

/** „Von den letzten 10 Paaren hast du 7 richtig.“ `mehrzahl` nennt die Aufgaben im dritten Fall. */
export function uebungStand(letzte: readonly boolean[], mehrzahl = 'Paaren'): string {
  if (letzte.length === 0) return '';
  const richtig = letzte.filter(Boolean).length;
  if (letzte.length === 1)
    return richtig ? 'Deine erste Antwort war richtig.' : 'Mit der ersten Antwort lagst du daneben.';
  return `Von den letzten ${letzte.length} ${mehrzahl} hast du ${richtig} richtig.`;
}

/** Welches Merkmal die beiden Wohnungen am stärksten trennt, gewichtet wie in der Bewertung. */
export function groessterUnterschied(besser: Schnitt, schwaecher: Schnitt): SchnittCode {
  const abstand = besser.merkmale.map((m) => ({
    code: m.code,
    d:
      (m.punkte - (schwaecher.merkmale.find((x) => x.code === m.code)?.punkte ?? 0)) *
      pw(`grundriss.gewicht.${m.code}`),
  }));
  return abstand.reduce((a, b) => (b.d > a.d ? b : a)).code;
}

export function erklaerungZumPaar(besser: Schnitt, schwaecher: Schnitt): string {
  return `Den größten Unterschied macht hier ${MERKMAL[groessterUnterschied(besser, schwaecher)]}. Unter den Plänen steht, was an jeder Wohnung auffällt.`;
}

const NICHT_UMLEGBAR: Partial<Record<KostenArt, string>> = {
  VERWALTUNG: 'Die Verwaltung ist deine Aufgabe als Eigentümer und bleibt bei dir.',
  INSTANDHALTUNG: 'Reparaturen erhalten das Haus, sie sind keine laufenden Betriebskosten.',
  RUECKLAGE: 'Die Rücklage ist Vermögen der Eigentümer, kein Verbrauch des Mieters.',
  KONTOFUEHRUNG: 'Kontoführung gehört zur Verwaltung und bleibt bei dir.',
};

export function grundText(art: KostenArt, umlagefaehig: boolean): string {
  if (umlagefaehig) return `Umlagefähig nach § 2 Nr. ${BETRKV_KATALOG[art].nr} BetrKV.`;
  return NICHT_UMLEGBAR[art] ?? 'Steht nicht im Katalog des § 2 BetrKV und bleibt bei dir.';
}

export function briefAusFall(f: NkFall, e: NkErgebnis): BriefDaten {
  return {
    mieter: f.mieter,
    strasse: f.strasse,
    zeitraum: `1. Januar bis 31. Dezember ${f.jahr}`,
    frist: `31. Dezember ${f.jahr + 1}`,
    flaecheM2x100: f.flaecheM2x100,
    hausM2x100: f.hausM2x100,
    zeilen: [
      ...f.zeilen.filter((z) => z.ergebnis.umlagefaehig),
      { art: 'GRUNDSTEUER', hausCent: null, anteilCent: f.grundsteuerCent },
      { art: 'HEIZUNG', hausCent: null, anteilCent: e.heizungMieterCent },
    ],
    co2VermieterCent: f.heizung.vermieterCent,
    kostenCent: e.kostenCent,
    vorausCent: e.vorausCent,
    monate: 12,
    vorausText: `12 × ${euro(f.vorauszahlungMonatCent, true)}`,
  };
}

/** Stand der Nebenkostenübung: Eine Abrechnung zählt nur, wenn alle fünf Schritte auf Anhieb stimmen. */
export function abrechnungsStand(letzte: readonly boolean[]): string {
  if (letzte.length === 0) return '';
  const ok = letzte.filter(Boolean).length;
  if (letzte.length === 1)
    return `Deine erste Abrechnung war ${ok ? 'fehlerfrei' : 'noch nicht fehlerfrei'}.`;
  return `Von deinen letzten ${letzte.length} Abrechnungen ${ok === 1 ? 'war 1' : `waren ${ok}`} fehlerfrei.`;
}
