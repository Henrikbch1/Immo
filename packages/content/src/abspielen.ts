/**
 * Musterlösung abspielen und Kapitel starten (Z18 T3, T7): der Kern führt die Schritte der Musterlösung aus (dieselben
 * Befehle wie ein Spieler) und liefert die Zahlen für die Erklärschritte. Ein Fehlschlag nennt Kapitel und Schritt.
 */
import { szenarioPerId } from '@immo/data';
import {
  einheitenLeeren,
  fuehreMusterAktionAus,
  type MusterFehler,
  type MusterZahlen,
  type Spielstand,
  spielAusSzenario,
  type Welt,
} from '@immo/sim-core';
import { kapitelPerId } from './kapitel.ts';
import type { Kapitel } from './schema/kapitel.ts';
import type { Musterloesung, Schritt } from './schema/musterloesung.ts';

export interface SchrittLauf {
  schritt: Schritt;
  zahlen: MusterZahlen;
  /** Stand nach dem Schritt. */
  stand: Spielstand;
}

export class MusterloesungFehler extends Error {
  readonly kapitel: string;
  readonly schritt: string;
  constructor(kapitel: string, schritt: string, ursache: MusterFehler | Error) {
    super(`Musterlösung ${kapitel}, Schritt ${schritt}: ${ursache.message}`);
    this.name = 'MusterloesungFehler';
    this.kapitel = kapitel;
    this.schritt = schritt;
  }
}

/** Spielt alle Schritte der Musterlösung ab Spielstand `start`. */
export function spieleMusterloesung(
  start: Spielstand,
  welt: Welt | null,
  k: { id: string; musterloesung: Musterloesung },
): { stand: Spielstand; schritte: SchrittLauf[] } {
  let x = start;
  const schritte: SchrittLauf[] = [];
  for (const schritt of k.musterloesung.schritte) {
    try {
      const r = fuehreMusterAktionAus(x, welt, schritt.aktion);
      x = r.stand;
      schritte.push({ schritt, zahlen: r.zahlen, stand: x });
    } catch (e) {
      throw new MusterloesungFehler(k.id, schritt.id, e as Error);
    }
  }
  return { stand: x, schritte };
}

/**
 * Neues Spiel für ein Kapitel: Start aus dem Szenario; hat das Kapitel einen Vorlauf, läuft vorher die Musterlösung dieses
 * Kapitels (gleicher Seed), und die Wohnung ist auf Wunsch leer übergeben.
 */
export function kapitelSpiel(k: Kapitel, welt: Welt | undefined, seed: string): Spielstand {
  const sz = szenarioPerId(k.szenario);
  if (!sz) throw new RangeError(`Szenario ${k.szenario} fehlt`);
  let s = spielAusSzenario(sz, welt, seed);
  if (k.vorlauf) {
    const vor = kapitelPerId(k.vorlauf.kapitel);
    if (!vor) throw new RangeError(`Vorlauf ${k.vorlauf.kapitel} fehlt`);
    s = spieleMusterloesung(s, welt ?? null, vor).stand;
    if (k.vorlauf.wohnungLeer) s = einheitenLeeren(s);
  }
  return s;
}
