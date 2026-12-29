/** Parameter-Registry (ADR 0009, 04 §3.4): jede Fachzahl mit Status, Quelle und Stand. */
import { AKQUISE_PARAMETER, type AkquiseParameterId } from '../akquise/parameter.ts';
import { ANGEBOT_PARAMETER, type AngebotParameterId } from '../angebote/parameter.ts';
import { AUFLOESUNG_PARAMETER, type AufloesungParameterId } from '../aufloesung/parameter.ts';
import { BANK_PARAMETER, type BankParameterId } from '../bank/parameter.ts';
import { BETRIEBSKOSTEN_PARAMETER, type BetriebskostenParameterId } from '../betriebskosten/parameter.ts';
import { BEWERTUNG_PARAMETER, type BewertungParameterId } from '../bewertung/parameter.ts';
import { DIENSTLEISTER_PARAMETER, type DienstleisterParameterId } from '../dienstleister/parameter.ts';
import { DOKUMENT_PARAMETER, type DokumentParameterId } from '../dokumente/parameter.ts';
import { ENERGIE_PARAMETER, type EnergieParameterId } from '../energie/parameter.ts';
import { KATALOG_PARAMETER, type KatalogParameterId } from '../ereignisse/katalogParameter.ts';
import { EREIGNIS_PARAMETER, type EreignisParameterId } from '../ereignisse/parameter.ts';
import { GEBAEUDE_PARAMETER, type GebaeudeParameterId } from '../gebaeude/parameter.ts';
import { PROJEKT_PARAMETER, type ProjektParameterId } from '../gebaeude/parameterProjekt.ts';
import { GRUNDRISS_PARAMETER, type GrundrissParameterId } from '../grundriss/parameter.ts';
import { INSERAT_PARAMETER, type InseratParameterId } from '../inserate/parameter.ts';
import { KRISE_PARAMETER, type KriseParameterId } from '../krise/parameter.ts';
import { MANGEL_PARAMETER, type MangelParameterId } from '../maengel/parameter.ts';
import { MAKRO_PARAMETER } from '../makro/parameter.ts';
import { NETZWERK_PARAMETER, type NetzwerkParameterId } from '../netzwerk/parameter.ts';
import { PORTFOLIO_PARAMETER, type PortfolioParameterId } from '../projektion/portfolioParameter.ts';
import { STRESS_PARAMETER, type StressParameterId } from '../projektion/stressParameter.ts';
import { REGEL_PARAMETER, type RegelParameterId } from '../regeln/parameter.ts';
import { REGION_PARAMETER, type RegionParameterId } from '../region/parameter.ts';
import { RUNDGANG_PARAMETER, type RundgangParameterId } from '../rundgang/parameter.ts';
import { CHECKPOINT_PARAMETER, type CheckpointParameterId } from '../speichern/checkpointParameter.ts';
import { LEBEN_PARAMETER, type LebenParameterId } from '../spieler/lebenParameter.ts';
import { ZEIT_PARAMETER, type ZeitParameterId } from '../spieler/zeitParameter.ts';
import { STEUER_PARAMETER, type SteuerParameterId } from '../steuer/parameter.ts';
import { STRUKTUR_PARAMETER, type StrukturParameterId } from '../steuer/strukturParameter.ts';
import { TELEFON_PARAMETER, type TelefonParameterId } from '../telefon/parameter.ts';
import { VERKAUF_PARAMETER, type VerkaufParameterId } from '../verkauf/parameter.ts';
import { VERMIETUNG_PARAMETER, type VermietungParameterId } from '../vermietung/parameter.ts';
import { VERSICHERUNG_PARAMETER, type VersicherungParameterId } from '../versicherung/parameter.ts';
import { WEG_PARAMETER, type WegParameterId } from '../weg/parameter.ts';
import { WERTUNG_PARAMETER, type WertungParameterId } from '../wertung/parameter.ts';
import { WOHNEN_PARAMETER, type WohnenParameterId } from '../wohnen/parameter.ts';
import { SPIELSTART_PARAMETER } from './spielstart.ts';

export type ParameterStatus = 'BELEGT' | 'ABGELEITET' | 'GESCHÄTZT' | 'DESIGN';

export interface Parameter<T = number> {
  id: string;
  titel: string;
  wert: T;
  einheit:
    | 'bp'
    | 'cent'
    | 'jahre'
    | 'monate'
    | 'tage'
    | 'anteil'
    | 'jahr'
    | 'einwohner'
    | 'faktor_x100'
    | 'text'
    | 'zeichen'
    | 'anzahl';
  status: ParameterStatus;
  /** Vault-Notiz oder Recherche-Dokument, z. B. „[[Zins]]“. */
  quelle: string;
  /** Inhaltlicher Stand, z. B. „2026-09-30“. */
  stand: string;
  gueltigAb?: string;
  gueltigBis?: string;
  hinweis?: string;
  /** Eintrag im Lücken-Register (02 §5, 09 §10), solange der Wert nicht belegt ist, z. B. „LR-74“. */
  luecke?: string;
}

/** Regelstand der Spieldaten (rulesVersion). */
export const RULES_VERSION = 'de-2026.1';

