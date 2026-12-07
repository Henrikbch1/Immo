/**
 * Kaufpreisaufteilung (02 §2.13, 11 §1.4.1, Z12): Der Kaufpreis plus der angesetzte Teil der Kaufnebenkosten (LR-24) wird in
 * Gebäude und Boden geteilt. Nur das Gebäude wird abgeschrieben. Der Referenz-Bodenanteil ist eine feste Annahme
 * (`tax.aufteilung.bodenanteil`, DESIGN): Bodenrichtwerte liegen im Spiel nicht vor.
 */
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';

const EINS = 10_000;

export type AufteilungQuelle = 'REFERENZ' | 'VERTRAG';

export interface Aufteilung {
  gebaeudeAkCent: Cents;
  bodenAkCent: Cents;
  /** Bemessungsgrundlage vor Aufteilung: Kaufpreis plus angesetzte Kaufnebenkosten. */
  akGesamtCent: Cents;
  bodenanteilBp: Bp;
  quelle: AufteilungQuelle;
}

export function referenzBodenanteilBp(): Bp {
  return bp(pw('tax.aufteilung.bodenanteil'));
}

/** Liegt der Bodenanteil im wählbaren Bereich (`tax.aufteilung.bodenanteil.min` bis `.max`)? */
export function bodenanteilGueltig(b: number): boolean {
  return (
    Number.isSafeInteger(b) &&
    b >= pw('tax.aufteilung.bodenanteil.min') &&
    b <= pw('tax.aufteilung.bodenanteil.max')
  );
}

/**
 * Teilt die Anschaffungskosten. Der Gebäudeanteil wird kaufmännisch gerundet, der Boden ist der Rest, damit beide Teile
 * immer genau die Summe ergeben.
 */
export function aufteilen(
  kaufpreisCent: Cents,
  knkCent: Cents,
  bodenanteilBp: Bp,
  quelle: AufteilungQuelle,
): Aufteilung {
  const knkInAk = roundHalfAwayFromZero((knkCent * pw('tax.afa.nebenkosten')) / EINS);
  const ak = kaufpreisCent + knkInAk;
  const gebaeude = roundHalfAwayFromZero((ak * (EINS - bodenanteilBp)) / EINS);
  return {
    gebaeudeAkCent: cents(gebaeude),
    bodenAkCent: cents(ak - gebaeude),
    akGesamtCent: cents(ak),
    bodenanteilBp,
    quelle,
  };
}

export type AufteilungHinweis = 'OK' | 'GEBAEUDEANTEIL_HOCH' | 'GEBAEUDEANTEIL_NIEDRIG';

/**
 * Hinweis auf eine starke Abweichung der Vertragsaufteilung vom Referenzwert. Ein niedrigerer Bodenanteil als die Referenz
 * erhöht die AfA und ist der Fall, den das Finanzamt prüft; das Spiel weist nur darauf hin (Prüfrisiko ist nicht Teil von Z12).
 */
export function aufteilungHinweis(
  bodenanteilBp: Bp,
  referenzBp: Bp = referenzBodenanteilBp(),
): AufteilungHinweis {
  const schwelle = pw('tax.aufteilung.abweichungHinweis');
  if (referenzBp - bodenanteilBp >= schwelle) return 'GEBAEUDEANTEIL_HOCH';
  if (bodenanteilBp - referenzBp >= schwelle) return 'GEBAEUDEANTEIL_NIEDRIG';
  return 'OK';
}
