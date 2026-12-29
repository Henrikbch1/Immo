/**
 * Bankkennzahlen K31 bis K35 (02 §2.5, research/10 §1.4 und §2.4): Beleihungswert, Beleihungsauslauf, Kaufnebenkosten,
 * Haushaltsüberschuss und höchstes Darlehen. Reine Funktionen der Schicht „Kalkulation“: sie kennen nur die Eingabe und
 * den Ansatz der Bank, nie `bank/` oder den Spielstand. Die Entscheidung trifft `bank/pruefe.ts`.
 */
import { type Bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Bundesland, ParameterId } from '../parameter/parameter.ts';
import { kaufnebenkosten } from './kalkulation.ts';
import { abgeleitet, aus, eingabe, type Kennzahl, type Posten } from './kennzahl.ts';

/** Unterlagen für den Kreditantrag (03 S-17 Schritt 3): persönliche und Objektunterlagen. */
export const PERSOENLICHE_UNTERLAGEN = [
  'SELBSTAUSKUNFT',
  'GEHALTSNACHWEISE',
  'ARBEITSVERTRAG',
  'STEUERBESCHEIDE',
  'KONTOAUSZUEGE',
  'EK_NACHWEIS',
] as const;
export const OBJEKT_UNTERLAGEN = ['EXPOSE', 'GRUNDBUCHAUSZUG', 'MIETVERTRAG', 'WEG_PROTOKOLLE'] as const;
export type UnterlagenId = (typeof PERSOENLICHE_UNTERLAGEN)[number] | (typeof OBJEKT_UNTERLAGEN)[number];

export type Beschaeftigungsart = 'UNBEFRISTET' | 'PROBEZEIT' | 'BEFRISTET' | 'SELBSTSTAENDIG';

export interface AntragEingabe {
  objekt: {
    kaufpreisCent: Cents;
    marktwertCent: Cents;
    bundesland: Bundesland;
    nkmIstMonatCent: Cents;
    kalteBkMonatCent: Cents;
    mietvertragVorhanden: boolean;
    maklerSatzBp: Bp | null;
    /**
     * Z19: Monat des Erwerbs, wenn dort ein früherer Grunderwerbsteuersatz gilt (historisches Szenario). Fehlt das Feld,
     * gilt der aktuelle Satz; freie Spiele setzen es nie, ihr Hash bleibt gleich.
     */
    grestMonat?: MonthIndex;
  };
  darlehenWunschCent: Cents;
  zinsbindungJahre: 5 | 10 | 15 | 20;
  anfTilgungBp: Bp;
  ekEinsatzCent: Cents;
  person: {
    nettoMonatCent: Cents;
    beschaeftigung: Beschaeftigungsart;
    jahreSelbststaendig?: number;
    personen: number;
    wohnkostenMonatCent: Cents;
    lebenshaltungIstMonatCent: Cents;
    ratenMonatCent: Cents;
    dispoRahmenCent: Cents;
    kartenRahmenCent: Cents;
    schufaNegativ: boolean;
    /** Preisniveau seit dem Spielstart (10.000 = unverändert): Die Bank passt ihre Pauschale an. Ohne Angabe unverändert. */
    preisniveauBp?: number;
  };
  liquideCent: Cents;
  bestand: ReadonlyArray<{
    nkmIstMonatCent: Cents;
    kalteBkMonatCent: Cents;
    kapitaldienstMonatCent: Cents;
    nuKostenMonatCent: Cents;
    /** Z15 (PS7): Restschuld und Marktwert des Objekts; fehlen sie, kann die Portfoliobetrachtung nicht tragen. */
    restschuldCent?: Cents;
    marktwertCent?: Cents;
  }>;
  /** Z15 (PS7): zugesagte, noch nicht ausgezahlte Darlehen anderer Käufe; zählen in Gesamtbeleihung und Einkommensgrenze. */
  zugesagtCent?: Cents;
  unterlagen: ReadonlyArray<UnterlagenId>;
}

