/**
 * Parameter der Krise (02 §2.17, ADR 0009). Schwellen und Abläufe sind DESIGN; die Fristen der Bank (Mahnung, Kündigung,
 * Verwertung) und die Länge des Aufschubs sind GESCHÄTZT (LR-54). Beträge in Cent, Anteile in Basispunkten.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-12';
const Q = '02 §2.17 Scheitern und Krise; 03 O-08 (Stufen und Optionen)';

type Zeile = readonly [string, string, number, Parameter['einheit'], ParameterStatus, string?];

const ZEILEN = [
  ['crisis.schwelle.gruenMonate', 'Reichweite ab der GRÜN gilt', 6, 'monate', 'DESIGN'],
  ['crisis.schwelle.gelbMonate', 'Reichweite ab der GELB gilt (darunter ORANGE)', 3, 'monate', 'DESIGN'],
  [
    'crisis.dispo.nettoFaktor',
    'Dispo-Rahmen als Vielfaches des Monatsnettos (10 000 = 1,0)',
    20_000,
    'bp',
    'GESCHÄTZT',
    'LR-51',
  ],
  ['crisis.dispo.orangeAnteilBp', 'Anteil des genutzten Dispos, ab dem ORANGE gilt', 5_000, 'bp', 'DESIGN'],
  ['crisis.stufe.abstandMonate', 'Mindestabstand zwischen zwei Stufen nach oben', 1, 'monate', 'DESIGN'],
  [
    'crisis.bank.mahnung.mitRueckstand',
    'Monate ROT bis zur Mahnung, wenn das Darlehen im Rückstand ist',
    1,
    'monate',
    'GESCHÄTZT',
    'LR-54',
  ],
  [
    'crisis.bank.mahnung.ohneRueckstand',
    'Monate ROT bis zur Mahnung, wenn das Darlehen bedient wird',
    3,
    'monate',
    'GESCHÄTZT',
    'LR-54',
  ],
  [
    'crisis.bank.kuendigung.monate',
    'Monate von der Mahnung bis zur Kündigung des Darlehens',
    2,
    'monate',
    'GESCHÄTZT',
    'LR-54',
  ],
  [
    'crisis.bank.verwertung.monate',
    'Monate von der Kündigung bis zur Verwertung',
    3,
    'monate',
    'GESCHÄTZT',
    'LR-54',
  ],
  [
    'crisis.lauf.insolvenzMonate',
    'Monate Verwertung ohne Entspannung bis zur Privatinsolvenz',
    6,
    'monate',
    'GESCHÄTZT',
    'LR-54',
  ],
  [
    'crisis.lauf.mindestMonate',
    'Mindestzahl Spielmonate von KrisenStufe 1 bis zum Lauf-Ende',
    3,
    'monate',
    'DESIGN',
  ],
  ['crisis.stundung.monate', 'Dauer der Stundung der Darlehensrate', 3, 'monate', 'GESCHÄTZT', 'LR-54'],
  ['crisis.nebenjob.monatCent', 'Nebenjob: zusätzliches Netto je Monat', 40_000, 'cent', 'DESIGN'],
  ['crisis.nebenjob.monate', 'Nebenjob: Dauer', 6, 'monate', 'DESIGN'],
  ['crisis.familie.betragCent', 'Familiendarlehen: Betrag (einmalig)', 1_000_000, 'cent', 'DESIGN'],
  ['crisis.familie.monate', 'Familiendarlehen: Rückzahlung in gleichen Raten über', 36, 'monate', 'DESIGN'],
] as const satisfies readonly Zeile[];

export type KriseParameterId = (typeof ZEILEN)[number][0];

export const KRISE_PARAMETER = Object.fromEntries(
  (ZEILEN as readonly Zeile[]).map(([id, titel, wert, einheit, status, luecke]) => [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: Q,
      stand: STAND,
      ...(luecke ? { luecke } : status === 'GESCHÄTZT' ? { luecke: 'LR-54' } : {}),
    } satisfies Parameter,
  ]),
) as Record<KriseParameterId, Parameter>;
