/**
 * Private Veräußerungsgeschäfte nach § 23 EStG (02 §2.13, Z16): Ein Verkauf innerhalb der Spekulationsfrist von zehn Jahren
 * ist steuerbar, danach und bei Eigennutzung steuerfrei. Gewinn = Erlös − Veräußerungskosten − (Anschaffungs- und
 * Herstellungskosten − abgezogene AfA); die Freigrenze gilt je Jahr für die Summe aller Verkäufe (alles oder nichts, Teilverkäufe
 * umgehen nichts, 02 §3.2). Die Steuer liest allein Hauptbuch und Verkaufsabschlüsse (INV-04).
 *
 * Vereinfachungen (die Erklär-Karte nennt sie): Stichtag der Anschaffung ist der Monat der Beurkundung, gerechnet wird auf
 * Monate (ein Verkauf im Monat des zehnten Jahrestags ist noch steuerbar); Verlustverrechnung nur innerhalb des Jahres, kein
 * Verlustvortrag; keine Gewerbesteuer, kein Soli, keine Kirchensteuer (wie die übrige Einkommensteuer im Spiel).
 */
import type { EigennutzungsZeitraum } from '../bestand/typen.ts';
import { abgeleitet, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type Bp, type Cents, cents } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { est } from './tarif.ts';
import { TARIF_JAHRGANG, type Variante } from './typen.ts';

const MONATE = 12;

export type SpekGrund = 'FRIST' | 'EIGENNUTZUNG' | 'FREIGRENZE';

/** Erster Monat, in dem ein Verkauf steuerfrei ist: der Monat nach dem zehnten Jahrestag der Anschaffung. */
export function steuerfreiAb(anschaffung: MonthIndex): MonthIndex {
  return plusMonate(anschaffung, pw('tax.spek.jahre') * MONATE + 1);
}

export function innerhalbFrist(anschaffung: MonthIndex, verkauf: MonthIndex): boolean {
  return verkauf < steuerfreiAb(anschaffung);
}

export type EigennutzungsVariante = 'DURCHGEHEND' | 'DREI_JAHRE';

/**
 * Eigennutzungsausnahme nach § 23 Abs. 1 Satz 1 Nr. 1 Satz 3 EStG (IC-Vault [[Spekulationsfrist]], Stand 2026-09-27): steuerfrei,
 * wenn du das Objekt zwischen Anschaffung (Übergabe) und Veräußerung ausschließlich selbst bewohnt hast (`DURCHGEHEND`) oder im
 * Veräußerungsjahr und in den beiden Vorjahren (`DREI_JAHRE`; das erste Jahr muss nicht voll sein, keine Mindestdauer von drei
 * vollen Jahren). Gerechnet auf Monate; aneinander anschließende Zeiträume zählen als einer. null: keine Ausnahme.
 */
export function eigennutzungAusnahme(
  zeitraeume: readonly EigennutzungsZeitraum[],
  uebergabe: MonthIndex,
  veraeusserung: MonthIndex,
): EigennutzungsVariante | null {
  const sortiert = [...zeitraeume].sort((a, b) => a.ab - b.ab);
  // Zusammenhängender Zeitraum, der den Monat der Veräußerung enthält.
  let ab: number | null = null;
  let bis = Number.NEGATIVE_INFINITY;
  for (const z of sortiert) {
    const ende = z.bis ?? Number.POSITIVE_INFINITY;
    if (ab !== null && z.ab <= bis + 1) bis = Math.max(bis, ende);
    else if (z.ab <= veraeusserung) {
      ab = z.ab;
      bis = ende;
    }
    if (ab !== null && z.ab > veraeusserung) break;
  }
  if (ab === null || bis < veraeusserung) return null;
  if (ab <= uebergabe) return 'DURCHGEHEND';
  const ersterTeil = monthIndex(jahrVon(veraeusserung) - pw('tax.spek.eigennutzung.vorjahre'), MONATE);
  return ab <= ersterTeil ? 'DREI_JAHRE' : null;
}

export interface SpekEingabe {
  anschaffungMonat: MonthIndex;
  verkaufMonat: MonthIndex;
  erloesCent: Cents;
  /** Kaufpreis plus Kaufnebenkosten. */
  anschaffungskostenCent: Cents;
  /** Nachträgliche Herstellungskosten (aktivierte Erhaltung aus der 15-%-Grenze), Teil der abschreibbaren Basis. */
  herstellungCent: Cents;
  /** Bis zum Verkauf abgezogene AfA (mindert die Anschaffungskosten, § 23 Abs. 3). */
  afaAbgezogenCent: Cents;
  /** Makler des Verkäufers, Notar und Löschung. */
  veraeusserungskostenCent: Cents;
  /** Ausschließlich zu eigenen Wohnzwecken genutzt (Zeitraum Anschaffung bis Verkauf oder Verkaufsjahr plus Vorjahre). */
  eigengenutzt: boolean;
}

export interface SpekGewinn {
  /** Gewinn nach § 23 (Cent, kann negativ sein); auch bei Steuerfreiheit berechnet, damit die Vorschau ihn zeigen kann. */
  gewinnCent: Cents;
  /** Steuerbar: innerhalb der Frist und nicht eigengenutzt. */
  steuerbar: boolean;
  grund: Exclude<SpekGrund, 'FREIGRENZE'> | null;
  /** Erster Monat der Steuerfreiheit (Datum der Steuerfreiheit für die Anzeige). */
  steuerfreiAb: MonthIndex;
  erklaerung: Kennzahl;
}

