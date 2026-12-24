/**
 * Parameter für den Wohnungsschnitt (13 §4 Paket 2, ADR 0009). Belegt sind nur Fensterfläche, Mindestgröße in der
 * Wohnraumförderung und die Anrechnung des Balkons. Alles andere sind verbreitete Faustregeln (GESCHÄTZT, LR-92), Gewichte und
 * Sonnenwerte sind DESIGN. Eine belastbare Zahl, was der Schnitt an Miete oder Preis ausmacht, wurde nicht gefunden.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-22';
const Q = 'Recherche Wohnungsschnitt 22.12.2026 (docs/research/27)';

function p<I extends string>(
  id: I,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus,
  hinweis: string,
  quelle = Q,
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
      hinweis,
      ...(status === 'GESCHÄTZT' ? { luecke: 'LR-92' } : {}),
    },
  ];
}

const LISTE = [
  p(
    'grundriss.varianten',
    'Varianten, aus denen der Generator eine Wohnung auswählt',
    28,
    'anzahl',
    'DESIGN',
    'Mehr Varianten, mehr Abwechslung.',
  ),
  p(
    'grundriss.einbaukueche.anteil',
    'Anteil der Wohnungen, deren Küche zur Wohnung gehört und beim Auszug bleibt',
    5_000,
    'bp',
    'DESIGN',
    'Nur für die Zeichnung leerer Wohnungen. Keine Wirkung auf Miete oder Preis.',
  ),
  p(
    'grundriss.form.verhaeltnis',
    'Ab diesem Verhältnis von Länge zu Breite gilt ein Zimmer als Schlauch',
    200,
    'faktor_x100',
    'GESCHÄTZT',
    'Faustregel 2 zu 1, keine Norm.',
  ),
  p(
    'grundriss.form.gut',
    'Bis zu diesem Verhältnis gilt ein Zimmer als gut geschnitten',
    160,
    'faktor_x100',
    'GESCHÄTZT',
    'Faustregel.',
  ),
  p(
    'grundriss.zimmer.mindest',
    'Kleinstes Zimmer, das als vollwertig gilt (m² × 100)',
    1_000,
    'anteil',
    'BELEGT',
    'Vorgabe der Wohnraumförderung NRW für Wohn- und Schlafräume, hier als Orientierung.',
    'WFB NRW 2023 Nr. 4.5',
  ),
  p(
    'grundriss.flur.gut',
    'Bis zu diesem Anteil an der Wohnfläche ist der Flur klein',
    1_100,
    'bp',
    'GESCHÄTZT',
    'Faustregel, üblich sind 10 bis 15 %.',
  ),
  p(
    'grundriss.flur.viel',
    'Ab diesem Anteil an der Wohnfläche frisst der Flur Fläche',
    1_500,
    'bp',
    'GESCHÄTZT',
    'Faustregel, üblich sind 10 bis 15 %.',
  ),
  p(
    'grundriss.fenster.anteil',
    'Fensterfläche im Verhältnis zur Grundfläche, mindestens',
    1_250,
    'bp',
    'BELEGT',
    'Ein Achtel der Netto-Grundfläche in Aufenthaltsräumen.',
    '§ 46 BauO NRW',
  ),
  p(
    'grundriss.balkon.tiefe',
    'Tiefe, ab der ein Tisch mit Stühlen auf den Balkon passt (cm)',
    140,
    'anzahl',
    'GESCHÄTZT',
    'Förderregeln einzelner Länder nennen 1,40 m bis 1,50 m.',
  ),
  p(
    'grundriss.balkon.anteil',
    'Anteil der Balkonfläche, der als Wohnfläche zählt',
    2_500,
    'bp',
    'BELEGT',
    'In der Regel ein Viertel, höchstens die Hälfte.',
    '§ 4 Nr. 4 WoFlV',
  ),
  p('grundriss.gewicht.FORM', 'Gewicht der Raumform', 20, 'anzahl', 'DESIGN', 'Summe der Gewichte: 100.'),
  p(
    'grundriss.gewicht.WEGE',
    'Gewicht der Wege (gefangene Zimmer)',
    20,
    'anzahl',
    'DESIGN',
    'Summe der Gewichte: 100.',
  ),
  p('grundriss.gewicht.FLUR', 'Gewicht des Fluranteils', 10, 'anzahl', 'DESIGN', 'Summe der Gewichte: 100.'),
  p(
    'grundriss.gewicht.LICHT',
    'Gewicht von Licht und Ausrichtung',
    20,
    'anzahl',
    'DESIGN',
    'Summe der Gewichte: 100.',
  ),
  p('grundriss.gewicht.BAD', 'Gewicht des Bads', 10, 'anzahl', 'DESIGN', 'Summe der Gewichte: 100.'),
  p('grundriss.gewicht.BALKON', 'Gewicht des Balkons', 10, 'anzahl', 'DESIGN', 'Summe der Gewichte: 100.'),
  p(
    'grundriss.gewicht.MOEBEL',
    'Gewicht der Stellflächen',
    10,
    'anzahl',
    'DESIGN',
    'Summe der Gewichte: 100.',
  ),
  p(
    'grundriss.sonne.0',
    'Sonne im Wohnzimmer, Fenster nach Norden',
    15,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
  p(
    'grundriss.sonne.1',
    'Sonne im Wohnzimmer, Fenster nach Nordosten',
    35,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
  p(
    'grundriss.sonne.2',
    'Sonne im Wohnzimmer, Fenster nach Osten',
    60,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
  p(
    'grundriss.sonne.3',
    'Sonne im Wohnzimmer, Fenster nach Südosten',
    85,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
  p(
    'grundriss.sonne.4',
    'Sonne im Wohnzimmer, Fenster nach Süden',
    100,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
  p(
    'grundriss.sonne.5',
    'Sonne im Wohnzimmer, Fenster nach Südwesten',
    100,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
  p(
    'grundriss.sonne.6',
    'Sonne im Wohnzimmer, Fenster nach Westen',
    80,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
  p(
    'grundriss.sonne.7',
    'Sonne im Wohnzimmer, Fenster nach Nordwesten',
    40,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
  p(
    'grundriss.schnitt.gut',
    'Ab so vielen Punkten ist der Schnitt gut',
    72,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
  p(
    'grundriss.schnitt.schwach',
    'Unter so vielen Punkten ist der Schnitt schwierig',
    50,
    'anzahl',
    'DESIGN',
    'Punkte von 0 bis 100.',
  ),
] as const;

export type GrundrissParameterId = (typeof LISTE)[number][0];

export const GRUNDRISS_PARAMETER = Object.fromEntries(LISTE) as Record<GrundrissParameterId, Parameter>;
