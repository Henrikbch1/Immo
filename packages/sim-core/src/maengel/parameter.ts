/**
 * Parameter der Mängelfolgen (Sprint ZF, 02 §2.4 und §2.11, ADR 0009). Der IC-Vault nennt Feuchte nur dem Grunde nach („bei
 * Verdacht Gutachter“), ohne Häufigkeit, Frist oder Kosten. Alle Raten sind deshalb GESCHÄTZT (LR-91), Zeiten sind DESIGN.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-22';
const Q = '13-erlebnis-und-lernen §4 Paket 1; 02 §2.4, §2.11; Zahlenwert Annahme ZF';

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
      ...(status === 'GESCHÄTZT' ? { luecke: 'LR-91' } : {}),
    },
  ];
}

const LISTE = [
  p(
    'mangel.start.restMindest',
    'Restnutzung, die ein Bauteil ohne gemeldeten Mangel bei der Übergabe mindestens noch hat',
    36,
    'monate',
    'DESIGN',
    'Ein Haus, eine Wahrheit: Wenn Unterlagen und Gutachter nichts finden, wird kurz danach auch nichts fällig.',
  ),
  p(
    'mangel.start.ueberalt',
    'So alt kann ein Bauteil werden, das noch in Ordnung ist (Anteil der üblichen Lebensdauer)',
    12_500,
    'bp',
    'GESCHÄTZT',
    'Manche Heizung hält länger als die Tabelle sagt. Alter allein beweist keinen Mangel.',
  ),
  p(
    'mangel.gewerk.ausfallrate',
    'Ausfallrate je Monat einer Heizung oder eines Dachs im eigenen Haus, das beim Kauf schon am Ende war (mindestens)',
    500,
    'bp',
    'GESCHÄTZT',
    'Im Mittel fällt sie nach knapp zwei Jahren aus. Keine Statistik im Vault.',
  ),
  p(
    'mangel.gewerk.rate.ELEKTRIK',
    'Wahrscheinlichkeit je Monat, dass eine Elektrik am Ende ihrer Lebensdauer Ärger macht',
    300,
    'bp',
    'GESCHÄTZT',
    'Im Mittel nach knapp drei Jahren fallen Stromkreise aus. Keine Statistik im Vault.',
  ),
  p(
    'mangel.gewerk.rate.FENSTER',
    'Wahrscheinlichkeit je Monat, dass Fenster am Ende ihrer Lebensdauer Ärger machen',
    300,
    'bp',
    'GESCHÄTZT',
    'Im Mittel nach knapp drei Jahren zieht es oder ein Flügel schließt nicht mehr.',
  ),
  p(
    'mangel.gewerk.minderung.ELEKTRIK',
    'Mietminderung, solange die Elektrik Ärger macht (Anteil der Kaltmiete)',
    500,
    'bp',
    'GESCHÄTZT',
    'Minderung nach Einzelfall (§ 536 BGB nennt keinen Satz).',
  ),
  p(
    'mangel.gewerk.minderung.FENSTER',
    'Mietminderung, solange die Fenster undicht sind (Anteil der Kaltmiete)',
    500,
    'bp',
    'GESCHÄTZT',
    'Minderung nach Einzelfall (§ 536 BGB nennt keinen Satz).',
  ),
  p(
    'mangel.feuchte.rate',
    'Wahrscheinlichkeit je Monat, dass verdeckte Feuchte sichtbar wird (Sommerhalbjahr)',
    250,
    'bp',
    'GESCHÄTZT',
    'Mit dem Winterfaktor zeigt sie sich im Mittel nach gut zwei Jahren.',
  ),
  p(
    'mangel.feuchte.winterfaktor',
    'Faktor auf die Rate in der Heizperiode',
    20_000,
    'bp',
    'GESCHÄTZT',
    'Feuchte und Schimmel zeigen sich eher in der Heizperiode.',
  ),
  p('mangel.feuchte.winterVon', 'Erster Monat der Heizperiode', 10, 'anzahl', 'DESIGN', 'Oktober.'),
  p('mangel.feuchte.winterBis', 'Letzter Monat der Heizperiode', 3, 'anzahl', 'DESIGN', 'März.'),
  p(
    'mangel.feuchte.minderung',
    'Mietminderung bei sichtbarer Feuchte (Anteil der Kaltmiete)',
    2_000,
    'bp',
    'GESCHÄTZT',
    'Minderung nach Einzelfall (§ 536 BGB nennt keinen Satz).',
  ),
  p(
    'mangel.feuchte.dauer',
    'Monate von der Beauftragung bis zum Ende der Feuchtesanierung',
    2,
    'monate',
    'DESIGN',
    'Kurze Bauzeit, damit die Entscheidung bald Wirkung zeigt.',
  ),
  p(
    'mangel.rueckstand.neigung',
    'Zahlungsneigung eines Mieters, der schon beim Verkäufer im Rückstand war (höchstens)',
    6_500,
    'bp',
    'GESCHÄTZT',
    'Deutlich unter der Spanne normaler Mieter (`lease.bewerber.latent.neigung.min`).',
  ),
] as const;

export type MangelParameterId = (typeof LISTE)[number][0];

export const MANGEL_PARAMETER = Object.fromEntries(LISTE) as Record<MangelParameterId, Parameter>;
