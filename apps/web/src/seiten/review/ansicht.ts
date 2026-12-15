import {
  ALLE_PARAMETER,
  type Annahmen,
  type KaufReview,
  type Lernfrage,
  type ReviewPosten,
  type ReviewUrsache,
  type ReviewZeile,
  type UrsachenArt,
} from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';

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

/** Art der Ursache als Wort (03 S-42): nie nur Farbe oder Icon. Bewertet die Aufgabe, nicht die Person. */
export const ART_TEXT: Record<UrsachenArt, string> = {
  ENTSCHEIDUNG: 'Deine Entscheidung',
  PECH: 'Pech',
  GLUECK: 'Glück',
  MARKT: 'Markt',
};

export interface AnnahmeVorschlag {
  feld: keyof Annahmen;
  titel: string;
  bisher: string;
  kuenftig: string;
  wert: number;
}

/**
 * „Annahmen für künftige Käufe anpassen“ (03 S-42): Mietausfall aus den Leerstandsmonaten des ersten Jahres und nicht
 * umlagefähige Kosten je m² aus dem tatsächlichen Hausgeld. Nur Posten mit Ursache, also mit nennenswerter Abweichung.
 */
export function annahmenVorschlag(
  r: KaufReview,
  flaecheM2: number,
  aktuell: Annahmen | undefined,
): AnnahmeVorschlag[] {
  const aus: AnnahmeVorschlag[] = [];
  const leer = r.zeilen.find((z) => z.posten === 'LEERSTAND');
  if (leer?.ursache && r.monate > 0) {
    const wert = Math.min(5_000, Math.round((leer.ist.wert * 10_000) / r.monate));
    const bisher = aktuell?.mietausfallBp ?? (ALLE_PARAMETER['kalk.mietausfall.quote'].wert as number);
    aus.push({
      feld: 'mietausfallBp',
      titel: 'Mietausfall',
      bisher: formatProzentAusBp(bisher, 1),
      kuenftig: formatProzentAusBp(wert, 1),
      wert,
    });
  }
  const haus = r.zeilen.find((z) => z.posten === 'HAUSGELD');
  if (haus?.ursache && flaecheM2 > 0) {
    const wert = Math.round(haus.ist.wert / flaecheM2);
    aus.push({
      feld: 'nichtUmlagefJeM2Cent',
      titel: 'Nicht umlagefähige Kosten je m² im Monat',
      bisher:
        aktuell?.nichtUmlagefJeM2Cent === undefined
          ? 'Hausgeld aus dem Exposé'
          : formatEuro(aktuell.nichtUmlagefJeM2Cent),
      kuenftig: formatEuro(wert),
      wert,
    });
  }
  return aus;
}
