/**
 * Absetzung für Abnutzung (02 §2.13, 11 §1.4, Z12, INV-25). Linear nach dem Fertigstellungsjahr, monatsgenau ab dem
 * Nutzen-Lasten-Wechsel (Zeitanteil GESCHÄTZT, LR-25). Nachträgliche Herstellungskosten aus der 15-%-Grenze laufen als
 * Tranchen mit demselben Satz ab ihrem Buchungsmonat. `afa = min(Bemessungsgrundlage × Satz × n/12, Restbuchwert)`; gerundet
 * wird je Komponente und Jahr einmal (ADR 0003). Boden wird nie abgeschrieben (nur `gebaeudeAkCent` ist Basis).
 */
import { abgeleitet, aus, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type Bp, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monatVon, monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { AufteilungQuelle } from './aufteilung.ts';

const EINS = 10_000;
const MONATE = 12;

/** Nachträgliche Herstellungskosten (Überschreitung der 15-%-Grenze): zählen ab `monat` zur Bemessungsgrundlage. */
export interface HerstellungsTranche {
  monat: MonthIndex;
  betragCent: Cents;
}

export interface AfaBasis {
  gebaeudeAkCent: Cents;
  bodenAkCent: Cents;
  satzBp: Bp;
  methode: 'LINEAR';
  /** Nutzen-Lasten-Wechsel: ab diesem Monat läuft die AfA. */
  start: MonthIndex;
  quelleAufteilung: AufteilungQuelle;
  tranchen: readonly HerstellungsTranche[];
  /** Verkauf (Z16): Vollzugsmonat. Im Verkaufsjahr zählen die Monate bis dahin, danach ist die AfA null. */
  ende?: MonthIndex;
  /** Zeiträume der Eigennutzung (Z29 T4), Monate einschließlich: Dort läuft keine AfA, das Gebäude dient nicht der Vermietung. */
  pausen?: readonly { ab: MonthIndex; bis?: MonthIndex }[];
}

/** Linearer Satz nach dem Fertigstellungsjahr (§ 7 Abs. 4 EStG): vor 1925 2,5 %, 1925 bis 2022 2 %, ab 2023 3 %. */
export function afaSatzBp(fertigstellungsjahr: number): Bp {
  if (fertigstellungsjahr >= pw('tax.afa.jahr.neuAb')) return bp(pw('tax.afa.satz.neu'));
  if (fertigstellungsjahr >= pw('tax.afa.jahr.mittelAb')) return bp(pw('tax.afa.satz.mittel'));
  return bp(pw('tax.afa.satz.vorAlt'));
}

/** Monate, für die ab `ab` im Jahr `jahr` abgeschrieben wird (0 vor dem Erwerbsjahr, 12 danach). */
export function afaMonate(ab: MonthIndex, jahr: number): number {
  const j = jahrVon(ab);
  if (jahr < j) return 0;
  if (jahr > j) return MONATE;
  return Math.max(0, MONATE - monatVon(ab) + pw('tax.afa.zeitanteil'));
}

function komponente(basisCent: number, satzBp: number, monate: number): number {
  return roundHalfAwayFromZero((basisCent * satzBp * monate) / (EINS * MONATE));
}

/** Bemessungsgrundlage zum Ende von `jahr`: Gebäude-AK plus bis dahin gebuchte Herstellungskosten. */
export function afaBasisBisJahr(b: AfaBasis, jahr: number): number {
  let summe = jahr >= jahrVon(b.start) ? b.gebaeudeAkCent : 0;
  for (const t of b.tranchen) if (jahrVon(t.monat) <= jahr) summe += t.betragCent;
  return summe;
}

/**
 * Monate einer Komponente ab `ab` im Jahr `jahr`, beim Verkauf (Z16) nur bis zum Vollzugsmonat `ende` (er zählt mit), danach 0.
 * Je Komponente gerechnet, damit eine Tranche aus dem Verkaufsjahr nicht zweimal zeitanteilig gekürzt wird.
 */
export function afaMonateBis(ab: MonthIndex, jahr: number, ende?: MonthIndex): number {
  const m = afaMonate(ab, jahr);
  if (ende === undefined) return m;
  const jEnde = jahrVon(ende);
  if (jahr > jEnde) return 0;
  if (jahr < jEnde) return m;
  const besitz =
    jahrVon(ab) === jahr ? monatVon(ende) - monatVon(ab) + pw('tax.afa.zeitanteil') : monatVon(ende);
  return Math.min(Math.max(besitz, 0), m);
}

/** Monate des Jahres, in denen du ab `ab` selbst darin gewohnt hast. Zeiträume überschneiden sich nicht. */
export function pausenMonate(b: Pick<AfaBasis, 'pausen' | 'ende'>, ab: MonthIndex, jahr: number): number {
  let summe = 0;
  for (const p of b.pausen ?? []) {
    const von = Math.max(p.ab, ab, monthIndex(jahr, 1));
    const bis = Math.min(p.bis ?? monthIndex(jahr, MONATE), b.ende ?? Infinity, monthIndex(jahr, MONATE));
    summe += Math.max(0, bis - von + 1);
  }
  return summe;
}

const afaMonateVon = (b: AfaBasis, ab: MonthIndex, jahr: number): number =>
  Math.max(0, afaMonateBis(ab, jahr, b.ende) - pausenMonate(b, ab, jahr));

/** AfA des Jahres ohne Deckelung durch den Restbuchwert. */
export function afaRoh(b: AfaBasis, jahr: number): number {
  let summe = komponente(b.gebaeudeAkCent, b.satzBp, afaMonateVon(b, b.start, jahr));
  for (const t of b.tranchen) summe += komponente(t.betragCent, b.satzBp, afaMonateVon(b, t.monat, jahr));
  return summe;
}

/** Summe der bis zum Verkauf (Vollzugsmonat) abgezogenen AfA, mit Deckelung je Jahr. */
export function afaBisVerkauf(b: AfaBasis & { ende: MonthIndex }): Cents {
  return cents(afaKumuliertVor(b, jahrVon(b.ende) + 1));
}

/** Summe der AfA aller Jahre vor `jahr` mit Deckelung je Jahr. */
export function afaKumuliertVor(b: AfaBasis, jahr: number): number {
  let summe = 0;
  for (let j = jahrVon(b.start); j < jahr; j++) summe += afaJahr(b, j, cents(afaBasisBisJahr(b, j) - summe));
  return summe;
}

/** AfA des Jahres: `min(Bemessungsgrundlage × Satz × n/12, Restbuchwert)`; der Restbuchwert gilt zu Jahresbeginn. */
export function afaJahr(b: AfaBasis, jahr: number, restbuchwertCent: Cents): Cents {
  return cents(Math.max(0, Math.min(afaRoh(b, jahr), restbuchwertCent)));
}

/** Restbuchwert zu Jahresbeginn (bis dahin bekannte Basis minus bisherige AfA). */
export function restbuchwertVorJahr(b: AfaBasis, jahr: number): Cents {
  return cents(afaBasisBisJahr(b, jahr) - afaKumuliertVor(b, jahr));
}

/** AfA des Jahres mit eigenem Restbuchwert (`afaJahr` ohne Hilfsgröße). */
export function afa(b: AfaBasis, jahr: number): Cents {
  return afaJahr(b, jahr, restbuchwertVorJahr(b, jahr));
}

/** Erklär-Karte der AfA: Bemessungsgrundlage, Satz, Monate, Quelle der Aufteilung (Datenvertrag für S-30). */
export function afaErklaerung(
  b: AfaBasis,
  jahr: number,
): { kennzahl: Kennzahl; monate: number; basisCent: Cents; teile: Record<string, Kennzahl> } {
  const monate = Math.max(0, afaMonate(b.start, jahr) - pausenMonate(b, b.start, jahr));
  const jahresbetrag = abgeleitet({
    schluessel: 'steuer.afa.jahresbetrag',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    herleitung: [
      eingabe('afaBasisGebaeude', b.gebaeudeAkCent, 'EUR', '×'),
      { schluessel: 'eingabe.afaSatz', op: '×', wert: b.satzBp, einheit: 'BP' },
    ],
    vereinfachungen: [
      'VEREINFACHUNG_KAUFNEBENKOSTEN',
      ...(b.quelleAufteilung === 'REFERENZ' ? ['VEREINFACHUNG_AUFTEILUNG_REFERENZ'] : []),
    ],
  });
  const anteilig = abgeleitet({
    schluessel: 'steuer.afa.monate',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    herleitung: [aus(jahresbetrag, '×'), eingabe('afaMonate', monate, 'ANZAHL', '×')],
    aus: [jahresbetrag],
  });
  const basis = abgeleitet({
    schluessel: 'steuer.afa.basisAnteilig',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'quotient',
    rundung: 'cent',
    herleitung: [aus(anteilig), eingabe('monateImJahr', MONATE, 'ANZAHL', '÷')],
    aus: [anteilig],
    vereinfachungen: [
      ...jahresbetrag.vereinfachungen,
      ...(monate < MONATE ? ['VEREINFACHUNG_ZEITANTEIL'] : []),
    ],
  });
  const gesamt = afa(b, jahr);
  const tranchenAfa = gesamt - basis.wert;
  const posten = [aus(basis)];
  if (tranchenAfa !== 0) posten.push(eingabe('afaWeitere', tranchenAfa, 'EUR'));
  const kennzahl = abgeleitet({
    schluessel: 'steuer.afa',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: posten,
    aus: [basis],
    vereinfachungen: basis.vereinfachungen,
  });
  return {
    kennzahl,
    monate,
    basisCent: cents(afaBasisBisJahr(b, jahr)),
    // Alle Teile der Herleitung, damit die Erklär-Karte jeden Posten antippbar machen kann.
    teile: Object.fromEntries([kennzahl, basis, anteilig, jahresbetrag].map((k) => [k.schluessel, k])),
  };
}
