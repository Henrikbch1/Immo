/**
 * Simulationskern: reines TypeScript ohne DOM, Date, Math.random/pow/exp/log und `**`.
 * Regeln: docs/plan/04-technik-architektur.md §3, ADR 0003/0004.
 */
export const SIM_CORE_VERSION = '0.3.0';

export * from './befehle.ts';
export * from './darlehen.ts';
export * from './detmath.ts';
export * from './geld.ts';
export * from './kalender.ts';
export * from './kalkulation.ts';
export * from './kennzahl.ts';
export * from './konto.ts';
export * from './monat.ts';
export * from './neuesSpiel.ts';
export * from './parameter.ts';
export * from './pruefsumme.ts';
export * from './referenz.ts';
export * from './spielstand.ts';
export * from './startprofile.ts';
export * from './zufall.ts';
