/**
 * Simulationskern: reines TypeScript ohne DOM, Date, Math.random/pow/exp/log und `**`.
 * Regeln: docs/plan/04-technik-architektur.md §3, ADR 0003/0004.
 */
export const SIM_CORE_VERSION = '0.3.0';

export * from './akquise/aufdeckung.ts';
export * from './akquise/engine.ts';
export * from './akquise/merkliste.ts';
export * from './akquise/parameter.ts';
export * from './akquise/select.ts';
export * from './akquise/typen.ts';
export * from './angebote/engine.ts';
export * from './angebote/logik.ts';
export * from './angebote/parameter.ts';
export * from './angebote/select.ts';
export * from './angebote/typen.ts';
export * from './bank/typen.ts';
export * from './befehle/befehle.ts';
export * from './befehle/neuesSpiel.ts';
export * from './bestand/typen.ts';
export * from './bewertung/parameter.ts';
export * from './bewertung/wertkern.ts';
export * from './buch/arten.ts';
export * from './buch/konto.ts';
export * from './historie/interpolation.ts';
export * from './historie/reihen.ts';
export * from './kalkulation/bankkennzahlen.ts';
export * from './kalkulation/darlehen.ts';
export * from './kalkulation/kalkulation.ts';
export * from './kalkulation/kennzahl.ts';
export * from './kern/detmath.ts';
export * from './kern/geld.ts';
export * from './kern/kalender.ts';
export * from './kern/pruefsumme.ts';
export * from './kern/zufall.ts';
export * from './makro/engine.ts';
export * from './makro/logik.ts';
export * from './makro/parameter.ts';
export * from './makro/select.ts';
export * from './makro/typen.ts';
export * from './parameter/parameter.ts';
export * from './projektion/spielerSicht.ts';
export * from './region/logik.ts';
export * from './region/parameter.ts';
export * from './region/select.ts';
export * from './region/typen.ts';
export * from './speichern/migration.ts';
export * from './speichern/referenz.ts';
export * from './speichern/spielstand.ts';
export * from './spieler/startprofile.ts';
export * from './welt/typen.ts';
export * from './zeit/engine.ts';
export * from './zeit/monat.ts';
export * from './zeit/pipeline.ts';
