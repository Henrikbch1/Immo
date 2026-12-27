import { pw, type Schnitt, type SchnittCode } from '@immo/sim-core';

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
