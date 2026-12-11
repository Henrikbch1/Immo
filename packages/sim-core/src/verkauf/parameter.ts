/**
 * Parameter des Verkaufs (02 §2.16, ADR 0009). Nachfrage, Gebotsverteilung, Dauer, Kosten und Absprungrisiko sind GESCHÄTZT
 * (LR-53), Abschläge von Notverkauf und Zwangsversteigerung ebenso (LR-54); Abläufe (Vorbereitung, Fristen) sind DESIGN.
 * Beträge in Cent, Anteile in Basispunkten. `sale.lambda.basis` ist in Hundertsteln (80 = 0,8 Interessenten je Monat).
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-11';
const Q = '02 §2.16 Verkauf (Struktur); Zahlenwert Annahme Z16';
const Q_NOT =
  '02 §2.16 Notverkauf/Zwang (Spanne 10 bis 30 %); 03 O-08 nennt 5 bis 15 %, Widerspruch in LR-54';

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  extra: { luecke?: string; hinweis?: string; quelle?: string } = {},
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: extra.quelle ?? Q,
      stand: STAND,
      ...(extra.luecke ? { luecke: extra.luecke } : status === 'GESCHÄTZT' ? { luecke: 'LR-53' } : {}),
      ...(extra.hinweis ? { hinweis: extra.hinweis } : {}),
    },
  ];
}

export const VERKAUF_PARAMETER = Object.fromEntries([
  p('sale.vorbereitung.monate', 'Vorbereitung vor dem Inserat (Unterlagen, Exposé)', 1, 'monate', 'DESIGN'),
  p('sale.dauer.min', 'Vermarktungsdauer bis zum Verkauf, günstigster Fall', 2, 'monate', 'GESCHÄTZT'),
  p('sale.dauer.max', 'Vermarktungsdauer bis zum Verkauf, ungünstiger Fall', 9, 'monate', 'GESCHÄTZT'),
  p(
    'sale.lambda.basis',
    'Interessenten je Monat bei marktgerechtem Preis über den Makler (in Hundertsteln)',
    80,
    'faktor_x100',
    'GESCHÄTZT',
  ),
  p(
    'sale.lambda.kanal.PRIVAT',
    'Nachfrage im Privatverkauf im Verhältnis zum Makler',
    6_000,
    'bp',
    'GESCHÄTZT',
  ),
  p(
    'sale.lambda.elastizitaet',
    'Nachfrageverlust je Anteil Überpreis (Faktor: 10 % Überpreis senken die Nachfrage um Faktor × 10 %)',
    8,
    'anzahl',
    'GESCHÄTZT',
  ),
  p('sale.lambda.unterpreis', 'Nachfragezuwachs je Anteil Unterpreis (Faktor)', 2, 'anzahl', 'GESCHÄTZT'),
  p(
    'sale.abschlag',
    'Verhandlungsabschlag: Gebote liegen im Mittel so viel unter dem marktgerechten Wert',
    200,
    'bp',
    'GESCHÄTZT',
  ),
  p('sale.gebot.sigma', 'Streuung der Gebote um den Mittelwert (Standardabweichung)', 400, 'bp', 'GESCHÄTZT'),
  p(
    'sale.gebot.minAnteil',
    'Gebote unter diesem Anteil des Listenpreises geben Interessenten nicht ab',
    8_000,
    'bp',
    'DESIGN',
  ),
  p('sale.gebot.gueltig', 'Ein Kaufgebot bleibt so viele Monate bestehen', 2, 'monate', 'DESIGN'),
  p('sale.beurkundung.monate', 'Monate von der Annahme bis zur Beurkundung', 1, 'monate', 'DESIGN'),
  p(
    'sale.vollzug.monate',
    'Monate von der Beurkundung bis zum Vollzug (Zahlung, Übergabe)',
    1,
    'monate',
    'DESIGN',
  ),
  p(
    'sale.absprung',
    'Wahrscheinlichkeit, dass der Käufer zwischen Annahme und Beurkundung abspringt',
    400,
    'bp',
    'GESCHÄTZT',
  ),
  p(
    'sale.finanzierung.ausfall',
    'Wahrscheinlichkeit, dass die Finanzierung des Käufers vor dem Vollzug scheitert',
    500,
    'bp',
    'GESCHÄTZT',
  ),
  p(
    'sale.kosten.makler_verkaeufer.ETW',
    'Maklerkosten des Verkäufers einer Eigentumswohnung (Halbteilung der Provision), Anteil am Preis',
    357,
    'bp',
    'GESCHÄTZT',
    { hinweis: 'Bestellerprinzip und Halbteilung bei Wohnungen; Satz inklusive Umsatzsteuer, Annahme.' },
  ),
  p(
    'sale.kosten.makler_verkaeufer.MFH',
    'Maklerkosten des Verkäufers eines Mehrfamilienhauses (frei vereinbar), Anteil am Preis',
    357,
    'bp',
    'GESCHÄTZT',
    {
      hinweis:
        'Bei Mehrfamilienhäusern ist die Provision frei vereinbar; Annahme: derselbe Satz wie bei Wohnungen.',
    },
  ),
  p(
    'sale.kosten.notar_loeschung',
    'Notar und Grundbuchlöschung beim Verkauf, Anteil am Preis',
    30,
    'bp',
    'GESCHÄTZT',
  ),
  p('sale.kosten.inserat', 'Inseratskosten beim Privatverkauf (einmalig)', 15_000, 'cent', 'DESIGN'),
  p(
    'sale.notverkauf.abschlag',
    'Abschlag auf den Marktwert beim Notverkauf unter Zeitdruck',
    1_500,
    'bp',
    'GESCHÄTZT',
    {
      luecke: 'LR-54',
      quelle: Q_NOT,
      hinweis: 'Spanne laut Plan 10 bis 30 %.',
    },
  ),
  p(
    'sale.notverkauf.abschlag.min',
    'Untergrenze der Spanne des Notverkaufs-Abschlags',
    1_000,
    'bp',
    'GESCHÄTZT',
    {
      luecke: 'LR-54',
      quelle: Q_NOT,
    },
  ),
  p(
    'sale.notverkauf.abschlag.max',
    'Obergrenze der Spanne des Notverkaufs-Abschlags',
    3_000,
    'bp',
    'GESCHÄTZT',
    {
      luecke: 'LR-54',
      quelle: Q_NOT,
    },
  ),
  p('sale.notverkauf.frist', 'Dauer des Notverkaufs bis zum Vollzug', 3, 'monate', 'GESCHÄTZT', {
    luecke: 'LR-54',
    quelle: Q_NOT,
  }),
  p(
    'sale.zwang.zuschlag.min',
    'Zwangsversteigerung: Zuschlag mindestens (Anteil am Marktwert)',
    5_500,
    'bp',
    'GESCHÄTZT',
    {
      luecke: 'LR-54',
      quelle: 'ZVG, Wertgrenzen im Verfahren; Zahlenwert Annahme Z16',
    },
  ),
  p(
    'sale.zwang.zuschlag.max',
    'Zwangsversteigerung: Zuschlag höchstens (Anteil am Marktwert)',
    8_500,
    'bp',
    'GESCHÄTZT',
    {
      luecke: 'LR-54',
      quelle: 'ZVG, Wertgrenzen im Verfahren; Zahlenwert Annahme Z16',
    },
  ),
  p('sale.zwang.dauer', 'Dauer der Zwangsversteigerung bis zum Zuschlag', 9, 'monate', 'GESCHÄTZT', {
    luecke: 'LR-54',
    quelle: 'ZVG, Verfahrensdauer; Zahlenwert Annahme Z16',
  }),
  p(
    'sale.zwang.kosten',
    'Kosten des Verfahrens bei der Zwangsversteigerung, Anteil am Zuschlag',
    200,
    'bp',
    'GESCHÄTZT',
    {
      luecke: 'LR-54',
      quelle: 'ZVG, Verfahrenskosten; Zahlenwert Annahme Z16',
    },
  ),
]) as Record<VerkaufParameterId, Parameter>;

export type VerkaufParameterId =
  | 'sale.vorbereitung.monate'
  | 'sale.dauer.min'
  | 'sale.dauer.max'
  | 'sale.lambda.basis'
  | 'sale.lambda.kanal.PRIVAT'
  | 'sale.lambda.elastizitaet'
  | 'sale.lambda.unterpreis'
  | 'sale.abschlag'
  | 'sale.gebot.sigma'
  | 'sale.gebot.minAnteil'
  | 'sale.gebot.gueltig'
  | 'sale.beurkundung.monate'
  | 'sale.vollzug.monate'
  | 'sale.absprung'
  | 'sale.finanzierung.ausfall'
  | 'sale.kosten.makler_verkaeufer.ETW'
  | 'sale.kosten.makler_verkaeufer.MFH'
  | 'sale.kosten.notar_loeschung'
  | 'sale.kosten.inserat'
  | 'sale.notverkauf.abschlag'
  | 'sale.notverkauf.abschlag.min'
  | 'sale.notverkauf.abschlag.max'
  | 'sale.notverkauf.frist'
  | 'sale.zwang.zuschlag.min'
  | 'sale.zwang.zuschlag.max'
  | 'sale.zwang.dauer'
  | 'sale.zwang.kosten';