/** Rechenansatz einer Bank (Auszug aus `BankWerte` plus Haushaltspauschalen); kennt `bank/` nicht. */
export interface BankAnsatz {
  /** Profil, aus dem die Werte stammen (nur für den Verweis auf Parameter in der Herleitung). */
  profil?: 'A' | 'B';
  bwFaktorBp: Bp;
  mietBasis: 'JBKM' | 'JNKM';
  mietAnrechnungBp: Bp;
  mietAnrechnungOhneVertragBp: Bp;
  stresszinsBp: Bp;
  stressModus: 'NUR_STRESSZINS' | 'STRESSZINS_PLUS_TILGUNG';
  lebenshaltungPauschaleCent: Cents;
  rahmenBelastungBp: Bp;
}

export interface Bankrechnung {
  beleihungswert: Kennzahl;
  beleihungsauslauf: Kennzahl;
  knk: Kennzahl;
  anrechenbareMiete: Kennzahl;
  einnahmen: Kennzahl;
  ausgaben: Kennzahl;
  kapitaldienstStress: Kennzahl;
  ueberschuss: Kennzahl;
  haushaltsMax: Kennzahl;
  liquideNachKauf: Kennzahl;
  ekQuote: Kennzahl;
  /** Zwischenschritte der Herleitung (Schlüssel wie in den Posten), damit jede Zahl antippbar ist. */
  zwischen: Record<string, Kennzahl>;
}

const MONATE = 12;

/** Posten mit Verweis auf den Profilparameter (Status und Quelle über die Registry), wenn das Profil bekannt ist. */
function profilPosten(
  name: string,
  wert: number,
  einheit: Posten['einheit'],
  a: BankAnsatz,
  feld: string,
  op: Posten['op'] = '×',
): Posten {
  const p = eingabe(name, wert, einheit, op);
  if (a.profil) p.parameter = `bank.profil.${a.profil}.${feld}` as ParameterId;
  return p;
}

/** Monatliche Mietbasis der Bank: Nettokaltmiete, bei Profil A plus kalte Betriebskosten (Jahresbruttokaltmiete ÷ 12). */
function mietbasisMonat(nkm: Cents, kalteBk: Cents, basis: BankAnsatz['mietBasis']): Cents {
  return cents(basis === 'JBKM' ? nkm + kalteBk : nkm);
}

/** K31 Beleihungswert = Marktwert × Beleihungswertfaktor der Bank. */
export function beleihungswert(marktwertCent: Cents, b: Pick<BankAnsatz, 'bwFaktorBp' | 'profil'>): Kennzahl {
  return abgeleitet({
    schluessel: 'bank.beleihungswert',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [
      eingabe('marktwert', marktwertCent, 'EUR'),
      profilPosten('bwFaktor', b.bwFaktorBp, 'BP', b as BankAnsatz, 'bwFaktor'),
    ],
  });
}

/** K32 Beleihungsauslauf = Darlehen ÷ Beleihungswert, in Basispunkten. */
export function beleihungsauslauf(darlehenCent: Cents, bw: Kennzahl): Kennzahl {
  return abgeleitet({
    schluessel: 'bank.beleihungsauslauf',
    einheit: 'BP',
    zeitbezug: 'EINMALIG',
    rechenart: 'quotient',
    herleitung: [eingabe('darlehen', darlehenCent, 'EUR'), { ...aus(bw, '÷') }],
    aus: [bw],
  });
}

/** Anrechnungssatz der Miete (mit oder ohne Mietvertrag). */
export function mietAnrechnungBp(b: BankAnsatz, mietvertragVorhanden: boolean): Bp {
  return mietvertragVorhanden ? b.mietAnrechnungBp : b.mietAnrechnungOhneVertragBp;
}

/** Ganzzahliger Stresssatz der Bank in Basispunkten (K34). */
export function stresssatzBp(b: BankAnsatz, anfTilgungBp: Bp): Bp {
  return (b.stressModus === 'STRESSZINS_PLUS_TILGUNG' ? b.stresszinsBp + anfTilgungBp : b.stresszinsBp) as Bp;
}

