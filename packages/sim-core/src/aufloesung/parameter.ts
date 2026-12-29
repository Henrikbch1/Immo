/** Parameter der Auflösung nicht gekaufter Angebote (Sprint Z26, ADR 0009). Alles Spielregeln, keine Fachwerte. */
import type { Parameter } from '../parameter/parameter.ts';

function p<I extends string>(
  id: I,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  hinweis: string,
): [I, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status: 'DESIGN',
      quelle: 'Sprintplan Z26, Entscheidungen 1 und 3',
      stand: '2026-12-29',
      hinweis,
    },
  ];
}

const LISTE = [
  p(
    'aufloesung.nachMonaten',
    'Monate, bis sich ein nicht gekauftes Angebot auflöst',
    12,
    'monate',
    'Weit genug weg, dass es ein Rückblick ist und kein Bedauern.',
  ),
  p(
    'aufloesung.faelleJeJahr',
    'Aufgelöste Angebote je Jahresbericht',
    3,
    'anzahl',
    'Die lehrreichsten zuerst, damit es lesbar bleibt.',
  ),
  p(
    'aufloesung.zuTeuerAb',
    'Aufschlag des Preises auf den Wert, ab dem ein Angebot als zu teuer gilt',
    1_000,
    'bp',
    'Verkäufer verlangen meist etwas mehr als den Wert. Bis hierhin lässt sich das wegverhandeln.',
  ),
  p(
    'aufloesung.guenstigBis',
    'Aufschlag des Preises auf den Wert, bis zu dem ein Angebot als günstig gilt',
    0,
    'bp',
    'Günstig ist, was schon ohne Verhandlung höchstens seinen Wert kostet.',
  ),
] as const;

export type AufloesungParameterId = (typeof LISTE)[number][0];
export const AUFLOESUNG_PARAMETER = Object.fromEntries(LISTE) as Record<AufloesungParameterId, Parameter>;