export const PARAMETER = {
  'darlehen.sollzins.beispiel2026': {
    id: 'darlehen.sollzins.beispiel2026',
    titel: 'Beispiel-Sollzins 10 Jahre Zinsbindung',
    wert: 400,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: '[[Zins]] (Marktbeobachtung 3,9–4,5 % effektiv, Sicherheit B)',
    stand: '2026-09-30',
    hinweis: 'Mitte der beobachteten Spanne; Sollzins ≈ Effektivzins angenommen (keine Kreditnebenkosten).',
  },
  'darlehen.anfangstilgung.standard': {
    id: 'darlehen.anfangstilgung.standard',
    titel: 'Anfängliche Tilgung (Voreinstellung)',
    wert: 200,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: '[[Annuitaet]] (Beispiele mit 2 % Tilgung)',
    stand: '2020-11',
  },
  'darlehen.zinsbindung.standard': {
    id: 'darlehen.zinsbindung.standard',
    titel: 'Zinsbindung (Voreinstellung)',
    wert: 10,
    einheit: 'jahre',
    status: 'DESIGN',
    quelle: '[[Zins]] (Marktbeobachtung für 10 Jahre Zinsbindung)',
    stand: '2026-09-30',
  },
  'darlehen.verrechnung': {
    id: 'darlehen.verrechnung',
    titel: 'Zinsverrechnung monatlich nachschüssig',
    wert: 12,
    einheit: 'monate',
    status: 'BELEGT',
    quelle: '[[Annuitaet]], [[Tilgung]] (Tilgungsplan mit monatlicher Verrechnung)',
    stand: '2020-11',
  },
  'darlehen.sondertilgung.zeitpunkt': {
    id: 'darlehen.sondertilgung.zeitpunkt',
    titel: 'Sondertilgung jeweils am Ende eines Darlehensjahres',
    wert: 12,
    einheit: 'monate',
    status: 'DESIGN',
    quelle: 'Vereinfachung im Spiel; vertragliche Sondertilgungsrechte sind institutsabhängig',
    stand: '2026-11-27',
  },
} as const satisfies Record<string, Parameter>;

/** Bundesländer (ISO-3166-2-Kürzel ohne „DE-“). */
export const BUNDESLAENDER = [
  'BW',
  'BY',
  'BE',
  'BB',
  'HB',
  'HH',
  'HE',
  'MV',
  'NI',
  'NW',
  'RP',
  'SL',
  'SN',
  'ST',
  'SH',
  'TH',
] as const;
export type Bundesland = (typeof BUNDESLAENDER)[number];

const GREST_QUELLE_VAULT = '[[Regionale-Rechtsmatrix]], [[Kaufnebenkosten]] (Vault, Stand 2026-09-30)';
const GREST_OFFEN = 'Landesgesetz noch nicht im Wortlaut geprüft (LR-09); Satz am Tag des Erwerbsvorgangs.';

function grest(land: Bundesland, wert: number, extra: Partial<Parameter> = {}): Parameter {
  return {
    id: `knk.grest.${land}`,
    titel: `Grunderwerbsteuersatz ${land}`,
    wert,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: GREST_QUELLE_VAULT,
    stand: '2026-09-30',
    hinweis: GREST_OFFEN,
    ...extra,
  };
}

/**
 * Grunderwerbsteuer je Land (research/10 K05, 02 §2.5, Primärprüfung research/25 §6).
 * NW ist gegen den Gesetzestext geprüft (BELEGT); NI und HB nur Sicherheit B → bis zur Primärquelle GESCHÄTZT.
 */
export const GREST_PARAMETER: Record<`knk.grest.${Bundesland}`, Parameter> = {
  'knk.grest.BW': grest('BW', 500),
  'knk.grest.BY': grest('BY', 350, { hinweis: `Bundessatz § 11 Abs. 1 GrEStG. ${GREST_OFFEN}` }),
  'knk.grest.BE': grest('BE', 600),
  'knk.grest.BB': grest('BB', 650),
  'knk.grest.HB': grest('HB', 550, {
    quelle: 'research/25 §6: Brem.GBl. 2025 Nr. 9 (Gesetz vom 22.01.2025), Sicherheit B',
    stand: '2026-11-27',
    gueltigAb: '2025-07-01',
    hinweis: 'Für Erwerbsvorgänge ab 01.07.2025 (vorher 5,0 %). Gesetzblatt nicht im Wortlaut geöffnet.',
  }),
  'knk.grest.HH': grest('HH', 550),
  'knk.grest.HE': grest('HE', 600),
  'knk.grest.MV': grest('MV', 600),
  'knk.grest.NI': grest('NI', 500, {
    quelle: 'research/25 §6: Haushaltsbegleitgesetz 2014 (lt. PwC), Sicherheit B/C',
    stand: '2026-11-27',
    gueltigAb: '2014-01-01',
    hinweis: 'Gesetzestext nicht gefunden, Fundstelle uneinheitlich (LR-09).',
  }),
  'knk.grest.NW': grest('NW', 650, {
    status: 'BELEGT',
    quelle:
      'Gesetz über die Festsetzung des Steuersatzes für die Grunderwerbsteuer NRW, § 1 Abs. 1 (GV. NRW. 2014 S. 954)',
    stand: '2026-11-27',
    gueltigAb: '2015-01-01',
    hinweis: 'Gesetzestext gelesen (research/25 §6, Sicherheit A).',
  }),
  'knk.grest.RP': grest('RP', 500),
  'knk.grest.SL': grest('SL', 650),
  'knk.grest.SN': grest('SN', 550),
  'knk.grest.ST': grest('ST', 500),
  'knk.grest.SH': grest('SH', 650),
  'knk.grest.TH': grest('TH', 500, { gueltigAb: '2024-01-01' }),
};

/**
 * Z19: frühere Grunderwerbsteuersätze der Spielländer für historische Szenarien (02 §2.14 Rechtsjahrgang). Gilt im
 * Monat des Erwerbsvorgangs; außerhalb der Spannen gilt der aktuelle Satz ab seinem `gueltigAb`, davor ist es eine Lücke.
 */
