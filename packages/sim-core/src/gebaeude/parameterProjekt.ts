/**
 * Parameter der Maßnahmen und der Modernisierungsumlage (02 §2.11, ADR 0009): Angebote, Dauer, Abschläge, Förderung,
 * § 559 BGB (8 %, Kappung 3 und 2 EUR je m², § 559e, § 559c) und Fristen (§ 555c, § 559b, § 559d). Rechtswerte BELEGT
 * (12 §4.4, 11 §Umlagen), Bau- und Angebotswerte GESCHÄTZT (LR-43), Fördersatz GESCHÄTZT (LR-46).
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import { BAUTEIL_TYPEN, type BauteilTyp } from './typen.ts';

const STAND = '2026-12-07';
const Q_MODELL = '02 §2.11 Maßnahmen; 12 §4.3, §4.4';
const Q_ANNAHME = `${Q_MODELL}; Zahlenwert Annahme Z11`;
const Q_RECHT =
  '12 §4.4, 11 Modernisierungsumlage (BGB § 559 ff.); IC-Vault [[Mieterhoehung]] (Stand 2026-09-30)';

type Einheit = Parameter['einheit'];

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Einheit,
  status: ParameterStatus,
  quelle: string,
  luecke?: string,
  hinweis?: string,
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle,
      stand: STAND,
      ...(luecke ? { luecke } : {}),
      ...(hinweis ? { hinweis } : {}),
    },
  ];
}

/** Bauzeit in Monaten je Bauteil (Annahme). */
const DAUER: Record<BauteilTyp, number> = {
  DACH: 3,
  FASSADE: 3,
  FENSTER: 2,
  HEIZUNG: 1,
  LEITUNGEN: 2,
  ELEKTRIK: 2,
  BAD: 2,
  BODEN: 1,
};

const dauer = Object.fromEntries(
  BAUTEIL_TYPEN.map((t) =>
    p(
      `building.dauer.${t}`,
      `Bauzeit ${t} in Monaten (ohne Streuung)`,
      DAUER[t],
      'monate',
      'GESCHÄTZT',
      Q_ANNAHME,
      'LR-43',
    ),
  ),
) as Record<`building.dauer.${BauteilTyp}`, Parameter>;

