/**
 * Bestand des Spielers. Ein Objekt ist ein Gebäude oder eine Wohnung im Alleineigentum bzw. in einer WEG (Z14):
 * `ETW` hat genau eine Einheit und eine WEG, `MFH` ist ein Haus im Alleineigentum mit mehreren Einheiten und ohne WEG.
 */
import type { Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { ObjektMangel } from '../maengel/typen.ts';

export type Objektart = 'ETW' | 'MFH';

export interface Objekt {
  id: string;
  dealId: string;
  angebotId: string;
  regionId: string;
  /** Objektart; fehlt bei Spielständen bis Z13 und bei Wohnungen (`ETW`). Lesen nur über `objektArt`. */
  art?: Objektart;
  kaufpreisCent: Cents;
  knkCent: Cents;
  /** Nutzen-Lasten-Wechsel: ab diesem Monat gehört dir die Wohnung. */
  nlw: MonthIndex;
  darlehenIds: string[];
  /** Mängel des Objekts mit ihrem Stand (ZF, `maengel/`). Fehlt bei Spielständen davor: dann ohne Folgen. */
  maengel?: ObjektMangel[];
  /**
   * Zeiträume, in denen du das Objekt selbst bewohnst (Monate einschließlich, `bis` fehlt: läuft noch). Grundlage der
   * Eigennutzungsausnahme nach § 23 (`steuer/spekulation.ts`). Fehlt bei vermieteten Objekten; eine Aktion zum Einziehen gibt es
   * erst mit dem selbstgenutzten Eigenheim (01 §3.4, P7).
   */
  eigennutzung?: EigennutzungsZeitraum[];
  /**
   * Geerbt statt gekauft (Startprofil S5, `erbe.ts`). `kaufpreisCent` ist dann der Preis des Erblassers, `anschaffung` sein
   * Kaufmonat (AfA nach § 11d EStDV, Spekulationsfrist nach § 23 EStG), `wertCent` der Modellwert zum Spielstart.
   */
  erbe?: { anschaffung: MonthIndex; wertCent: Cents };
}

/** Wert, zu dem das Objekt zu dir kam: der Kaufpreis, bei einer Erbschaft der Modellwert zum Spielstart (nicht der alte Preis). */
export function einstandCent(o: Pick<Objekt, 'kaufpreisCent' | 'erbe'>): Cents {
  return o.erbe?.wertCent ?? o.kaufpreisCent;
}

export interface EigennutzungsZeitraum {
  ab: MonthIndex;
  bis?: MonthIndex;
}