/** Gewinn eines Verkaufs und seine Steuerbarkeit (ohne Freigrenze, die gilt über das Jahr). */
export function spekGewinn(e: SpekEingabe): SpekGewinn {
  const fortgefuehrt = e.anschaffungskostenCent + e.herstellungCent - e.afaAbgezogenCent;
  const gewinn = cents(e.erloesCent - e.veraeusserungskostenCent - fortgefuehrt);
  const frei = steuerfreiAb(e.anschaffungMonat);
  const grund: SpekGewinn['grund'] = e.eigengenutzt
    ? 'EIGENNUTZUNG'
    : e.verkaufMonat >= frei
      ? 'FRIST'
      : null;
  return {
    gewinnCent: gewinn,
    steuerbar: grund === null,
    grund,
    steuerfreiAb: frei,
    erklaerung: abgeleitet({
      schluessel: 'steuer.spekulation.gewinn',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      herleitung: [
        eingabe('erloes', e.erloesCent, 'EUR'),
        eingabe('veraeusserungskosten', e.veraeusserungskostenCent, 'EUR', '−'),
        eingabe('anschaffungskosten', e.anschaffungskostenCent + e.herstellungCent, 'EUR', '−'),
        eingabe('abgezogeneAfa', e.afaAbgezogenCent, 'EUR'),
      ],
      vereinfachungen: ['spek.stichtagBeurkundung', 'spek.monatsgenau', 'spek.ohneVerlustvortrag'],
    }),
  };
}

/** Steuerpflichtiger Betrag eines Jahres: Summe der steuerbaren Gewinne, Freigrenze alles oder nichts, nie negativ. */
export function spekSteuerpflichtig(summeGewinnCent: number): Cents {
  if (summeGewinnCent < pw('tax.spek.freigrenzeCent')) return cents(0);
  return cents(summeGewinnCent);
}

export interface SpekSteuerEingabe {
  zveUebrigCent: Cents;
  variante: Variante;
  grenzsteuersatzBp: Bp;
}

/** Einkommensteuer auf den Veräußerungsgewinn des Jahres: `est(zvE + pflichtig) − est(zvE)`. */
export function spekSteuerJahr(summeGewinnCent: number, e: SpekSteuerEingabe): Cents {
  const pflichtig = spekSteuerpflichtig(summeGewinnCent);
  if (pflichtig === 0) return cents(0);
  const mit = est(cents(e.zveUebrigCent + pflichtig), TARIF_JAHRGANG, e.variante, e.grenzsteuersatzBp);
  const ohne = est(e.zveUebrigCent, TARIF_JAHRGANG, e.variante, e.grenzsteuersatzBp);
  return cents(mit.steuerCent - ohne.steuerCent);
}

/**
 * Steuer, die auf diesen Verkauf entfällt: Steuer des Jahres mit ihm minus Steuer des Jahres ohne ihn. Die Summe über alle
 * Verkäufe eines Jahres ist damit gleich der Steuer auf den Gesamtgewinn (Teilverkäufe umgehen die Freigrenze nicht).
 */
export function spekSteuerDiesesVerkaufs(
  vorherCent: number,
  dieserCent: number,
  e: SpekSteuerEingabe,
): { steuerCent: Cents; erklaerung: Kennzahl; freigrenzeAngewandt: boolean } {
  const mit = spekSteuerJahr(vorherCent + dieserCent, e);
  const ohne = spekSteuerJahr(vorherCent, e);
  const steuer = cents(mit - ohne);
  return {
    steuerCent: steuer,
    freigrenzeAngewandt: spekSteuerpflichtig(vorherCent + dieserCent) === 0,
    erklaerung: abgeleitet({
      schluessel: 'steuer.spekulation.steuer',
      einheit: 'EUR',
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      herleitung: [
        eingabe('steuerJahrMitVerkauf', mit, 'EUR'),
        eingabe('steuerJahrOhneVerkauf', ohne, 'EUR', '−'),
      ],
      vereinfachungen: ['spek.freigrenze', 'spek.sofortGebucht', 'spek.ohneVvDesJahres'],
    }),
  };
}

/**
 * Hinweis „gewerblicher Grundstückshandel“: so viele oder mehr Verkäufe im Zeitraum (Spielregel, keine Rechtsgrenze).
 * `vorherige`: Verkaufsmonate bisheriger Verkäufe; `neu`: der geplante Verkaufsmonat.
 */
export function gewerblicherHandelHinweis(vorherige: readonly MonthIndex[], neu: MonthIndex): boolean {
  const ab = plusMonate(neu, -pw('tax.spek.warnung.jahre') * MONATE);
  const imZeitraum = vorherige.filter((m) => m > ab && m <= neu).length + 1;
  return imZeitraum >= pw('tax.spek.warnung.anzahl');
}

/** Jahr eines Verkaufs für die Zuordnung der Freigrenze. */
export function verkaufsJahr(verkauf: MonthIndex): number {
  return jahrVon(verkauf);
}

/**
 * Splitting nach § 32a Abs. 5 EStG für Paare: `2 × est(zvE ÷ 2)`, nur für den Tarif (Variante TARIF).
 * Ohne Beleg im Vault (Lücke) und nicht an den Verkaufspfad angeschlossen.
 */
export function estSplitting(zveCent: Cents): Cents {
  const halb = cents(Math.floor(Math.max(0, zveCent) / 2));
  return cents(2 * est(halb, TARIF_JAHRGANG, 'TARIF').steuerCent);
}