/** Lebenshaltungspauschale der Bank für die Haushaltsgröße (1, 2, 3 = Mittel aus 2 und 4, ab 4 gilt 4). */
export function pauschaleFuer(personen: number, p1: Cents, p2: Cents, p4: Cents): Cents {
  if (personen <= 1) return p1;
  if (personen === 2) return p2;
  if (personen === 3) return cents(roundHalfAwayFromZero((p2 + p4) / 2));
  return p4;
}

/**
 * K31 bis K35 und Hilfsgrößen für einen Kreditantrag (research/10 §2.4 Haushaltsrechnung). Alle Haushaltsgrößen gelten
 * je Monat, Beleihungswert, Knk und Liquidität einmalig. Bonität und Person verändern nie diese Rechnung, nur die
 * Entscheidung in `bank/pruefe.ts` (Spreads, Zusage oder Absage).
 */
export function bankrechnung(a: AntragEingabe, b: BankAnsatz): Bankrechnung {
  const zwischen: Record<string, Kennzahl> = {};
  const bw = beleihungswert(a.objekt.marktwertCent, b);
  const auslauf = beleihungsauslauf(a.darlehenWunschCent, bw);
  const knk = kaufnebenkosten({
    kaufpreis: a.objekt.kaufpreisCent,
    bundesland: a.objekt.bundesland,
    maklerSatz: a.objekt.maklerSatzBp,
    ...(a.objekt.grestMonat !== undefined ? { monat: a.objekt.grestMonat } : {}),
  }).summe;

  // K33 anrechenbare Miete des neuen Objekts (je Monat)
  const mieteSatz = mietAnrechnungBp(b, a.objekt.mietvertragVorhanden);
  const mietbasis = abgeleitet({
    schluessel: 'bank.mietbasis',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    herleitung: [
      eingabe('nettokaltmiete', a.objekt.nkmIstMonatCent, 'EUR'),
      ...(b.mietBasis === 'JBKM' ? [eingabe('kalteBetriebskosten', a.objekt.kalteBkMonatCent, 'EUR')] : []),
    ],
  });
  zwischen['bank.mietbasis'] = mietbasis;
  const anrechenbareMiete = abgeleitet({
    schluessel: 'bank.anrechenbareMiete',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'produkt',
    rundung: 'cent',
    herleitung: [
      aus(mietbasis, '+'),
      a.objekt.mietvertragVorhanden
        ? profilPosten('mietAnrechnung', mieteSatz, 'BP', b, 'mietAnrechnung.min')
        : profilPosten('mietAnrechnungOhneVertrag', mieteSatz, 'BP', b, 'mietAnrechnungOhneVertrag'),
    ],
    aus: [mietbasis],
  });

  // Bestandsmieten (Vertrag vorhanden, gleicher Anrechnungssatz wie beim neuen Objekt mit Vertrag)
  const bestandMiete = a.bestand.reduce(
    (s, o) =>
      s +
      roundHalfAwayFromZero(
        (mietbasisMonat(o.nkmIstMonatCent, o.kalteBkMonatCent, b.mietBasis) * b.mietAnrechnungBp) / 10_000,
      ),
    0,
  );
  const bestandKosten = a.bestand.reduce((s, o) => s + o.kapitaldienstMonatCent + o.nuKostenMonatCent, 0);

  const einnahmenPosten: Posten[] = [
    eingabe('netto', a.person.nettoMonatCent, 'EUR'),
    aus(anrechenbareMiete),
    ...(a.bestand.length > 0 ? [eingabe('bestandsmieten', bestandMiete, 'EUR')] : []),
  ];
  const einnahmen = abgeleitet({
    schluessel: 'bank.einnahmen',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    herleitung: einnahmenPosten,
    aus: [anrechenbareMiete],
  });

  const pauschale = roundHalfAwayFromZero(
    (b.lebenshaltungPauschaleCent * (a.person.preisniveauBp ?? 10_000)) / 10_000,
  );
  const lebenshaltung = Math.max(pauschale, a.person.lebenshaltungIstMonatCent);
  const rahmen = roundHalfAwayFromZero(
    ((a.person.dispoRahmenCent + a.person.kartenRahmenCent) * b.rahmenBelastungBp) / 10_000,
  );
  const ausgaben = abgeleitet({
    schluessel: 'bank.ausgaben',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    herleitung: [
      eingabe('wohnkosten', a.person.wohnkostenMonatCent, 'EUR'),
      eingabe('lebenshaltungBank', lebenshaltung, 'EUR'),
      eingabe('bestehendeRaten', a.person.ratenMonatCent, 'EUR'),
      eingabe('rahmenBelastung', rahmen, 'EUR'),
      ...(a.bestand.length > 0 ? [eingabe('bestandKosten', bestandKosten, 'EUR')] : []),
    ],
  });

  // K34 Stressbelastung des neuen Darlehens (je Monat)
  const stressSatz = stresssatzBp(b, a.anfTilgungBp);
  const stressJahr = abgeleitet({
    schluessel: 'bank.stressJahr',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'produkt',
    herleitung: [
      eingabe('darlehen', a.darlehenWunschCent, 'EUR'),
      profilPosten('stresszins', stressSatz, 'BP', b, 'stresszins.min'),
    ],
  });
  zwischen['bank.stressJahr'] = stressJahr;
  const kapitaldienstStress = abgeleitet({
    schluessel: 'bank.kapitaldienstStress',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'quotient',
    rundung: 'cent',
    herleitung: [aus(stressJahr), eingabe('monateProJahr', MONATE, 'ANZAHL', '÷')],
    aus: [stressJahr],
    vereinfachungen: ['stresszinsNurZins'],
  });

  // K35 Überschuss und höchstes Darlehen
  const ueberschuss = abgeleitet({
    schluessel: 'bank.ueberschuss',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    herleitung: [aus(einnahmen), aus(ausgaben, '−'), aus(kapitaldienstStress, '−')],
    aus: [einnahmen, ausgaben, kapitaldienstStress],
  });
  const frei = abgeleitet({
    schluessel: 'bank.freiVorKapitaldienst',
    einheit: 'EUR',
    zeitbezug: 'MONAT',
    rechenart: 'summe',
    herleitung: [aus(einnahmen), aus(ausgaben, '−')],
    aus: [einnahmen, ausgaben],
  });
  zwischen['bank.freiVorKapitaldienst'] = frei;
  // Darlehen, bei dem der Überschuss null wird: (Einnahmen − Ausgaben) × 12 ÷ Stresssatz, auf volle Euro abgerundet.
  const haushaltsMax = abgeleitet({
    schluessel: 'bank.haushaltsMax',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'quotient',
    rundung: 'euroAb',
    herleitung: [
      eingabe('freiJahr', Math.max(0, frei.wert * MONATE), 'EUR'),
      eingabe('stresssatz', Math.max(1, stressSatz) / 10_000, 'FAKTOR', '÷'),
    ],
    aus: [frei],
  });

  const liquideNachKauf = abgeleitet({
    schluessel: 'bank.liquideNachKauf',
    einheit: 'EUR',
    zeitbezug: 'EINMALIG',
    rechenart: 'summe',
    herleitung: [eingabe('liquide', a.liquideCent, 'EUR'), eingabe('ekEinsatz', a.ekEinsatzCent, 'EUR', '−')],
  });
  const ekQuote = abgeleitet({
    schluessel: 'bank.ekQuote',
    einheit: 'BP',
    zeitbezug: 'EINMALIG',
    rechenart: 'quotient',
    herleitung: [
      eingabe('kaufpreis', a.objekt.kaufpreisCent, 'EUR'),
      eingabe('darlehen', a.darlehenWunschCent, 'EUR', '−'),
      eingabe('kaufpreis', a.objekt.kaufpreisCent, 'EUR', '÷'),
    ],
  });

  return {
    beleihungswert: bw,
    beleihungsauslauf: auslauf,
    knk,
    anrechenbareMiete,
    einnahmen,
    ausgaben,
    kapitaldienstStress,
    ueberschuss,
    haushaltsMax,
    liquideNachKauf,
    ekQuote,
    zwischen,
  };
}
