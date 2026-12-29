/**
 * Parameter des Telefonats (Z27 T2, 02 §2.4, ADR 0009). Wie oft ein Verkäufer am Telefon ein Problem nennt, steht nicht im IC-Vault:
 * GESCHÄTZT mit LR-99. Welcher Satz zu welchem Motiv passt, ist Spielmechanik (DESIGN).
 */
import type { VerkaeuferMotiv } from '../angebote/typen.ts';
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import { GRUND_ANTWORTEN, type GrundAntwort, PREIS_ANTWORTEN, type PreisAntwort } from './typen.ts';

const STAND = '2026-12-29';
const Q = '13-erlebnis-und-lernen §4 Paket 5; Zahlenwert Annahme Z27';

export const TELEFON_MOTIVE = [
  'EILIG',
  'NORMAL',
  'FISHING',
  'ERBE',
] as const satisfies readonly VerkaeuferMotiv[];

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
      ...(status === 'GESCHÄTZT' ? { luecke: 'LR-99' } : {}),
    },
  ];
}

/** Anteil je Motiv in Basispunkten, Reihenfolge wie `GRUND_ANTWORTEN`; je Zeile zusammen 10 000. */
const GRUND: Record<VerkaeuferMotiv, readonly number[]> = {
  EILIG: [4_000, 2_500, 1_500, 0, 500, 1_500],
  NORMAL: [1_500, 2_500, 3_000, 1_500, 500, 1_000],
  FISHING: [0, 500, 2_000, 4_000, 0, 3_500],
  ERBE: [500, 0, 2_500, 0, 5_500, 1_500],
};

/** Reihenfolge wie `PREIS_ANTWORTEN`. */
const PREIS: Record<VerkaeuferMotiv, readonly number[]> = {
  EILIG: [5_000, 2_500, 1_500, 1_000],
  NORMAL: [1_000, 4_000, 2_500, 2_500],
  FISHING: [500, 1_000, 2_500, 6_000],
  ERBE: [2_500, 4_000, 2_500, 1_000],
};

const HINWEIS_MOTIV =
  'Sätze überschneiden sich zwischen den Motiven, ein einzelner Satz verrät das Motiv nicht.';

type TelefonId =
  | 'acq.telefon.fragen'
  | 'acq.telefon.varianten'
  | 'acq.telefon.unsicher'
  | 'acq.telefon.unsicher.erbe'
  | 'acq.telefon.nennt'
  | 'acq.telefon.vorsicht'
  | 'acq.telefon.lage.abstand'
  | 'acq.telefon.lage.geschoent'
  | `acq.telefon.grund.${VerkaeuferMotiv}.${GrundAntwort}`
  | `acq.telefon.preis.${VerkaeuferMotiv}.${PreisAntwort}`;
export type TelefonParameterId = TelefonId;

const LISTE: [TelefonId, Parameter][] = [
  p('acq.telefon.fragen', 'Fragen je Telefonat', 3, 'anzahl', 'DESIGN', 'Du wählst drei von fünf Fragen.'),
  p(
    'acq.telefon.varianten',
    'Textvarianten je Antwort',
    2,
    'anzahl',
    'DESIGN',
    'Damit sich zwei Telefonate nicht gleich lesen.',
  ),
  p(
    'acq.telefon.unsicher',
    'Anteil der Verkäufer, die zu Miete oder Zustand ausweichen',
    2_500,
    'bp',
    'GESCHÄTZT',
    'Ausweichen heißt nicht, dass etwas ist. Es heißt, dass du nachsehen musst.',
  ),
  p(
    'acq.telefon.unsicher.erbe',
    'Anteil der Erben, die Miete oder Zustand nicht kennen',
    6_000,
    'bp',
    'GESCHÄTZT',
    'Wer geerbt hat, hat das Haus oft nie selbst verwaltet.',
  ),
  p(
    'acq.telefon.nennt',
    'Anteil der Verkäufer, die ein vorhandenes Problem am Telefon nennen',
    5_000,
    'bp',
    'GESCHÄTZT',
    'Der Rest sagt, ihm sei nichts bekannt. Beweis ist nur die Unterlage oder das Gutachten.',
  ),
  p(
    'acq.telefon.vorsicht',
    'Anteil der Verkäufer ohne Problem, die trotzdem eins andeuten',
    1_000,
    'bp',
    'GESCHÄTZT',
    'Manche sind vorsichtig und nennen eine alte Heizung, die noch lange läuft.',
  ),
  p(
    'acq.telefon.lage.abstand',
    'Abstand der Mikrolage vom Regionsschnitt, ab dem jemand sie als ruhig oder lebhaft beschreibt',
    300,
    'bp',
    'DESIGN',
    'Kleine Unterschiede hört man am Telefon nicht.',
  ),
  p(
    'acq.telefon.lage.geschoent',
    'Anteil der Antworten zur Lage, die eine Stufe besser klingen',
    4_000,
    'bp',
    'GESCHÄTZT',
    'Zur Lage redet niemand sein Haus schlecht. Die Besichtigung zeigt sie.',
  ),
  ...TELEFON_MOTIVE.flatMap((m) => [
    ...GRUND_ANTWORTEN.map((c, i) =>
      p(
        `acq.telefon.grund.${m}.${c}` as const,
        `Anteil der Antwort ${c} auf die Frage nach dem Grund, Motiv ${m}`,
        GRUND[m][i] as number,
        'bp',
        'DESIGN',
        HINWEIS_MOTIV,
      ),
    ),
    ...PREIS_ANTWORTEN.map((c, i) =>
      p(
        `acq.telefon.preis.${m}.${c}` as const,
        `Anteil der Antwort ${c} auf die Frage nach dem Preis, Motiv ${m}`,
        PREIS[m][i] as number,
        'bp',
        'DESIGN',
        HINWEIS_MOTIV,
      ),
    ),
  ]),
];

export const TELEFON_PARAMETER = Object.fromEntries(LISTE) as Record<TelefonId, Parameter>;
