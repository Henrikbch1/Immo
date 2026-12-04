/**
 * Zustandsautomat des Kaufprozesses (02 §2.4). `status` ist der weiteste erreichte Schritt, nicht der aktuelle:
 * ein Antrag nach dem ersten Gebot lässt ihn auf VERHANDLUNG. Endzustände: ABGELEHNT (du brichst ab), VERLOREN
 * (Verkäufer oder Konkurrenz zieht sich zurück, Frist verpasst), BESTAND (Nutzen-Lasten-Wechsel). Die Übergänge
 * stehen als Tabelle; was ein Ereignis zusätzlich an Daten ändert (Gebote, Termine), steht in `kaufprozess.ts`.
 */
import type { Deal, DealStatus } from './typen.ts';

export type DealEreignis =
  /** Kaufangebot abgegeben. */
  | 'GEBOT'
  /** Kreditantrag gestellt (Z7 T5). */
  | 'ANTRAG'
  /** Verkäufer nimmt an oder du nimmst sein Gegenangebot an. */
  | 'EINIGUNG'
  | 'BEURKUNDEN'
  | 'NLW'
  /** Du brichst vor der Beurkundung ab. */
  | 'ABBRUCH'
  /** Konkurrenz kauft weg, Verkäufer zieht zurück, Frist verstrichen. */
  | 'VERLUST';

export const END_STATUS: readonly DealStatus[] = ['ABGELEHNT', 'VERLOREN', 'BESTAND'];

export function istEnde(status: DealStatus): boolean {
  return END_STATUS.includes(status);
}

/** Vor dem Gebot: Prüfung und Finanzierung laufen noch. */
const VOR_VERHANDLUNG = [
  'SICHTUNG',
  'VORPRUEFUNG',
  'BESICHTIGUNG',
  'DETAILPRUEFUNG',
  'FINANZIERUNG',
] as const;

export const UEBERGAENGE: ReadonlyArray<{ von: DealStatus; ereignis: DealEreignis; nach: DealStatus }> = [
  ...VOR_VERHANDLUNG.flatMap((von) => [
    { von, ereignis: 'GEBOT' as const, nach: 'VERHANDLUNG' as const },
    { von, ereignis: 'ANTRAG' as const, nach: 'FINANZIERUNG' as const },
    { von, ereignis: 'ABBRUCH' as const, nach: 'ABGELEHNT' as const },
    { von, ereignis: 'VERLUST' as const, nach: 'VERLOREN' as const },
  ]),
  { von: 'VERHANDLUNG', ereignis: 'GEBOT', nach: 'VERHANDLUNG' },
  { von: 'VERHANDLUNG', ereignis: 'ANTRAG', nach: 'VERHANDLUNG' },
  { von: 'VERHANDLUNG', ereignis: 'EINIGUNG', nach: 'VERHANDLUNG' },
  { von: 'VERHANDLUNG', ereignis: 'BEURKUNDEN', nach: 'BEURKUNDUNG' },
  { von: 'VERHANDLUNG', ereignis: 'ABBRUCH', nach: 'ABGELEHNT' },
  { von: 'VERHANDLUNG', ereignis: 'VERLUST', nach: 'VERLOREN' },
  { von: 'BEURKUNDUNG', ereignis: 'NLW', nach: 'BESTAND' },
];

/** Der Zielzustand, oder null, wenn der Übergang nicht erlaubt ist. */
export function naechsterStatus(von: DealStatus, e: DealEreignis): DealStatus | null {
  return UEBERGAENGE.find((u) => u.von === von && u.ereignis === e)?.nach ?? null;
}

/** Rein: neuer Deal mit dem Zielstatus. Wirft bei einem Übergang, den die Tabelle nicht kennt. */
export function dealSchritt(d: Deal, e: DealEreignis): Deal {
  const nach = naechsterStatus(d.status, e);
  if (nach === null) throw new RangeError(`Unzulässiger Übergang ${d.status} bei ${e} (${d.id})`);
  return nach === d.status ? d : { ...d, status: nach };
}
