/**
 * Parameter des Energieausweises (ADR 0009). Klassengrenzen und Gültigkeit sind BELEGT (GModG, Anlage 10 und § 79), die
 * Umrechnung der CO₂-Archetypen in Endenergie ist geschätzt (LR-95).
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-27';
const Q_KLASSEN = 'GModG Anlage 10 (zu § 86), https://www.gesetze-im-internet.de/geg/anlage_10.html';
const Q_MODELL = '12 §2.5 (Archetypen), 02 §2.11; Zahlenwert Annahme';

function p<I extends string>(
  id: I,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  quelle: string,
  hinweis?: string,
): [I, Parameter] {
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
      ...(status === 'GESCHÄTZT' ? { luecke: 'LR-95' } : {}),
      ...(hinweis ? { hinweis } : {}),
    },
  ];
}

const klasse = <K extends string>(k: K, bis: number) =>
  p(
    `energie.klasse.${k}`,
    `Energieeffizienzklasse ${k}: höchstens so viele kWh Endenergie je m² Nutzfläche und Jahr`,
    bis,
    'anzahl',
    'BELEGT',
    Q_KLASSEN,
  );

const LISTE = [
  klasse('A+', 30),
  klasse('A', 50),
  klasse('B', 75),
  klasse('C', 100),
  klasse('D', 130),
  klasse('E', 160),
  klasse('F', 200),
  klasse('G', 250),
  p(
    'energie.ausweis.gueltigMonate',
    'Gültigkeit eines Energieausweises',
    120,
    'monate',
    'BELEGT',
    'GModG § 79 Abs. 3; Haufe, Energieausweis: Pflichten und Fristen',
  ),
  p(
    'energie.nutzflaeche.faktor',
    'Gebäudenutzfläche im Verhältnis zur Wohnfläche',
    120,
    'faktor_x100',
    'BELEGT',
    'GModG § 82 Abs. 2 (pauschal das 1,2fache der Wohnfläche)',
    'Für Ein- und Zweifamilienhäuser mit beheiztem Keller gilt das 1,35fache; die gibt es im Spiel nicht.',
  ),
  p(
    'energie.emission.oel',
    'Emission je kWh Heizöl in Gramm CO₂',
    268,
    'anzahl',
    'ABGELEITET',
    '12 §2.5: 2,68 kg je Liter, gerechnet mit 10 kWh je Liter',
  ),
  p(
    'energie.emission.gas',
    'Emission je kWh Erdgas in Gramm CO₂',
    201,
    'anzahl',
    'BELEGT',
    '12 §2.5: [[CO2-Kostenaufteilung]] (P), 0,201 kg je kWh',
  ),
  p(
    'energie.waermepumpe.arbeitszahl',
    'Wärme, die eine Wärmepumpe aus einer kWh Strom macht',
    300,
    'faktor_x100',
    'GESCHÄTZT',
    Q_MODELL,
  ),
  p(
    'energie.ausweis.streuung',
    'Abweichung eines Hauses vom typischen Kennwert seines Baujahrs, nach oben und unten',
    2_000,
    'bp',
    'GESCHÄTZT',
    Q_MODELL,
  ),
  p(
    'energie.ausweis.fehltImInserat',
    'Anteil der Inserate ohne Angaben zum Energieausweis',
    1_500,
    'bp',
    'GESCHÄTZT',
    Q_MODELL,
  ),
  p(
    'energie.ausweis.bedarf.wohnungen',
    'Unter dieser Zahl von Wohnungen war bei alten Häusern der Bedarfsausweis Pflicht',
    5,
    'anzahl',
    'BELEGT',
    'GEG § 80 Abs. 3 in der Fassung bis 31.12.2026',
  ),
  p(
    'energie.ausweis.bedarf.baujahr',
    'Häuser vor diesem Jahr brauchten bei wenigen Wohnungen einen Bedarfsausweis',
    1_978,
    'jahr',
    'ABGELEITET',
    'GEG § 80 Abs. 3 in der Fassung bis 31.12.2026: Bauantrag vor dem 1. November 1977',
  ),
  p(
    'energie.regelNeu.jahr',
    'Ab Januar dieses Jahres gilt die Vorlagepflicht auch bei der Verlängerung eines Mietvertrags',
    2_027,
    'jahr',
    'BELEGT',
    'GModG § 80 Abs. 3 ab 01.01.2027; Haufe HI16021432',
  ),
] as const;

export type EnergieParameterId = (typeof LISTE)[number][0];
export const ENERGIE_PARAMETER = Object.fromEntries(LISTE) as Record<EnergieParameterId, Parameter>;
