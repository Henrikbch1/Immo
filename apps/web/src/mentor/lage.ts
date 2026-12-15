/**
 * Lage für den Mentor (Z20 T6): ein kleiner Ausschnitt aus Projektionen des Kerns, nur mit dem, was der Spieler selbst
 * sieht (Konto, eigene Darlehen und Mietverträge, Krisenstufe). Die Regeln bekommen nur diese Lage, nie den Spielstand:
 * so kann der Mentor weder Befehle senden noch verdeckte Werte lesen (03 O-03, 04 §10).
 */
import type { MentorDaempfung } from '@immo/content';
import {
  HILFESTUFE_VORGABE,
  type Hilfestufe,
  type KrisenStufe,
  krisenZustand,
  liquiditaet,
  type MonthIndex,
  type Spielstand,
  sperrfristen,
} from '@immo/sim-core';

export interface MentorLage {
  monat: MonthIndex;
  hilfestufe: Hilfestufe;
  /** Monate seit dem jüngsten Nutzen-Lasten-Wechsel; `null` ohne Objekt. */
  monateSeitKauf: number | null;
  unterReserve: boolean;
  krisenStufe: KrisenStufe;
  /** Laufende Darlehen mit Bindungsende, ohne die schon gewählte Anschlusslösung. */
  bindungenOhneAnschluss: Array<{ darlehenId: string; bindungEnde: MonthIndex }>;
  /** Laufende Standardmietverträge, bei denen die Fristen für eine Erhöhung bis zur Vergleichsmiete erfüllt sind. */
  erhoehungMoeglich: Array<{ mietvertragId: string; einheitId: string }>;
}

export function mentorLage(s: Spielstand): MentorLage {
  const monat = s.uhr.monat;
  const nlw = Object.values(s.objekte)
    .map((o) => o.nlw)
    .filter((m) => m <= monat);
  return {
    monat,
    hilfestufe: s.einstellungen.hilfestufe ?? HILFESTUFE_VORGABE,
    monateSeitKauf: nlw.length > 0 ? monat - Math.max(...nlw) : null,
    unterReserve: liquiditaet(s).unterReserve,
    krisenStufe: krisenZustand(s).stufe,
    bindungenOhneAnschluss: Object.values(s.darlehen)
      .filter((d) => d.status === 'AUSGEZAHLT' && d.anschluss === undefined && d.bindungEnde >= monat)
      .map((d) => ({ darlehenId: d.id, bindungEnde: d.bindungEnde }))
      .sort((a, b) => a.bindungEnde - b.bindungEnde),
    erhoehungMoeglich: Object.values(s.mietvertraege)
      .filter((mv) => mv.ende === undefined && mv.art === 'STANDARD' && mv.vormerkung === undefined)
      .filter((mv) => {
        const f = sperrfristen(mv);
        return f.unveraendert15ErfuelltAb <= monat && f.seitLetzter12ErfuelltAb <= monat;
      })
      .map((mv) => ({ mietvertragId: mv.id, einheitId: mv.einheitId })),
  };
}

/** Bindungsende in höchstens so vielen Monaten (Dämpfungsdaten). */
export function bindungBald(l: MentorLage, d: MentorDaempfung) {
  return l.bindungenOhneAnschluss.find((b) => b.bindungEnde - l.monat <= d.bindungVorlaufMonate);
}
