/**
 * Parameter des Rundgangs (Sprint ZR, 02 §2.4, ADR 0009). Wie oft ein Schaden Spuren zeigt und wie oft ein Zeichen harmlos ist,
 * nennt der IC-Vault nicht (Block „Baukunde“, Q21): GESCHÄTZT mit LR-94, die Spielmechanik ist DESIGN.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-27';
const Q = '13-erlebnis-und-lernen §4 Paket 2; 02 §2.4; Zahlenwert Annahme ZR';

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
      ...(status === 'GESCHÄTZT' ? { luecke: 'LR-94' } : {}),
    },
  ];
}

const LISTE = [
  p(
    'rundgang.mangel.deutlich',
    'Anteil der Mängel, die an ihrer Stelle deutlich zu sehen sind',
    5_000,
    'bp',
    'GESCHÄTZT',
    'Der Rest zeigt sich schwach oder gar nicht. Sicherheit gibt nur der Gutachter.',
  ),
  p(
    'rundgang.mangel.hinweis',
    'Anteil der Mängel, die an ihrer Stelle nur einen Hinweis geben',
    3_500,
    'bp',
    'GESCHÄTZT',
    'Zusammen mit den deutlichen Zeichen bleibt etwa jeder siebte Mangel unsichtbar.',
  ),
  p(
    'rundgang.harmlos.hinweis',
    'Anteil der Stellen ohne Mangel, an denen trotzdem etwas auffällt',
    500,
    'bp',
    'GESCHÄTZT',
    'Alte Flecken, vergilbte Schalter: Sie sehen nach Schaden aus und sind keiner.',
  ),
  p(
    'rundgang.harmlos.deutlich',
    'Anteil der Stellen ohne Mangel, die trotzdem deutlich nach Schaden aussehen',
    100,
    'bp',
    'GESCHÄTZT',
    'Auch ein deutliches Zeichen ist kein Beweis.',
  ),
  p(
    'rundgang.genauer.treffer',
    'Trefferquote beim genaueren Hinsehen',
    8_000,
    'bp',
    'DESIGN',
    'Genauer hinsehen hilft, ersetzt aber keinen Gutachter.',
  ),
  p(
    'rundgang.feuchte.zweiteStelle',
    'Anteil der Feuchteschäden, die sich an zwei Stellen zeigen können',
    5_000,
    'bp',
    'GESCHÄTZT',
    'Feuchte sitzt im Keller, im Bad oder in einer Außenecke, manchmal an zwei dieser Stellen.',
  ),
  p(
    'rundgang.varianten',
    'Textvarianten je Zeichen',
    3,
    'anzahl',
    'DESIGN',
    'Damit sich zwei Besichtigungen nicht gleich lesen.',
  ),
  p(
    'rundgang.checkliste.ab',
    'Eigene Rundgänge, ab denen du nach deiner Checkliste besichtigen kannst',
    3,
    'anzahl',
    'DESIGN',
    'Die ersten Male gehst du selbst durch.',
  ),
] as const;

export type RundgangParameterId = (typeof LISTE)[number][0];

export const RUNDGANG_PARAMETER = Object.fromEntries(LISTE) as Record<RundgangParameterId, Parameter>;