export const GREST_HISTORIE = {
  'knk.grest.NW.2012': grest('NW', 500, {
    status: 'BELEGT',
    quelle:
      'research/25 §6: Gesetz über die Festsetzung des Steuersatzes für die Grunderwerbsteuer NRW vom 25.07.2011 (GV. NRW. S. 389), Satz bis 31.12.2014 („zuvor 5,0 %“), Sicherheit A',
    stand: '2026-11-27',
    gueltigAb: '2012-01-01',
    gueltigBis: '2014-12-31',
    hinweis: 'Im Spiel ab 2012 genutzt; der Beginn des Satzes 2011 ist nicht Teil des Spiels.',
  }),
  'knk.grest.NI.2011': grest('NI', 450, {
    quelle: 'research/25 §6: Gesetz vom 17.12.2010 (4,5 % ab 01.01.2011), lt. PwC, Sicherheit B/C',
    stand: '2026-11-27',
    gueltigAb: '2011-01-01',
    gueltigBis: '2013-12-31',
    luecke: 'LR-09',
    hinweis: 'Gesetzestext nicht gefunden (LR-09).',
  }),
  'knk.grest.HB.2012': grest('HB', 450, {
    quelle: 'research/25 §6: „zuvor 5,0 % seit 2014, vorher 4,5 %“, Sicherheit B',
    stand: '2026-11-27',
    gueltigAb: '2012-01-01',
    gueltigBis: '2013-12-31',
    luecke: 'LR-09',
    hinweis: 'Beginn des Satzes nicht geprüft; im Spiel ab 2012 genutzt (LR-09).',
  }),
  'knk.grest.HB.2014': grest('HB', 500, {
    quelle: 'research/25 §6: 5,0 % seit 2014 bis zur Anhebung zum 01.07.2025, Sicherheit B',
    stand: '2026-11-27',
    gueltigAb: '2014-01-01',
    gueltigBis: '2025-06-30',
    luecke: 'LR-09',
    hinweis: 'Gesetzblatt nicht im Wortlaut geöffnet (LR-09).',
  }),
} satisfies Record<string, Parameter>;