const EINZEL = Object.fromEntries([
  p(
    'building.angebote.streuung',
    'Streuung des Angebotspreises um den Richtwert (plus oder minus)',
    1_500,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
  ),
  p(
    'building.angebote.preisstufe',
    'Preisunterschied je Qualitätsstufe (Stufe 1 billiger, Stufe 3 teurer)',
    1_000,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
  ),
  p(
    'building.angebote.zusatzRisiko.1',
    'Wahrscheinlichkeit verdeckter Mehrkosten im Bau, Anbieterqualität 1',
    3_500,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
  ),
  p(
    'building.angebote.zusatzRisiko.2',
    'Wahrscheinlichkeit verdeckter Mehrkosten im Bau, Anbieterqualität 2',
    1_800,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
  ),
  p(
    'building.angebote.zusatzRisiko.3',
    'Wahrscheinlichkeit verdeckter Mehrkosten im Bau, Anbieterqualität 3',
    600,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
  ),
  p(
    'building.angebote.mehrkostenMax',
    'Höchste verdeckte Mehrkosten in Basispunkten der Angebotssumme',
    2_500,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
  ),
  p(
    'building.umsatzsteuer',
    'Umsatzsteuer auf Handwerkerleistungen (Regelsatz)',
    1_900,
    'bp',
    'BELEGT',
    '§ 12 Abs. 1 UStG, https://www.gesetze-im-internet.de/ustg_1980/__12.html (Abruf 2026-12-27)',
  ),
  p(
    'building.angebote.dauerStreuung',
    'Streuung der Bauzeit der Angebote (zusätzliche Monate, 0 bis Wert)',
    1,
    'monate',
    'DESIGN',
    Q_MODELL,
  ),
  p(
    'building.modernisierung.aufschlag',
    'Mehrpreis einer Modernisierung gegenüber dem gleichartigen Ersatz',
    3_000,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
    'Bessere Ausführung statt gleichartiger Ersatz: Wärmepumpe statt Kessel, Dreifachverglasung statt Doppelverglasung.',
  ),
  p(
    'building.abschlag.einbehalt',
    'Einbehalt bis zur Abnahme in Basispunkten der Angebotssumme',
    1_000,
    'bp',
    'DESIGN',
    Q_MODELL,
    undefined,
    'Die Abschläge verteilen sich gleichmäßig über die Bauzeit; der Einbehalt und die Mehrkosten zahlst du mit der Abnahme.',
  ),
  p('building.vorlauf', 'Monate von der Beauftragung bis zum Baubeginn', 1, 'monate', 'DESIGN', Q_MODELL),
  p(
    'building.bau.minderung.INNEN',
    'Mietminderung während der Bauzeit bei Arbeiten in der Wohnung',
    5_000,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
    'Vereinfacht: die Minderung gilt für Heizung, Elektrik, Leitungen, Bad und Boden. Eine Minderung ist bei energetischer Modernisierung zeitweise ausgeschlossen (§ 536 Abs. 1a BGB); das Spiel bildet das nicht ab.',
  ),
  p(
    'building.bau.minderung.AUSSEN',
    'Mietminderung während der Bauzeit bei Arbeiten außen (Dach, Fassade, Fenster)',
    1_500,
    'bp',
    'GESCHÄTZT',
    Q_ANNAHME,
    'LR-43',
  ),
  p(
    'building.foerderung.HEIZUNG',
    'Förderquote beim Heizungstausch (Modernisierung) in Basispunkten der Kosten',
    3_000,
    'bp',
    'GESCHÄTZT',
    '12 §4.6 Förderung Heizungsumstieg (historisch bis zu 45 %, aktuelle Quote offen); Zahlenwert Annahme Z11',
    'LR-46',
    'Der Zuschuss kommt mit der Abnahme als Geldzufluss von außen.',
  ),
  p(
    'building.ankuendigung.frist',
    'Monate von der Ankündigung der Modernisierung bis zum Baubeginn (§ 555c BGB)',
    3,
    'monate',
    'GESCHÄTZT',
    'BGB § 555c als Fachwissen; im IC-Vault nicht belegt (Fachprüfung Z11)',
    'LR-46',
  ),
  p(
    'building.ankuendigung.beginnFrist',
    'Monate nach dem angekündigten Beginn, danach wird eine Pflichtverletzung vermutet (§ 559d BGB)',
    12,
    'monate',
    'BELEGT',
    '12 §3 Mieterhoehung; 12 Tabelle E-40 (§ 559d)',
  ),
  p(
    'building.umlage.satz',
    'Modernisierungsumlage je Jahr in Basispunkten der anrechenbaren Kosten (§ 559 BGB)',
    800,
    'bp',
    'BELEGT',
    Q_RECHT,
  ),
  p(
    'building.umlage.kappung',
    'Kappung der Umlage in Cent je m² und Monat innerhalb von sechs Jahren (§ 559 Abs. 3a BGB)',
    300,
    'cent',
    'BELEGT',
    Q_RECHT,
  ),
  p(
    'building.umlage.kappungNiedrig',
    'Kappung in Cent je m² und Monat bei einer Miete unter der Schwelle (2 EUR je m²)',
    200,
    'cent',
    'BELEGT',
    Q_RECHT,
  ),
  p(
    'building.umlage.mieteSchwelle',
    'Schwelle der niedrigeren Kappung: Kaltmiete in Cent je m² und Monat',
    700,
    'cent',
    'BELEGT',
    Q_RECHT,
  ),
  p('building.umlage.kappungJahre', 'Zeitraum der Kappung in Jahren', 6, 'jahre', 'BELEGT', Q_RECHT),
  p(
    'building.umlage.satz559e',
    'Umlage bei gefördertem Heizungstausch je Jahr in Basispunkten der Kosten nach Förderabzug (§ 559e BGB)',
    1_000,
    'bp',
    'BELEGT',
    Q_RECHT,
  ),
  p(
    'building.umlage.kappung559e',
    'Kappung bei § 559e in Cent je m² und Monat innerhalb von sechs Jahren',
    50,
    'cent',
    'BELEGT',
    Q_RECHT,
  ),
  p(
    'building.umlage.einfach.grenze',
    'Höchste Kosten des vereinfachten Verfahrens je Wohnung in Cent (§ 559c BGB)',
    1_000_000,
    'cent',
    'GESCHÄTZT',
    '12 §4.4 (§ 559c, Sperre fünf Jahre); Kostengrenze offen',
    'LR-46',
    'Die Kostengrenze ist nicht im Vault belegt; der Wert ist eine Annahme für das Spiel.',
  ),
  p(
    'building.umlage.einfach.abzug',
    'Pauschaler Abzug für Instandhaltung im vereinfachten Verfahren in Basispunkten der Kosten',
    3_000,
    'bp',
    'GESCHÄTZT',
    '12 §4.4 (§ 559c); Zahlenwert Annahme Z11',
    'LR-46',
  ),
  p(
    'building.umlage.sperre',
    'Sperre weiterer Umlagen nach dem vereinfachten Verfahren in Jahren (§ 559c BGB)',
    5,
    'jahre',
    'BELEGT',
    '12 §4.4 (§ 559c)',
  ),
  p(
    'building.umlage.wirksam',
    'Monate von der Erklärung bis zur Wirksamkeit der Umlage (§ 559b BGB: Beginn des übernächsten Monats)',
    2,
    'monate',
    'ABGELEITET',
    'Analog zur Indexmiete (IC-Vault Mieterhoehung, Stand 2026-09-30); § 559b dort nicht genannt',
    'LR-46',
  ),
  p(
    'building.wert.faktor.MODERNISIERUNG',
    'Wertzuwachs einer Modernisierung in Basispunkten der Kosten (höchstens)',
    8_000,
    'bp',
    'GESCHÄTZT',
    '02 §2.16 (INV-20, Faktor 0,5 bis 1,2 je Maßnahme)',
    'LR-43',
  ),
  p(
    'building.wert.faktor.INSTANDSETZUNG',
    'Wertzuwachs einer Instandsetzung in Basispunkten der Kosten (höchstens)',
    5_000,
    'bp',
    'GESCHÄTZT',
    '02 §2.16 (INV-20, Faktor 0,5 bis 1,2 je Maßnahme)',
    'LR-43',
  ),
  p(
    'building.wert.faktor.max',
    'Obergrenze des Wertzuwachses in Basispunkten der Kosten (INV-20)',
    12_000,
    'bp',
    'DESIGN',
    '02 §2.16 (INV-20)',
  ),
]) as Record<string, Parameter>;

