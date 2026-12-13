/**
 * Parameter der Checkpoints im Lernmodus (04 §4, 03 S-03): Obergrenze der gespeicherten Stände. Jeder Checkpoint ist ein
 * voller Spielstand und zählt gegen das Speicherbudget von 04 §8; die ältesten fallen zuerst weg.
 */
import type { Parameter } from '../parameter/parameter.ts';

export const CHECKPOINT_PARAMETER = {
  'lernmodus.checkpoint.max': {
    id: 'lernmodus.checkpoint.max',
    titel: 'Höchstzahl der Checkpoints je Spielstand im Lernmodus',
    wert: 12,
    einheit: 'anzahl',
    status: 'DESIGN',
    quelle: '04 §4 und §8 (Speicherbudget), 03 S-03 Checkpoints',
    stand: '2026-12-13',
  } satisfies Parameter,
} as const;

export type CheckpointParameterId = keyof typeof CHECKPOINT_PARAMETER;
