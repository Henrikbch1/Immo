import type { KaufReview, Lernfrage, ReviewPosten, ReviewUrsache, ReviewZeile } from '@immo/sim-core';

export const POSTEN_TEXT: Record<ReviewPosten, string> = {
  KALTMIETE: 'Kaltmiete im Monat',
  HAUSGELD: 'Hausgeld im Monat',
  ZINS: 'Zinsen im Monat',
  TILGUNG: 'Tilgung im Monat',
  CF_VOR_STEUERN: 'Cashflow vor Steuern im Monat',
  LEERSTAND: 'Leerstand in Monaten',
};

export const URSACHE_TEXT: Record<ReviewUrsache, string> = {
  LEERSTAND: 'In einigen Monaten kam keine Miete an, weil die Wohnung leer stand.',
  MIETE_NIEDRIGER: 'Die tatsächliche Miete liegt unter dem, was du beim Kauf angenommen hast.',
  MIETE_HOEHER: 'Die tatsächliche Miete liegt über dem, was du beim Kauf angenommen hast.',
  HAUSGELD_ABWEICHEND: 'Das Hausgeld, das du tragen musst, weicht von deiner Rechnung ab.',
  ZAHLUNGSAUSFALL: 'Der Mieter zahlt nicht vollständig oder nicht pünktlich.',
  ZINS_ANDERS: 'Zinsen und Tilgung der Bank weichen von deiner ersten Rechnung ab.',
};

export const LERNFRAGE_TEXT: Record<Lernfrage, { titel: string; text: string }> = {
  LEERSTAND: {
    titel: 'Hast du Leerstand eingeplant?',
    text: 'Eine Wohnung ist selten zwölf Monate lang durchgehend vermietet. Plane beim nächsten Kauf einen Puffer für die Zeit zwischen zwei Mietern ein.',
  },
  MIETE: {
    titel: 'Wie sicher war deine Mietannahme?',
    text: 'Die Miete im Inserat ist ein Wunsch, die Miete im Vertrag ist ein Ergebnis. Prüfe vor dem Kauf Mietspiegel und Bestandsverträge.',
  },
  KOSTEN: {
    titel: 'Hast du alle Kosten gesehen?',
    text: 'Hausgeld, Rücklage und Verwaltung drücken den Überschuss. Lies beim nächsten Mal die Abrechnung der Eigentümergemeinschaft vor dem Kauf.',
  },
  ZINS: {
    titel: 'Was passiert nach der Zinsbindung?',
    text: 'Zins und Tilgung bestimmen deinen Überschuss über Jahre. Rechne vor dem Kauf einen höheren Zins nach Ablauf der Bindung mit.',
  },
  PASST: {
    titel: 'Deine Rechnung ist aufgegangen',
    text: 'Erwartung und Wirklichkeit liegen nah beieinander. Halte fest, was du beim Kauf richtig eingeschätzt hast.',
  },
};

/** Maximale Länge der Notiz (wie im Befehl). */
export const NOTIZ_MAX = 500;

export function istAbweichend(z: ReviewZeile): boolean {
  return z.ursache !== undefined;
}

/** Zeilen, bei denen Erwartung und Ist auseinanderliegen, zuerst. */
export function sortiereZeilen(r: KaufReview): ReviewZeile[] {
  return [...r.zeilen].sort((a, b) => Number(istAbweichend(b)) - Number(istAbweichend(a)));
}
