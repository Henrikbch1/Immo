/**
 * Mängel am eigenen Objekt (02 §2.3, §2.4, Sprint ZF): Was beim Kauf verdeckt war, bleibt am Objekt und zeigt sich später.
 * Die Liste entsteht beim Nutzen-Lasten-Wechsel aus der Wahrheit des Angebots; `Angebot.wahr` bleibt unverändert (INV-16).
 */
import type { Mangel } from '../angebote/typen.ts';
import type { MonthIndex } from '../kern/kalender.ts';

/** `VERDECKT`: du weißt nichts davon (nie anzeigen, INV-09). `AKUT`: der Schaden wirkt gerade. */
export type MangelStatus = 'VERDECKT' | 'BEKANNT' | 'AKUT' | 'ERLEDIGT';

/** Wodurch ein Mangel herauskam. `PRUEFUNG`: du wusstest es schon vor dem Kauf. `SELBST`: Feuchte in leerer Wohnung. */
export type MangelFund =
  | 'PRUEFUNG'
  | 'UEBERGABE'
  | 'MIETER'
  | 'SELBST'
  | 'VERSAMMLUNG'
  | 'KAEUFER'
  | 'GUTACHTEN'
  | 'ABSCHLUSS';

export interface ObjektMangel extends Mangel {
  status: MangelStatus;
  entdeckt?: { monat: MonthIndex; durch: MangelFund };
  /** Behebung läuft und ist in diesem Monat fertig (nur Feuchte). */
  fertig?: MonthIndex;
  /** Monat der Behebung. Fehlt beim Mietrückstand, der mit der Übergabe ins Mietverhältnis übergeht. */
  erledigt?: MonthIndex;
  /** Projekt, das den Mangel behoben hat: Sein Wertzuwachs zählt nur, soweit er über die Behebung hinausgeht (INV-20). */
  projektId?: string;
}
