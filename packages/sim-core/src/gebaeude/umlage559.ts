/**
 * Modernisierungsumlage (02 §2.11, 12 §4.4): reine Rechnung, keine Rechtsberatung. Regelverfahren § 559: 8 % der
 * anrechenbaren Kosten je Jahr (Kosten minus Förderung minus Erhaltungsanteil), Kappung 3 EUR je m² und Monat in sechs
 * Jahren (2 EUR bei einer Kaltmiete unter 7 EUR je m²). § 559e (geförderter Heizungstausch): 10 % der Kosten nach
 * Förderabzug, Kappung 0,50 EUR je m². § 559c (vereinfacht): pauschaler Abzug, danach fünf Jahre keine weitere Umlage.
 * Staffelmiete schließt die Umlage aus. Gerundet wird einmal, am Ende der Monatsrechnung (ADR 0003).
 */
import { abgeleitet, aus, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';

const EINS = 10_000;
const MONATE_JAHR = 12;

export type UmlageVerfahren = 'REGULAER' | 'VEREINFACHT' | 'HEIZUNG_559E';

/** Eine bereits wirksame Umlage (Monatsbetrag ab einem Monat), für die Kappung und die Sperre. */
export interface WirksameUmlage {
  ab: MonthIndex;
  betragCent: Cents;
  verfahren: UmlageVerfahren;
}

export interface UmlageEingabe {
  verfahren: UmlageVerfahren;
  /** Vereinbarte Kosten plus Mehrkosten. */
  kostenCent: Cents;
  foerderungCent: Cents;
  /** Anteil der Kosten, der ohnehin Instandhaltung gewesen wäre (Alter durch Lebensdauer), in bp. */
  erhaltungsanteilBp: number;
  flaecheM2x100: number;
  /** Aktuelle Kaltmiete je Monat. */
  kaltmieteCent: Cents;
  /** Stichtag der Erklärung (Monat). */
  monat: MonthIndex;
  bisherige: readonly WirksameUmlage[];
  /** Staffelmiete: keine Umlage (§ 557a Abs. 2 Satz 2 BGB). */
  staffel?: boolean;
  /**
   * Indexmiete: Umlage nur für Maßnahmen, die der Vermieter nicht zu vertreten hat (§ 557b Abs. 2 Satz 2 BGB). Das Spiel
   * kennt nur frei gewählte Modernisierungen, deshalb ist die Umlage gesperrt.
   */
  index?: boolean;
}

export type UmlageGrund =
  | 'STAFFEL_VEREINBART'
  | 'INDEX_VEREINBART'
  | 'SPERRE_559C'
  | 'KAPPUNG_AUSGESCHOEPFT'
  | 'KEINE_ANRECHENBAREN_KOSTEN'
  | 'KOSTEN_UEBER_GRENZE'
  | 'KEINE_FOERDERUNG';

export interface ModernisierungsUmlage {
  zulaessig: boolean;
  grund?: UmlageGrund;
  /** Anrechenbare Kosten nach Abzügen. */
  anrechenbarCent: Cents;
  satzBp: number;
  /** Erhöhung je Monat ohne Kappung. */
  ungekapptCent: Cents;
  /** Noch freier Spielraum der Kappung je Monat (Kappung minus Umlagen der letzten sechs Jahre). */
  spielraumCent: Cents;
  kappungGesamtCent: Cents;
  /** Erhöhung je Monat nach Kappung (0, wenn nicht zulässig). */
  erhoehungCent: Cents;
  gekappt: boolean;
}

function ergebnisNull(grund: UmlageGrund, anrechenbar = 0, satzBp = 0): ModernisierungsUmlage {
  return {
    zulaessig: false,
    grund,
    anrechenbarCent: cents(anrechenbar),
    satzBp,
    ungekapptCent: cents(0),
    spielraumCent: cents(0),
    kappungGesamtCent: cents(0),
    erhoehungCent: cents(0),
    gekappt: false,
  };
}

/** Ist eine weitere Umlage wegen eines vereinfachten Verfahrens (§ 559c) bis `monat` gesperrt? */
export function sperreBis(bisherige: readonly WirksameUmlage[]): MonthIndex | undefined {
  let bis: MonthIndex | undefined;
  for (const u of bisherige) {
    if (u.verfahren !== 'VEREINFACHT') continue;
    const ende = plusMonate(u.ab, pw('building.umlage.sperre') * MONATE_JAHR);
    if (bis === undefined || ende > bis) bis = ende;
  }
  return bis;
}

/** Kappung je Monat für die Wohnung: Satz in Cent je m² mal Wohnfläche (Satz hängt von der Miete je m² ab). */
export function kappungGesamtCent(
  e: Pick<UmlageEingabe, 'verfahren' | 'flaecheM2x100' | 'kaltmieteCent'>,
): Cents {
  let satz: number;
  if (e.verfahren === 'HEIZUNG_559E') satz = pw('building.umlage.kappung559e');
  else {
    // Miete je m² unter der Schwelle? `kaltmiete / (fläche/100) < schwelle` ohne Division.
    const niedrig = e.kaltmieteCent * 100 < pw('building.umlage.mieteSchwelle') * e.flaecheM2x100;
    satz = pw(niedrig ? 'building.umlage.kappungNiedrig' : 'building.umlage.kappung');
  }
  return cents(roundHalfAwayFromZero((satz * e.flaecheM2x100) / 100));
}

/** Anrechenbare Kosten und Satz je Verfahren. */
function basis(e: UmlageEingabe): { anrechenbar: number; satzBp: number } | UmlageGrund {
  const nachFoerderung = e.kostenCent - e.foerderungCent;
  if (e.verfahren === 'HEIZUNG_559E') {
    if (e.foerderungCent <= 0) return 'KEINE_FOERDERUNG';
    return { anrechenbar: nachFoerderung, satzBp: pw('building.umlage.satz559e') };
  }
  if (e.verfahren === 'VEREINFACHT') {
    if (e.kostenCent > pw('building.umlage.einfach.grenze')) return 'KOSTEN_UEBER_GRENZE';
    const abzug = pw('building.umlage.einfach.abzug');
    return {
      anrechenbar: roundHalfAwayFromZero((nachFoerderung * (EINS - abzug)) / EINS),
      satzBp: pw('building.umlage.satz'),
    };
  }
  return {
    anrechenbar: roundHalfAwayFromZero((nachFoerderung * (EINS - e.erhaltungsanteilBp)) / EINS),
    satzBp: pw('building.umlage.satz'),
  };
}

export function berechneUmlage(e: UmlageEingabe): ModernisierungsUmlage {
  if (e.staffel) return ergebnisNull('STAFFEL_VEREINBART');
  if (e.index) return ergebnisNull('INDEX_VEREINBART');
  const sperre = sperreBis(e.bisherige);
  if (sperre !== undefined && e.monat < sperre) return ergebnisNull('SPERRE_559C');
  const b = basis(e);
  if (typeof b === 'string') return ergebnisNull(b);
  if (b.anrechenbar <= 0) return ergebnisNull('KEINE_ANRECHENBAREN_KOSTEN', b.anrechenbar, b.satzBp);
  const ungekappt = cents(roundHalfAwayFromZero((b.anrechenbar * b.satzBp) / (EINS * MONATE_JAHR)));
  const gesamt = kappungGesamtCent(e);
  const fenster = plusMonate(e.monat, -pw('building.umlage.kappungJahre') * MONATE_JAHR);
  const schonUmgelegt = e.bisherige.filter((u) => u.ab > fenster).reduce((a, u) => a + u.betragCent, 0);
  const spielraum = cents(Math.max(0, gesamt - schonUmgelegt));
  if (spielraum <= 0) {
    return {
      ...ergebnisNull('KAPPUNG_AUSGESCHOEPFT', b.anrechenbar, b.satzBp),
      ungekapptCent: ungekappt,
      kappungGesamtCent: gesamt,
    };
  }
  const erhoehung = cents(Math.min(ungekappt, spielraum));
  return {
    zulaessig: true,
    anrechenbarCent: cents(b.anrechenbar),
    satzBp: b.satzBp,
    ungekapptCent: ungekappt,
    spielraumCent: spielraum,
    kappungGesamtCent: gesamt,
    erhoehungCent: erhoehung,
    gekappt: erhoehung < ungekappt,
  };
}

/** Rechenwege für die Erklär-Karte: anrechenbare Kosten, Umlage je Jahr und je Monat, Spielraum der Kappung. */
export function umlageErklaerung(e: UmlageEingabe, r: ModernisierungsUmlage): Record<string, Kennzahl> {
  const abzug = e.kostenCent - e.foerderungCent - r.anrechenbarCent;
  const anrechenbar = abgeleitet({
    schluessel: 'building.umlage.anrechenbar',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [
      eingabe('kosten', e.kostenCent, 'EUR', '+'),
      eingabe('foerderung', e.foerderungCent, 'EUR', '−'),
      eingabe('erhaltungsanteil', abzug, 'EUR', '−'),
    ],
    vereinfachungen: ['erhaltungsanteilLinear'],
  });
  const jahr = abgeleitet({
    schluessel: 'building.umlage.jahr',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [aus(anrechenbar), eingabe('satz', r.satzBp, 'BP', '×')],
    aus: [anrechenbar],
  });
  const monat = abgeleitet({
    schluessel: 'building.umlage.monatUngekappt',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'quotient',
    rundung: 'cent',
    herleitung: [aus(jahr), eingabe('monateJahr', MONATE_JAHR, 'ANZAHL', '÷')],
    aus: [jahr],
  });
  const spielraum = abgeleitet({
    schluessel: 'building.umlage.spielraum',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    herleitung: [
      eingabe('kappung', r.kappungGesamtCent, 'EUR', '+'),
      eingabe('schonUmgelegt', r.kappungGesamtCent - r.spielraumCent, 'EUR', '−'),
    ],
  });
  return Object.fromEntries([anrechenbar, jahr, monat, spielraum].map((k) => [k.schluessel, k]));
}

/** Wurde die Maßnahme später als zwölf Monate nach dem angekündigten Beginn begonnen? (§ 559d: Vermutung einer Pflichtverletzung) */
export function pflichtverletzungVermutet(
  angekuendigtMonat: MonthIndex,
  baubeginn: MonthIndex | undefined,
  monat: MonthIndex,
): boolean {
  const beginn = plusMonate(angekuendigtMonat, pw('building.ankuendigung.frist'));
  const grenze = plusMonate(beginn, pw('building.ankuendigung.beginnFrist'));
  return (baubeginn ?? monat) > grenze;
}
