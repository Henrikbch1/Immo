/**
 * Kleine Testreihen für den Replay (Z19 T2): 2020-01 bis 2023-12, Zins steigt ab 2022 von 120 auf 400 bp, Preise
 * quartalsweise erst steigend, dann fallend. Keine echten Daten (die liegen in `@immo/data`).
 */
import { monatsSchluessel, monthIndex, plusMonate } from '../kern/kalender.ts';
import type { MakroReihen, ReplayReihe } from '../makro/replay.ts';

function monatlich(
  id: ReplayReihe['id'],
  einheit: ReplayReihe['einheit'],
  f: (i: number) => number,
): ReplayReihe {
  const punkte: [string, number][] = [];
  for (let i = 0; i < 48; i++) punkte.push([monatsSchluessel(plusMonate(monthIndex(2020, 1), i)), f(i)]);
  return { id, einheit, frequenz: 'monat', quelle: `Test ${id}`, stand: '2024-01-15', punkte };
}

export function testReihen(): MakroReihen {
  const preisQ = [
    10_000, 10_200, 10_500, 10_800, 11_200, 11_600, 12_000, 12_300, 12_400, 12_100, 11_700, 11_400,
  ];
  const preisQ2 = [11_200, 11_100, 11_050, 11_000];
  const quartale = [...preisQ, ...preisQ2];
  return {
    bauzins10: monatlich('bauzins10', 'bp', (i) => (i < 24 ? 120 : 120 + (i - 23) * 12)),
    vpi: monatlich('vpi', 'index100', (i) => 10_000 + i * 20 + (i >= 24 ? (i - 24) * 40 : 0)),
    miete: monatlich('miete', 'index100', (i) => 10_000 + i * 15),
    preis: {
      id: 'preis',
      einheit: 'index100',
      frequenz: 'quartal',
      quelle: 'Test preis',
      stand: '2024-02-01',
      punkte: quartale.map((w, i) => [`${2020 + Math.floor(i / 4)}-Q${(i % 4) + 1}`, w] as const),
    },
  };
}