/** Kaufnebenkosten, laufende Kosten, Reserven und Bierdeckel (research/10 K05–K14, 02 §2.5). */
export const KALKULATION_PARAMETER = {
  'knk.notarGrundbuch': {
    id: 'knk.notarGrundbuch',
    titel: 'Notar und Grundbuch (Pauschale)',
    wert: 200,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: '[[Kaufnebenkosten]], [[Prozess-Haushaltsplan-und-Vermoegensaufstellung]] („rund 2 %“)',
    stand: '2026-09-30',
    hinweis: 'Gebühren sind tatsächlich gestaffelt (GNotKG, LR-10); Grundschuldeintragung nicht enthalten.',
  },
  'knk.makler.kaeuferSatz': {
    id: 'knk.makler.kaeuferSatz',
    titel: 'Maklerprovision Käuferanteil (Voreinstellung)',
    wert: 357,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: '02 §2.5 (ETW/EFH oft 3,57 % inkl. MwSt. bei Halbteilung, § 656c BGB)',
    stand: '2026-11-27',
    hinweis:
      'Kein Satz im Vault (LR-11). Halbteilung gilt nur für Wohnung/EFH an Verbraucher, nicht für MFH.',
  },
  'knk.makler.kaeuferSatzMfh': {
    id: 'knk.makler.kaeuferSatzMfh',
    titel: 'Maklerprovision Käufer bei einem Mehrfamilienhaus (ohne Halbteilung)',
    wert: 595,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: '02 §2.5 (Zeile 901), 14 §2.2: Halbteilung nach § 656c BGB gilt nicht für MFH',
    stand: '2026-12-07',
    luecke: 'LR-84',
    hinweis:
      'Ohne Halbteilung ist der Satz frei verhandelbar; 5,95 % inkl. MwSt. ist eine Annahme, kein Beleg im Vault.',
  },
  'kalk.mietausfall.quote': {
    id: 'kalk.mietausfall.quote',
    titel: 'Mietausfallreserve (Anteil der Nettokaltmiete)',
    wert: 300,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: '[[Mietausfallreserve]] („3 % der Kaltmiete“, Stand 2020-12)',
    stand: '2020-12',
    hinweis: 'Faustregel, lage- und objektabhängig.',
  },
  'kalk.instandhaltung.iiBv.unter22': {
    id: 'kalk.instandhaltung.iiBv.unter22',
    titel: 'Instandhaltung je m² und Jahr (II. BV, jünger als 22 Jahre)',
    wert: 1150,
    einheit: 'cent',
    status: 'BELEGT',
    quelle: '[[Instandhaltungsplanung]], § 28 Abs. 2 II. BV',
    stand: '2026-09-30',
    gueltigAb: '2026-01-01',
    hinweis: 'Gilt rechtlich nur für preisgebundenen Wohnraum; im Spiel als Orientierungswert.',
  },
  'kalk.instandhaltung.iiBv.unter32': {
    id: 'kalk.instandhaltung.iiBv.unter32',
    titel: 'Instandhaltung je m² und Jahr (II. BV, 22 bis 31 Jahre)',
    wert: 1458,
    einheit: 'cent',
    status: 'BELEGT',
    quelle: '[[Instandhaltungsplanung]], § 28 Abs. 2 II. BV',
    stand: '2026-09-30',
    gueltigAb: '2026-01-01',
    hinweis: 'Gilt rechtlich nur für preisgebundenen Wohnraum; im Spiel als Orientierungswert.',
  },
  'kalk.instandhaltung.iiBv.ab32': {
    id: 'kalk.instandhaltung.iiBv.ab32',
    titel: 'Instandhaltung je m² und Jahr (II. BV, ab 32 Jahre)',
    wert: 1862,
    einheit: 'cent',
    status: 'BELEGT',
    quelle: '[[Instandhaltungsplanung]], § 28 Abs. 2 II. BV',
    stand: '2026-09-30',
    gueltigAb: '2026-01-01',
    hinweis: 'Gilt rechtlich nur für preisgebundenen Wohnraum; im Spiel als Orientierungswert.',
  },
  'kalk.instandhaltung.iiBv.aufzug': {
    id: 'kalk.instandhaltung.iiBv.aufzug',
    titel: 'Zuschlag Aufzug je m² und Jahr (II. BV)',
    wert: 163,
    einheit: 'cent',
    status: 'BELEGT',
    quelle: '[[Instandhaltungsplanung]], § 28 Abs. 2 II. BV',
    stand: '2026-09-30',
    gueltigAb: '2026-01-01',
  },
  'kalk.instandhaltung.iiBv.grenze1': {
    id: 'kalk.instandhaltung.iiBv.grenze1',
    titel: 'Altersgrenze 1 der II.-BV-Staffel',
    wert: 22,
    einheit: 'jahre',
    status: 'BELEGT',
    quelle: '§ 28 Abs. 2 II. BV',
    stand: '2026-09-30',
  },
  'kalk.instandhaltung.iiBv.grenze2': {
    id: 'kalk.instandhaltung.iiBv.grenze2',
    titel: 'Altersgrenze 2 der II.-BV-Staffel',
    wert: 32,
    einheit: 'jahre',
    status: 'BELEGT',
    quelle: '§ 28 Abs. 2 II. BV',
    stand: '2026-09-30',
  },
  'kalk.rechenjahr': {
    id: 'kalk.rechenjahr',
    titel: 'Bezugsjahr für das Gebäudealter',
    wert: 2026,
    einheit: 'jahre',
    status: 'DESIGN',
    quelle: 'Regelstand de-2026.1',
    stand: '2026-11-27',
  },
  'kalk.bierdeckel.genauerBlick': {
    id: 'kalk.bierdeckel.genauerBlick',
    titel: 'Bierdeckel: ab hier lohnt ein genauerer Blick',
    wert: 500,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: '02 §2.5 calc.bierdeckel.schwellen; [[Q-immocation-Tool-Bierdeckelrechnung]] (~5 %)',
    stand: '2026-11-27',
    hinweis: 'Schwellen hängen vom Zinsniveau ab (LR-55).',
  },
  'kalk.bierdeckel.selbsttragend': {
    id: 'kalk.bierdeckel.selbsttragend',
    titel: 'Bierdeckel: typisch für Objekte, die sich selbst tragen können',
    wert: 600,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: '02 §2.5; [[Q-immocation-Blog-9-haeufigste-Fehler-beim-Kauf]] (~6 %)',
    stand: '2026-11-27',
    hinweis: 'Schwellen hängen vom Zinsniveau ab (LR-55).',
  },
  'kalk.bierdeckel.hoch': {
    id: 'kalk.bierdeckel.hoch',
    titel: 'Bierdeckel: hohe Bruttorendite',
    wert: 800,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: '02 §2.5; [[Fallstudie-Dominik-Neunkirchen]] (8 %)',
    stand: '2026-11-27',
    hinweis: 'Hohe Bruttorendite garantiert keinen positiven Cashflow (Fall Hildesheim).',
  },
  'kalk.bierdeckel.selten': {
    id: 'kalk.bierdeckel.selten',
    titel: 'Bierdeckel: sehr selten',
    wert: 1000,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: '02 §2.5; [[Q-immocation-Blog-Wie-lange-macht-die-Bank-mit]] (10 %, „rar“)',
    stand: '2026-11-27',
  },
} as const satisfies Record<string, Parameter>;

const PROFIL_QUELLE = 'docs/plan/01-spieldesign.md §5.2';
const PROFIL_STAND = '2026-11-29';
const LEBENSHALTUNG_OFFEN = 'Lücke LR-51, Destatis EVS noch nicht ausgewertet';

/** Spielentscheidung aus dem Startprofil (01 §5.2). */
function profil(id: string, titel: string, wert: number, einheit: Parameter['einheit']): Parameter {
  return { id, titel, wert, einheit, status: 'DESIGN', quelle: PROFIL_QUELLE, stand: PROFIL_STAND };
}

/** Lebenshaltung je Monat inkl. Warmmiete: Annahme, bis LR-51 ausgewertet ist. */
function lebenshaltung(id: string, titel: string, wert: number): Parameter {
  return {
    id,
    titel,
    wert,
    einheit: 'cent',
    status: 'GESCHÄTZT',
    quelle: PROFIL_QUELLE,
    stand: PROFIL_STAND,
    luecke: 'LR-51',
    hinweis: LEBENSHALTUNG_OFFEN,
  };
}

/** Finanzdaten für die Bankprüfung (Z7): Annahme, bis LR-51 ausgewertet ist (02 §2.7 `player.start.*`). */
function finanzAnnahme(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  hinweis: string,
): Parameter {
  return {
    id,
    titel,
    wert,
    einheit,
    status: 'GESCHÄTZT',
    quelle: PROFIL_QUELLE,
    stand: '2026-12-04',
    luecke: 'LR-51',
    hinweis,
  };
}

const WOHNKOSTEN_HINWEIS =
  'Warmmiete oder Wohnkosten je Monat, Teil der Lebenshaltung des Profils; die Bank rechnet sie getrennt (research/10 §2.4).';
const RAHMEN_HINWEIS =
  'Eingeräumter Rahmen, der bei der Bank mit einer Pauschale als Belastung zählt, auch wenn er nicht genutzt wird (research/10 §2.4).';

