/** Parameter des Wohnens in der eigenen Wohnung (Z29 T4, 02 §2.7, ADR 0009). */
import type { Parameter } from '../parameter/parameter.ts';

export const WOHNEN_PARAMETER = {
  'player.umzug.kosten': {
    id: 'player.umzug.kosten',
    titel: 'Kosten eines Umzugs',
    wert: 150_000,
    einheit: 'cent',
    status: 'GESCHÄTZT',
    quelle: 'Annahme Z29: Umzugswagen, Renovierung der alten Wohnung, Kleinkram',
    stand: '2026-12-29',
    luecke: 'LR-100',
    hinweis: 'Privat bezahlt, mindert deine Steuer nicht. Fällt beim Einzug und beim Auszug an.',
  },
  'player.umzug.frist': {
    id: 'player.umzug.frist',
    titel: 'Monate, die du nach dem Einzug deine bisherige Mietwohnung noch zahlst',
    wert: 3,
    einheit: 'monate',
    status: 'ABGELEITET',
    quelle: 'IC-Vault [[Kuendigungsfristen-Wohnraum]] (Stand 2026-12-06), § 573c Abs. 1 BGB',
    stand: '2026-12-29',
    hinweis: 'Du kündigst mit dem Einzug, die Kündigungsfrist läuft noch drei Monate.',
  },
} satisfies Record<string, Parameter>;

export type WohnenParameterId = keyof typeof WOHNEN_PARAMETER;
