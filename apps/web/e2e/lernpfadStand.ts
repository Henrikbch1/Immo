/**
 * Spielstände für die E2E des Lernpfads (Z18): Kapitel mit abgespielter Musterlösung, in der echten Welt der App. So entfällt der lange
 * Weg durch die Oberfläche; Kauf und Vermietung selbst prüfen `kauf.spec.ts` und `vermietung.spec.ts`.
 */
import {
  challengePerId,
  challengeSpiel,
  kapitelPerId,
  kapitelSpiel,
  spieleMusterloesung,
} from '@immo/content';
import { szenarioPerId } from '@immo/data';
import { fuehreMusterAktionAus, pruefsumme, type Spielstand } from '@immo/sim-core';
import { weltDerApp } from '../src/spiel/welt.ts';

function envelope(stand: Spielstand): Record<string, unknown> {
  return {
    slot: 'auto',
    schemaVersion: stand.meta.schemaVersion,
    rulesVersion: stand.meta.rulesVersion,
    seed: stand.meta.seed,
    gespeichertMonat: stand.uhr.monat,
    gespeichertAm: '2026-12-05T10:00:00.000Z',
    snapshot: stand,
    pruefsumme: pruefsumme(stand),
  };
}

function kapitel(id: string) {
  const k = kapitelPerId(id);
  const sz = k ? szenarioPerId(k.szenario) : undefined;
  if (!k || !sz?.seedFix) throw new Error(`Kapitel ${id} fehlt`);
  return { k, seed: sz.seedFix };
}

/** Das Kapitel nach seiner Musterlösung: alle Lernziele erreicht. */
export function kapitelFertig(id: string): Record<string, unknown> {
  const { k, seed } = kapitel(id);
  const welt = weltDerApp();
  return envelope(spieleMusterloesung(kapitelSpiel(k, welt, seed), welt, k).stand);
}

/** K2 kurz vor der Beurkundung: Einigung, Darlehen zugesagt und angenommen, Notartermin steht. */
export function k2VorBeurkundung(): Record<string, unknown> {
  const { k, seed } = kapitel('K2');
  const welt = weltDerApp();
  let s = kapitelSpiel(k, welt, seed);
  for (const schritt of k.musterloesung.schritte) {
    if (schritt.aktion.aktion === 'BEURKUNDEN') break;
    s = fuehreMusterAktionAus(s, welt, schritt.aktion).stand;
  }
  return envelope(s);
}

/** Challenge nach ihrer Musterlösung (Z21): der Ausgang steht fest, der Vergleich ist offen. */
export function challengeFertig(id: string): Record<string, unknown> {
  const c = challengePerId(id);
  if (!c) throw new Error(`Challenge ${id} fehlt`);
  const welt = weltDerApp();
  return envelope(spieleMusterloesung(challengeSpiel(c, welt, { ironman: false }), welt, c).stand);
}
