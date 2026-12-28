/**
 * Parameter der Unterlagen (Sprint Z25, 02 §2.4, ADR 0009). Welche Unterlagen und Prüfpunkte zählen, belegt der IC-Vault; wie oft
 * etwas darin steht, nicht: GESCHÄTZT mit LR-96, die Spielmechanik ist DESIGN.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-28';
const Q = '13-erlebnis-und-lernen §4 Paket 3; 02 §2.4; Zahlenwert Annahme Z25';

function p<I extends string>(
  id: I,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  hinweis: string,
): [I, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: Q,
      stand: STAND,
      hinweis,
      ...(status === 'GESCHÄTZT' ? { luecke: 'LR-96' } : {}),
    },
  ];
}

const LISTE = [
  p(
    'dokument.varianten',
    'Fassungen je Stelle in den Unterlagen',
    3,
    'anzahl',
    'DESIGN',
    'Damit sich zwei Stapel nicht gleich lesen.',
  ),
  p(
    'dokument.wichtig.angabe',
    'Abweichung von Miete oder Fläche zum Exposé, ab der eine Stelle als wichtig gilt',
    200,
    'bp',
    'DESIGN',
    'Kleinere Abweichungen sind Rundung.',
  ),
  p(
    'dokument.wichtig.hausgeld',
    'Abweichung des Hausgelds vom Richtwert, ab der eine Stelle als wichtig gilt',
    1_000,
    'bp',
    'DESIGN',
    'Bis zur Unterlage rechnest du mit dem Richtwert je Quadratmeter.',
  ),
  p(
    'dokument.checkliste.ab',
    'Selbst gelesene Stapel, ab denen du Unterlagen nach deiner Checkliste abarbeiten kannst',
    3,
    'anzahl',
    'DESIGN',
    'Die ersten Male liest du selbst.',
  ),
  p(
    'dokument.protokoll.klein',
    'Anteil der Protokolle mit einer kleinen Maßnahme neben einer großen',
    4_000,
    'bp',
    'GESCHÄTZT',
    'Ohne große Maßnahme steht immer eine kleine im Protokoll.',
  ),
  p(
    'dokument.protokoll.kleinMin',
    'Kleinste Summe einer kleinen Maßnahme für das ganze Haus',
    200_000,
    'cent',
    'GESCHÄTZT',
    'Zum Beispiel ein Anstrich im Treppenhaus, bezahlt aus der Rücklage.',
  ),
  p(
    'dokument.protokoll.kleinMax',
    'Größte Summe einer kleinen Maßnahme für das ganze Haus',
    600_000,
    'cent',
    'GESCHÄTZT',
    'Zum Beispiel ein Anstrich im Treppenhaus, bezahlt aus der Rücklage.',
  ),
  p(
    'dokument.protokoll.streit',
    'Anteil der Protokolle, in denen ein Streit unter Eigentümern steht',
    1_500,
    'bp',
    'GESCHÄTZT',
    'Ohne Wirkung im Spiel, aber ein Prüfpunkt beim Kauf.',
  ),
  p(
    'dokument.protokoll.rueckstand',
    'Anteil der Protokolle, in denen ein anderer Eigentümer mit Hausgeld im Rückstand ist',
    1_000,
    'bp',
    'GESCHÄTZT',
    'Ohne Wirkung im Spiel, aber ein Prüfpunkt beim Kauf.',
  ),
  p(
    'dokument.protokoll.erledigtJahre',
    'Jahre, in denen eine abgeschlossene Erneuerung noch im Protokoll steht',
    5,
    'jahre',
    'DESIGN',
    'So weit reichen die Protokolle zurück, die du anforderst (drei bis fünf Jahre).',
  ),
  p(
    'dokument.lasten.leitung',
    'Anteil der Grundbücher mit einem Leitungsrecht',
    3_000,
    'bp',
    'GESCHÄTZT',
    'Üblich bei Strom, Gas und Fernwärme.',
  ),
  p(
    'dokument.lasten.weg',
    'Anteil der Grundbücher mit einem Wegerecht für das Nachbargrundstück',
    500,
    'bp',
    'GESCHÄTZT',
    'Ohne Wirkung im Spiel, aber ein Prüfpunkt beim Kauf.',
  ),
  p(
    'dokument.lasten.grundschuld',
    'Anteil der Grundbücher mit einer eingetragenen Grundschuld des Verkäufers',
    6_000,
    'bp',
    'GESCHÄTZT',
    'Viele Verkäufer haben selbst finanziert.',
  ),
  p(
    'dokument.lasten.grundschuldMin',
    'Kleinste Grundschuld des Verkäufers je Quadratmeter Wohnfläche',
    60_000,
    'cent',
    'GESCHÄTZT',
    'Der Betrag steht nur im Text und wirkt nicht.',
  ),
  p(
    'dokument.lasten.grundschuldMax',
    'Größte Grundschuld des Verkäufers je Quadratmeter Wohnfläche',
    160_000,
    'cent',
    'GESCHÄTZT',
    'Der Betrag steht nur im Text und wirkt nicht.',
  ),
  p(
    'dokument.mietvertrag.kleinreparatur',
    'Betrag je Fall in der Klausel zu kleinen Reparaturen',
    10_000,
    'cent',
    'GESCHÄTZT',
    'Beispielwert für den Text. Eine zulässige Obergrenze behauptet das Spiel nicht.',
  ),
] as const;

export type DokumentParameterId = (typeof LISTE)[number][0];

export const DOKUMENT_PARAMETER = Object.fromEntries(LISTE) as Record<DokumentParameterId, Parameter>;