export const PROJEKT_PARAMETER = { ...dauer, ...EINZEL } as Record<ProjektParameterId, Parameter>;

export type ProjektParameterId =
  | `building.dauer.${BauteilTyp}`
  | 'building.angebote.streuung'
  | 'building.angebote.preisstufe'
  | 'building.angebote.zusatzRisiko.1'
  | 'building.angebote.zusatzRisiko.2'
  | 'building.angebote.zusatzRisiko.3'
  | 'building.angebote.mehrkostenMax'
  | 'building.umsatzsteuer'
  | 'building.angebote.dauerStreuung'
  | 'building.modernisierung.aufschlag'
  | 'building.abschlag.einbehalt'
  | 'building.vorlauf'
  | 'building.bau.minderung.INNEN'
  | 'building.bau.minderung.AUSSEN'
  | 'building.foerderung.HEIZUNG'
  | 'building.ankuendigung.frist'
  | 'building.ankuendigung.beginnFrist'
  | 'building.umlage.satz'
  | 'building.umlage.kappung'
  | 'building.umlage.kappungNiedrig'
  | 'building.umlage.mieteSchwelle'
  | 'building.umlage.kappungJahre'
  | 'building.umlage.satz559e'
  | 'building.umlage.kappung559e'
  | 'building.umlage.einfach.grenze'
  | 'building.umlage.einfach.abzug'
  | 'building.umlage.sperre'
  | 'building.umlage.wirksam'
  | 'building.wert.faktor.MODERNISIERUNG'
  | 'building.wert.faktor.INSTANDSETZUNG'
  | 'building.wert.faktor.max';