/** Startprofile S1 bis S5 und Spielablauf (Z5, 01 §5, 02 §1.5/§2.7). S6 nutzt die Vorgaben von S1. */
export const SPIELER_PARAMETER = {
  'spieler.S1.netto': profil('spieler.S1.netto', 'Netto je Monat S1', 310_000, 'cent'),
  'spieler.S1.eigenkapital': profil('spieler.S1.eigenkapital', 'Eigenkapital S1', 4_500_000, 'cent'),
  'spieler.S1.lebenshaltung': lebenshaltung('spieler.S1.lebenshaltung', 'Lebenshaltung je Monat S1', 235_000),
  'spieler.S1.alter': profil('spieler.S1.alter', 'Alter S1', 29, 'jahre'),
  'spieler.S1.wohnkosten': finanzAnnahme(
    'spieler.S1.wohnkosten',
    'Wohnkosten je Monat S1',
    80_000,
    'cent',
    WOHNKOSTEN_HINWEIS,
  ),
  'spieler.S1.dispoRahmen': finanzAnnahme(
    'spieler.S1.dispoRahmen',
    'Dispositionsrahmen S1',
    500_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S1.kartenRahmen': finanzAnnahme(
    'spieler.S1.kartenRahmen',
    'Kreditkartenrahmen S1',
    200_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S2.netto': profil('spieler.S2.netto', 'Netto je Monat S2', 560_000, 'cent'),
  'spieler.S2.eigenkapital': profil('spieler.S2.eigenkapital', 'Eigenkapital S2', 8_000_000, 'cent'),
  'spieler.S2.lebenshaltung': lebenshaltung('spieler.S2.lebenshaltung', 'Lebenshaltung je Monat S2', 390_000),
  'spieler.S2.alter': profil('spieler.S2.alter', 'Alter S2', 34, 'jahre'),
  'spieler.S2.wohnkosten': finanzAnnahme(
    'spieler.S2.wohnkosten',
    'Wohnkosten je Monat S2',
    125_000,
    'cent',
    WOHNKOSTEN_HINWEIS,
  ),
  'spieler.S2.dispoRahmen': finanzAnnahme(
    'spieler.S2.dispoRahmen',
    'Dispositionsrahmen S2',
    1_000_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S2.kartenRahmen': finanzAnnahme(
    'spieler.S2.kartenRahmen',
    'Kreditkartenrahmen S2',
    400_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S3.netto': profil('spieler.S3.netto', 'Netto je Monat S3', 450_000, 'cent'),
  'spieler.S3.eigenkapital': profil('spieler.S3.eigenkapital', 'Eigenkapital S3', 2_000_000, 'cent'),
  'spieler.S3.lebenshaltung': lebenshaltung('spieler.S3.lebenshaltung', 'Lebenshaltung je Monat S3', 290_000),
  'spieler.S3.alter': profil('spieler.S3.alter', 'Alter S3', 31, 'jahre'),
  'spieler.S3.wohnkosten': finanzAnnahme(
    'spieler.S3.wohnkosten',
    'Wohnkosten je Monat S3',
    95_000,
    'cent',
    WOHNKOSTEN_HINWEIS,
  ),
  'spieler.S3.dispoRahmen': finanzAnnahme(
    'spieler.S3.dispoRahmen',
    'Dispositionsrahmen S3',
    600_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S3.kartenRahmen': finanzAnnahme(
    'spieler.S3.kartenRahmen',
    'Kreditkartenrahmen S3',
    300_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S4.netto': profil('spieler.S4.netto', 'Netto je Monat S4 (Durchschnitt)', 400_000, 'cent'),
  'spieler.S4.eigenkapital': profil('spieler.S4.eigenkapital', 'Eigenkapital S4', 12_000_000, 'cent'),
  'spieler.S4.lebenshaltung': lebenshaltung('spieler.S4.lebenshaltung', 'Lebenshaltung je Monat S4', 270_000),
  'spieler.S4.alter': profil('spieler.S4.alter', 'Alter S4', 41, 'jahre'),
  'spieler.S4.wohnkosten': finanzAnnahme(
    'spieler.S4.wohnkosten',
    'Wohnkosten je Monat S4',
    100_000,
    'cent',
    WOHNKOSTEN_HINWEIS,
  ),
  'spieler.S4.dispoRahmen': finanzAnnahme(
    'spieler.S4.dispoRahmen',
    'Dispositionsrahmen S4',
    800_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S4.kartenRahmen': finanzAnnahme(
    'spieler.S4.kartenRahmen',
    'Kreditkartenrahmen S4',
    300_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S4.nettoSchwankung': {
    id: 'spieler.S4.nettoSchwankung',
    titel: 'Schwankungsbreite Netto S4 (± um den Durchschnitt, gleichverteilt)',
    wert: 3000,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: PROFIL_QUELLE,
    stand: PROFIL_STAND,
    hinweis: 'Lücke LR-51, Einkommensverläufe Selbständiger noch nicht ausgewertet',
  },
  'spieler.S5.netto': profil('spieler.S5.netto', 'Netto je Monat S5', 480_000, 'cent'),
  'spieler.S5.eigenkapital': profil('spieler.S5.eigenkapital', 'Eigenkapital S5', 3_000_000, 'cent'),
  'spieler.S5.lebenshaltung': lebenshaltung('spieler.S5.lebenshaltung', 'Lebenshaltung je Monat S5', 330_000),
  'spieler.S5.erbe.anschaffungJahre': {
    id: 'spieler.S5.erbe.anschaffungJahre',
    titel: 'Geerbte Wohnung: Jahre seit dem Kauf des Erblassers',
    wert: 15,
    einheit: 'jahre',
    status: 'DESIGN',
    quelle: '01 §5.2 S5 (geerbte ETW, schuldenfrei); Zeitpunkt Annahme des Spiels',
    stand: '2026-12-22',
    luecke: 'LR-90',
    hinweis:
      'Länger als die Spekulationsfrist: Der Kauf des Erblassers zählt als Anschaffung (§ 23 Abs. 1 EStG).',
  },
  'spieler.S5.erbe.preisfaktor': {
    id: 'spieler.S5.erbe.preisfaktor',
    titel: 'Geerbte Wohnung: Preis des Erblassers im Verhältnis zum heutigen Modellwert',
    wert: 5_662,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle:
      'Destatis über Deutsche Bundesbank, Häuserpreisindex bestehende Wohnimmobilien (BBDR1.Q.DE.N.DES.DHPIB.H.I15.A), 2011-Q4 87,20 zu 2025-Q4 154,00',
    stand: '2026-05-19',
    luecke: 'LR-90',
    hinweis:
      'Bundesweiter Index auf eine einzelne Wohnung übertragen; der letzte Wert liegt ein Jahr vor dem Spielstart.',
  },
  'spieler.S5.alter': profil('spieler.S5.alter', 'Alter S5', 38, 'jahre'),
  'spieler.S5.wohnkosten': finanzAnnahme(
    'spieler.S5.wohnkosten',
    'Wohnkosten je Monat S5',
    115_000,
    'cent',
    WOHNKOSTEN_HINWEIS,
  ),
  'spieler.S5.dispoRahmen': finanzAnnahme(
    'spieler.S5.dispoRahmen',
    'Dispositionsrahmen S5',
    800_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S5.kartenRahmen': finanzAnnahme(
    'spieler.S5.kartenRahmen',
    'Kreditkartenrahmen S5',
    300_000,
    'cent',
    RAHMEN_HINWEIS,
  ),
  'spieler.S4.jahreSelbststaendig': finanzAnnahme(
    'spieler.S4.jahreSelbststaendig',
    'Jahre der Selbständigkeit S4',
    5,
    'jahre',
    'Annahme; Banken verlangen je Profil Mindestjahre (bank.profil.*.minJahreSelbststaendig).',
  ),
  'spieler.lebenshaltung.obergrenze': {
    id: 'spieler.lebenshaltung.obergrenze',
    titel: 'Obergrenze Lebenshaltung als Vielfaches des Nettos',
    wert: 100_000,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: 'Z5-Auftrag (Plausibilitätsgrenze für Eingaben)',
    stand: PROFIL_STAND,
  },
  ...SPIELSTART_PARAMETER,
  'spiel.weiter.bisEreignisLimit': {
    id: 'spiel.weiter.bisEreignisLimit',
    titel: 'Höchstzahl Monate je „Weiter bis Ereignis“',
    wert: 24,
    einheit: 'monate',
    status: 'DESIGN',
    quelle: 'Z5-Auftrag (02 §1.5 Weiter-Modi)',
    stand: PROFIL_STAND,
  },
  'spieler.reserve.monate': {
    id: 'spieler.reserve.monate',
    titel: 'Eigene Reserve nach dem Kauf in Monaten Lebenshaltung (Warnung im Kauf-Tracker, Höchstpreis)',
    wert: 3,
    einheit: 'monate',
    status: 'DESIGN',
    quelle: 'Z7 T9 (03 S-19 AK-S19-4); keine Banknorm, die Bank prüft ihren eigenen Puffer',
    stand: '2026-12-04',
  },
  'debrief.beleihung.gut': {
    id: 'debrief.beleihung.gut',
    titel: 'Raster Finanzierungsstruktur: Beleihung bis hierher gilt als solide (Restschuld zu Marktwert)',
    wert: 6_000,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: 'Z12 T9 (03 S-36 Karte 4); Orientierung am üblichen Beleihungsauslauf, keine Banknorm',
    stand: '2026-12-07',
  },
  'debrief.beleihung.mittel': {
    id: 'debrief.beleihung.mittel',
    titel: 'Raster Finanzierungsstruktur: Beleihung bis hierher gilt als vertretbar',
    wert: 8_500,
    einheit: 'bp',
    status: 'DESIGN',
    quelle: 'Z12 T9 (03 S-36 Karte 4); Orientierung am üblichen Beleihungsauslauf, keine Banknorm',
    stand: '2026-12-07',
  },
  'debrief.vorsatz.zeichen': {
    id: 'debrief.vorsatz.zeichen',
    titel: 'Höchstlänge des Vorsatzes im Debrief',
    wert: 200,
    einheit: 'zeichen',
    status: 'DESIGN',
    quelle: 'Z12 T9 (03 S-36 Karte 5: ein Vorsatz, kurz)',
    stand: '2026-12-07',
  },
  'debrief.streuung.objekte': {
    id: 'debrief.streuung.objekte',
    titel: 'Raster Risikostreuung: ab so vielen Objekten gilt die Streuung als gut',
    wert: 2,
    einheit: 'anzahl',
    status: 'DESIGN',
    quelle: 'Z12 T9 (03 S-36 Karte 4); Orientierung, keine Fachnorm',
    stand: '2026-12-07',
  },
  'debrief.streuung.regionen': {
    id: 'debrief.streuung.regionen',
    titel: 'Raster Risikostreuung: ab so vielen Regionen gilt die Streuung als gut',
    wert: 2,
    einheit: 'anzahl',
    status: 'DESIGN',
    quelle: 'Z12 T9 (03 S-36 Karte 4); Orientierung, keine Fachnorm',
    stand: '2026-12-07',
  },
} satisfies Record<string, Parameter>;

const WELT_QUELLE = 'Annahme Z6 (keine Quelle im IC-Vault, Plan 09 §4 nennt keinen Bundeswert)';
const WELT_STAND = '2026-12-04';
const WELT_LUECKE = 'LR-74';

/** Schätzwert der untersten Kaskadenstufe (02 §2.2, 02 §2.2): Bund oder Faktor je Lageklasse, GESCHÄTZT bis LR-74. */
function weltSchaetzung(
  id: string,
  titel: string,
  wert: number,
  einheit: 'cent' | 'bp',
  hinweis?: string,
): Parameter {
  return {
    id,
    titel,
    wert,
    einheit,
    status: 'GESCHÄTZT',
    quelle: WELT_QUELLE,
    stand: WELT_STAND,
    luecke: WELT_LUECKE,
    ...(hinweis ? { hinweis } : {}),
  };
}

/**
 * Schätzkaskade der Welt (Z6): Bundeswerte und Faktoren je Lageklasse für Regionen ohne eigenen Marktwert.
 * Die Faktoren sind so gewählt, dass der Kaufpreisfaktor (Preis / Jahresmiete) im Band je Lageklasse aus 02 §2.2 liegt
 * (A 25,8 · B 20,4 · C 17,4 · D 15,2) und Preise mit der Lageklasse fallen (Z6: Bremerhaven unter Bremen).
 */
export const WELT_PARAMETER = {
  'welt.bund.etwPreisJeM2': weltSchaetzung(
    'welt.bund.etwPreisJeM2',
    'ETW-Kaufpreis Bestand je m², Bund',
    260_000,
    'cent',
    'Kein belastbarer Bundeswert (docs/research/20 §B.2). Gegenprobe: 12 × Bundesmiete 9,50 € × Kaufpreisfaktor ca. 22,8 ergibt rund 2.600 €/m².',
  ),
  'welt.bund.mieteJeM2': weltSchaetzung(
    'welt.bund.mieteJeM2',
    'Angebotsmiete netto kalt je m², Bund',
    950,
    'cent',
    'Zwischen Zensus-Bestandsmiete 7,28 €/m² (Stichtag 2022) und GREIX-Angebotsmiete 14,60 €/m² (37 Städte, Q3 2026, Sicherheit A), docs/research/20 §B.3. Bundesweite Angebotsmiete aller Kreise nicht belegt.',
  ),
  'welt.lagefaktor.preis.A': weltSchaetzung(
    'welt.lagefaktor.preis.A',
    'Preisfaktor Lageklasse A',
    13_000,
    'bp',
  ),
  'welt.lagefaktor.preis.B': weltSchaetzung(
    'welt.lagefaktor.preis.B',
    'Preisfaktor Lageklasse B',
    8_500,
    'bp',
  ),
  'welt.lagefaktor.preis.C': weltSchaetzung(
    'welt.lagefaktor.preis.C',
    'Preisfaktor Lageklasse C',
    6_500,
    'bp',
  ),
  'welt.lagefaktor.preis.D': weltSchaetzung(
    'welt.lagefaktor.preis.D',
    'Preisfaktor Lageklasse D',
    5_000,
    'bp',
  ),
  'welt.lagefaktor.miete.A': weltSchaetzung(
    'welt.lagefaktor.miete.A',
    'Mietfaktor Lageklasse A',
    11_500,
    'bp',
  ),
  'welt.lagefaktor.miete.B': weltSchaetzung(
    'welt.lagefaktor.miete.B',
    'Mietfaktor Lageklasse B',
    9_500,
    'bp',
  ),
  'welt.lagefaktor.miete.C': weltSchaetzung(
    'welt.lagefaktor.miete.C',
    'Mietfaktor Lageklasse C',
    8_500,
    'bp',
  ),
  'welt.lagefaktor.miete.D': weltSchaetzung(
    'welt.lagefaktor.miete.D',
    'Mietfaktor Lageklasse D',
    7_500,
    'bp',
  ),
} satisfies Record<string, Parameter>;

/** Woran die Faktoren von der Bestands- zur Angebotsmiete geeicht sind (ZL). */
const STRUKTUR_HINWEIS =
  'Für Lageklasse A an Angebotsmieten aus dem 3. Quartal 2026 geeicht (GREIX, laut Presse): Hamburg 16,50 €, Frankfurt 17,90 €, Stuttgart 16,40 € je m². Gerechnet kommen 15,59 €, 17,99 € und 17,68 € heraus. Für B bis D ist der Abstand angenommen: In ruhigen Märkten ist er kleiner.';
const KAUFPREISFAKTOR_HINWEIS =
  'Kaufpreis geteilt durch Jahresnettokaltmiete, Mitte der üblichen Spanne je Lageklasse. Gegenprobe: Für Halle ergibt die Rechnung 2.100 € je m², das Land Sachsen-Anhalt nennt 2.060 €.';

function zlSchaetzung(id: string, titel: string, wert: number, hinweis: string): Parameter {
  return {
    id,
    titel,
    wert,
    einheit: 'bp',
    status: 'GESCHÄTZT',
    quelle: 'Annahme ZL',
    stand: '2026-12-28',
    luecke: WELT_LUECKE,
    hinweis,
  };
}

/** Von der Bestandsmiete des Kreises (Zensus 2022) zu Angebotsmiete und Kaufpreis (ZL). */
export const MIETSTRUKTUR_PARAMETER = {
  'welt.struktur.miete.A': zlSchaetzung(
    'welt.struktur.miete.A',
    'Angebotsmiete im Verhältnis zur Bestandsmiete, Lageklasse A',
    17_000,
    STRUKTUR_HINWEIS,
  ),
  'welt.struktur.miete.B': zlSchaetzung(
    'welt.struktur.miete.B',
    'Angebotsmiete im Verhältnis zur Bestandsmiete, Lageklasse B',
    14_500,
    STRUKTUR_HINWEIS,
  ),
  'welt.struktur.miete.C': zlSchaetzung(
    'welt.struktur.miete.C',
    'Angebotsmiete im Verhältnis zur Bestandsmiete, Lageklasse C',
    12_500,
    STRUKTUR_HINWEIS,
  ),
  'welt.struktur.miete.D': zlSchaetzung(
    'welt.struktur.miete.D',
    'Angebotsmiete im Verhältnis zur Bestandsmiete, Lageklasse D',
    11_500,
    STRUKTUR_HINWEIS,
  ),
  'welt.kaufpreisfaktor.A': zlSchaetzung(
    'welt.kaufpreisfaktor.A',
    'Kaufpreisfaktor im Bestand, Lageklasse A',
    258_000,
    KAUFPREISFAKTOR_HINWEIS,
  ),
  'welt.kaufpreisfaktor.B': zlSchaetzung(
    'welt.kaufpreisfaktor.B',
    'Kaufpreisfaktor im Bestand, Lageklasse B',
    204_000,
    KAUFPREISFAKTOR_HINWEIS,
  ),
  'welt.kaufpreisfaktor.C': zlSchaetzung(
    'welt.kaufpreisfaktor.C',
    'Kaufpreisfaktor im Bestand, Lageklasse C',
    174_000,
    KAUFPREISFAKTOR_HINWEIS,
  ),
  'welt.kaufpreisfaktor.D': zlSchaetzung(
    'welt.kaufpreisfaktor.D',
    'Kaufpreisfaktor im Bestand, Lageklasse D',
    152_000,
    KAUFPREISFAKTOR_HINWEIS,
  ),
} satisfies Record<string, Parameter>;

export const ALLE_PARAMETER: Record<ParameterId, Parameter> = {
  ...PARAMETER,
  ...GREST_PARAMETER,
  ...GREST_HISTORIE,
  ...KALKULATION_PARAMETER,
  ...SPIELER_PARAMETER,
  ...WELT_PARAMETER,
  ...MIETSTRUKTUR_PARAMETER,
  ...MAKRO_PARAMETER,
  ...REGION_PARAMETER,
  ...BEWERTUNG_PARAMETER,
  ...ANGEBOT_PARAMETER,
  ...AKQUISE_PARAMETER,
  ...BANK_PARAMETER,
  ...VERMIETUNG_PARAMETER,
  ...REGEL_PARAMETER,
  ...WEG_PARAMETER,
  ...BETRIEBSKOSTEN_PARAMETER,
  ...GEBAEUDE_PARAMETER,
  ...PROJEKT_PARAMETER,
  ...EREIGNIS_PARAMETER,
  ...KATALOG_PARAMETER,
  ...VERSICHERUNG_PARAMETER,
  ...STEUER_PARAMETER,
  ...STRUKTUR_PARAMETER,
  ...ZEIT_PARAMETER,
  ...VERKAUF_PARAMETER,
  ...KRISE_PARAMETER,
  ...NETZWERK_PARAMETER,
  ...MANGEL_PARAMETER,
  ...GRUNDRISS_PARAMETER,
  ...RUNDGANG_PARAMETER,
  ...TELEFON_PARAMETER,
  ...WOHNEN_PARAMETER,
  ...LEBEN_PARAMETER,
  ...DOKUMENT_PARAMETER,
  ...AUFLOESUNG_PARAMETER,
  ...INSERAT_PARAMETER,
  ...ENERGIE_PARAMETER,
  ...STRESS_PARAMETER,
  ...CHECKPOINT_PARAMETER,
  ...DIENSTLEISTER_PARAMETER,
  ...PORTFOLIO_PARAMETER,
  ...WERTUNG_PARAMETER,
};

export type ParameterId =
  | keyof typeof PARAMETER
  | keyof typeof GREST_PARAMETER
  | keyof typeof GREST_HISTORIE
  | keyof typeof KALKULATION_PARAMETER
  | keyof typeof SPIELER_PARAMETER
  | keyof typeof WELT_PARAMETER
  | keyof typeof MIETSTRUKTUR_PARAMETER
  | keyof typeof MAKRO_PARAMETER
  | RegionParameterId
  | BewertungParameterId
  | AngebotParameterId
  | AkquiseParameterId
  | BankParameterId
  | VermietungParameterId
  | RegelParameterId
  | WegParameterId
  | BetriebskostenParameterId
  | GebaeudeParameterId
  | ProjektParameterId
  | EreignisParameterId
  | KatalogParameterId
  | VersicherungParameterId
  | SteuerParameterId
  | StrukturParameterId
  | ZeitParameterId
  | VerkaufParameterId
  | KriseParameterId
  | NetzwerkParameterId
  | MangelParameterId
  | GrundrissParameterId
  | RundgangParameterId
  | TelefonParameterId
  | WohnenParameterId
  | LebenParameterId
  | DokumentParameterId
  | AufloesungParameterId
  | InseratParameterId
  | EnergieParameterId
  | StressParameterId
  | CheckpointParameterId
  | DienstleisterParameterId
  | PortfolioParameterId
  | WertungParameterId;

export function parameter(id: ParameterId): Parameter {
  return ALLE_PARAMETER[id];
}

/** Zahlenwert eines Parameters (alle Fachzahlen der Registry sind Zahlen). */
export function pw(id: ParameterId): number {
  return ALLE_PARAMETER[id].wert;
}
