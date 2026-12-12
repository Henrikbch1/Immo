/**
 * Parameter des Stresstests (03 S-32, ADR 0009): Pfadzahl und Voreinstellungen sind DESIGN, die Stärken folgen den Beispielen
 * aus `03` S-32 (Zins +2 Pp., Leerstand, Mietausfall, Sonderumlage, Wert −15 %, Heizungspflicht). Beträge in Cent.
 */
import type { Parameter } from '../parameter/parameter.ts';

type Zeile = readonly [string, string, number, Parameter['einheit']];

const ZEILEN = [
  ['stress.pfade', 'Zahl der Marktpfade je Stresstest', 12, 'anzahl'],
  ['stress.monate', 'Horizont des Stresstests in Monaten', 36, 'monate'],
  ['stress.voreinstellung.zinsBp', 'Zinsanstieg auf alle Anschlüsse (Pp. in bp)', 200, 'bp'],
  [
    'stress.voreinstellung.leerstandAnteilBp',
    'Anteil der Mieteinnahmen, der bei Leerstand ausfällt',
    2_000,
    'bp',
  ],
  ['stress.voreinstellung.leerstandMonate', 'Dauer des Leerstands', 6, 'monate'],
  [
    'stress.voreinstellung.mietausfallBp',
    'Anteil der Mieteinnahmen, der bei Ausfall eines Kostenträgers ausfällt',
    1_500,
    'bp',
  ],
  ['stress.voreinstellung.mietausfallMonate', 'Dauer des Mietausfalls', 12, 'monate'],
  ['stress.voreinstellung.sonderumlageJeObjektCent', 'Sonderumlage je Objekt, einmalig', 800_000, 'cent'],
  ['stress.voreinstellung.wertBp', 'Wertschock auf den Preisindex (bp)', -1_500, 'bp'],
  [
    'stress.voreinstellung.heizungJeObjektCent',
    'Heizungspflicht: Kosten je Objekt, einmalig',
    2_500_000,
    'cent',
  ],
] as const satisfies readonly Zeile[];

export type StressParameterId = (typeof ZEILEN)[number][0];

export const STRESS_PARAMETER = Object.fromEntries(
  (ZEILEN as readonly Zeile[]).map(([id, titel, wert, einheit]) => [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status: 'DESIGN',
      quelle: '03 S-32 Szenario-Labor (Voreinstellungen)',
      stand: '2026-12-12',
    } satisfies Parameter,
  ]),
) as Record<StressParameterId, Parameter>;
