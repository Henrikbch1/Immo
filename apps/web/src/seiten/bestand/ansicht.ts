import type { EinheitStatus, MonthIndex, ObjektDetail } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { EINHEIT_STATUS_TEXT } from '../vermietung/texte.ts';

const NBSP = ' ';

const REIHENFOLGE: readonly EinheitStatus[] = [
  'AKTIV',
  'KUENDIGUNG',
  'RAEUMUNG',
  'AUSZUG',
  'VERTRAG',
  'AUSWAHL',
  'INSERIERT',
  'SELBST',
  'LEER_HERRICHTUNG',
];

/** Zustände hinter „1 Einheit“ oder „3 Einheiten“, wo der Text aus der Tabelle dort keinen Satz ergibt. */
const HINTER_ANZAHL: Partial<Record<EinheitStatus, readonly [eine: string, mehrere: string]>> = {
  LEER_HERRICHTUNG: ['leer, wird hergerichtet', 'leer, werden hergerichtet'],
  AUSWAHL: ['mit ausgewähltem Bewerber', 'mit ausgewählten Bewerbern'],
  RAEUMUNG: ['im Räumungsverfahren', 'im Räumungsverfahren'],
  AUSZUG: ['mit Mieter im Auszug', 'mit Mietern im Auszug'],
};

/** Statuszeilen für den Kopf, z. B. „1 Einheit vermietet“ oder „1 Einheit leer, wird hergerichtet“ (AK-S21-3). */
export function statusZeilen(d: Pick<ObjektDetail, 'status'>): string[] {
  return REIHENFOLGE.filter((s) => d.status[s] > 0).map((s) => {
    const n = d.status[s];
    const text = HINTER_ANZAHL[s]?.[n === 1 ? 0 : 1] ?? EINHEIT_STATUS_TEXT[s];
    return `${n}${NBSP}${n === 1 ? 'Einheit' : 'Einheiten'} ${text}`;
  });
}

const VERMIETET = new Set<EinheitStatus>(['AKTIV', 'KUENDIGUNG', 'VERTRAG']);

/** „3 von 6 Einheiten vermietet“ als Text, nur bei mehr als einer Einheit (Status nie nur über Farbe). */
export function vermietetZeile(d: Pick<ObjektDetail, 'einheiten'>): string | null {
  const n = d.einheiten.length;
  if (n < 2) return null;
  const v = d.einheiten.filter((e) => VERMIETET.has(e.status)).length;
  return `${v}${NBSP}von${NBSP}${n} Einheiten vermietet`;
}

/** Kopfzeile des Objekt-Details: bei einem Haus „3 von 6 Einheiten vermietet“, dazu nur die übrigen Zustände. */
export function kopfZeile(d: Pick<ObjektDetail, 'einheiten' | 'status'>): string {
  const vermietet = vermietetZeile(d);
  const rest = statusZeilen(d);
  if (!vermietet) return rest.join(', ') || 'Keine Einheiten';
  const ohneAktiv = statusZeilen({ status: { ...d.status, AKTIV: 0 } });
  return [vermietet, ...ohneAktiv].join(', ');
}

export interface BestandSumme {
  marktwertCent: number;
  restschuldCent: number;
  beleihungText: string;
  cashflowCent: number;
  /** Für kein Objekt ist ein Monat abgeschlossen: dann gibt es noch keinen Cashflow, auch nicht 0 €. */
  cashflowOffen: boolean;
  monat: MonthIndex;
  einheiten: number;
  vermietet: number;
  leer: number;
}

/** Statt „0 €“, solange der erste Monat mit einem Objekt noch läuft. */
export const CASHFLOW_OFFEN = 'noch offen';
export const ERSTER_MONAT = 'der erste Monat läuft noch';

/** Summe über die Zeilen des Bestands: dieselben Zahlen wie je Objekt und wie in der Summenleiste des Portfolios. */
export function bestandSumme(details: readonly ObjektDetail[]): BestandSumme {
  const summe = (f: (d: ObjektDetail) => number) => details.reduce((a, d) => a + f(d), 0);
  const marktwertCent = summe((d) => Math.round((d.marktwert.vonCent + d.marktwert.bisCent) / 2));
  const restschuldCent = summe((d) => d.restschuldCent);
  const einheiten = summe((d) => d.einheiten.length);
  const vermietet = summe((d) => d.einheiten.filter((e) => VERMIETET.has(e.status)).length);
  return {
    marktwertCent,
    restschuldCent,
    beleihungText:
      restschuldCent === 0
        ? 'schuldenfrei'
        : `${formatProzentAusBp(marktwertCent > 0 ? Math.round((restschuldCent * 10_000) / marktwertCent) : 0, 0)} des Marktwerts`,
    cashflowCent: summe((d) => d.cashflowIst.nachFinanzierungCent),
    cashflowOffen: details.every((d) => d.cashflowIst.offen),
    monat: details[0]?.cashflowIst.monat ?? (0 as MonthIndex),
    einheiten,
    vermietet,
    leer: einheiten - vermietet - summe((d) => d.status.SELBST),
  };
}
