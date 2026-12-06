/**
 * Rückfallwerte der Regelauflösung (02 §2.14 Schritt 4): gelten, wenn weder Landes-, Gemeinde- noch Bundesregel
 * trifft. Status GESCHÄTZT, außer der Kappung nach Bundesrecht (BELEGT); die gesetzlichen Werte kommen als Regeln aus den Daten (`@immo/data`), nicht von hier.
 */
import type { Parameter } from '../parameter/parameter.ts';

const STAND = '2026-12-06';
const QUELLE = '02 §2.14 Regelauflösung, Schritt 4 (Rückfall)';

type Zeile = readonly [string, string, number, Parameter['einheit'], string];

const ZEILEN = [
  [
    'rules.default.kappungsgrenze',
    'Kappungsgrenze, wenn keine Regel trifft (3 Jahre)',
    2_000,
    'bp',
    'Bundesregel § 558 Abs. 3 BGB: 20 %.',
  ],
  [
    'rules.default.mietpreisbremse',
    'Mietpreisbremse, wenn keine Regel trifft (1 = gilt)',
    0,
    'anteil',
    'Ohne Verordnung gilt keine Bremse.',
  ],
  [
    'rules.default.kuendigungssperrfrist',
    'Kündigungssperrfrist nach Umwandlung, wenn keine Regel trifft',
    3,
    'jahre',
    'Bundesregel § 577a BGB: 3 Jahre.',
  ],
  [
    'rules.default.umwandlung250',
    'Umwandlungsgenehmigung § 250 BauGB, wenn keine Regel trifft (1 = gilt)',
    0,
    'anteil',
    'Ohne Verordnung keine Genehmigungspflicht.',
  ],
  [
    'rules.default.zweckentfremdung',
    'Zweckentfremdungsverbot, wenn keine Regel trifft (1 = gilt)',
    0,
    'anteil',
    'Ohne Satzung kein Verbot.',
  ],
] as const satisfies readonly Zeile[];

export type RegelParameterId = (typeof ZEILEN)[number][0];

export const REGEL_PARAMETER = Object.fromEntries(
  (ZEILEN as readonly Zeile[]).map(([id, titel, wert, einheit, hinweis]) => [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      ...(id === 'rules.default.kappungsgrenze'
        ? // Bundesregel § 558 Abs. 3 BGB, belegt im IC-Vault (Fachprüfung Z9).
          {
            status: 'BELEGT' as const,
            quelle: 'IC-Vault [[Mieterhoehung]] (Stand 2026-09-30): 20 % in drei Jahren',
          }
        : { status: 'GESCHÄTZT' as const, quelle: QUELLE, luecke: 'LR-41' }),
      stand: STAND,
      hinweis,
    } satisfies Parameter,
  ]),
) as Record<RegelParameterId, Parameter>;
