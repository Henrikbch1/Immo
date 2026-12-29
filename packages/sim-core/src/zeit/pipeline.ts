/**
 * Registrierte Engines der Monats-Pipeline (02 §0.3, §1.5). Eine neue Engine = eine Zeile in `ENGINES`;
 * ihre Schritte laufen nach `SchrittId` sortiert (Teil A vor B, dann numerisch), bei gleicher Id in Listenreihenfolge.
 * Die Reihenfolge ist Teil der rulesVersion. Z6: makro (B02), region (B03), angebote (B07), akquise (B08 nach spieler). Z7: bank (A05, A07) vor akquise (A07, B06), damit die Auszahlung vor dem Kaufpreis bucht.
 * ZF: maengel (A09) nach verkauf (A08), weg (A09) und gebaeude (A04), damit der Stand der Mängel dem Monat folgt.
 */
import { akquiseEngine } from '../akquise/engine.ts';
import { angebotEngine } from '../angebote/engine.ts';
import { bankEngine } from '../bank/engine.ts';
import { standardfolgeEngine } from '../befehle/standardfolge.ts';
import { betriebskostenEngine } from '../betriebskosten/engine.ts';
import { dienstleisterEngine } from '../dienstleister/engine.ts';
import { ereignisEngine } from '../ereignisse/engine.ts';
import { gebaeudeEngine } from '../gebaeude/engine.ts';
import { krisenEngine } from '../krise/engine.ts';
import { maengelEngine } from '../maengel/engine.ts';
import { makroEngine } from '../makro/engine.ts';
import { netzwerkEngine } from '../netzwerk/engine.ts';
import { regionEngine } from '../region/engine.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { spielerEngine } from '../spieler/engine.ts';
import { steuerEngine } from '../steuer/engine.ts';
import { suchauftragEngine } from '../suchauftrag/engine.ts';
import { szenarioEngine } from '../szenario/engine.ts';
import { verkaufEngine } from '../verkauf/engine.ts';
import { vermietungEngine } from '../vermietung/engine.ts';
import { versicherungEngine } from '../versicherung/engine.ts';
import { wegEngine } from '../weg/engine.ts';
import { wertungEngine } from '../wertung/meilensteine.ts';
import type { Engine, SchrittId, SchrittKontext } from './engine.ts';
import { jahresabschlussEngine } from './jahresabschluss.ts';

export const ENGINES: readonly Engine[] = [
  spielerEngine,
  makroEngine,
  regionEngine,
  angebotEngine,
  netzwerkEngine,
  bankEngine,
  akquiseEngine,
  suchauftragEngine,
  verkaufEngine,
  vermietungEngine,
  wegEngine,
  dienstleisterEngine,
  betriebskostenEngine,
  gebaeudeEngine,
  versicherungEngine,
  maengelEngine,
  steuerEngine,
  jahresabschlussEngine,
  ereignisEngine,
  standardfolgeEngine,
  krisenEngine,
  szenarioEngine,
  wertungEngine,
];

export interface PipelineSchritt {
  id: SchrittId;
  engine: string;
  lauf: (ctx: SchrittKontext) => void;
}

function reihenfolge(id: SchrittId): [number, number] {
  return [id.startsWith('A') ? 0 : 1, Number(id.slice(1))];
}

/** Alle Schritte der Engines in Ausführungsreihenfolge (stabil sortiert). */
export function schrittliste(engines: readonly Engine[] = ENGINES): PipelineSchritt[] {
  return engines
    .flatMap((e) => e.schritte.map((st) => ({ id: st.id, engine: e.id, lauf: st.lauf })))
    .map((st, i) => ({ st, i, o: reihenfolge(st.id) }))
    .sort((a, b) => a.o[0] - b.o[0] || a.o[1] - b.o[1] || a.i - b.i)
    .map((x) => x.st);
}

/** Prüft alle Invarianten der Engines; liefert die Verletzungen als `engine/invariante: Meldung` (leer = alles gut). */
export function pruefeInvarianten(s: Spielstand, engines: readonly Engine[] = ENGINES): string[] {
  const fehler: string[] = [];
  for (const e of engines) {
    for (const inv of e.invarianten ?? []) {
      const meldung = inv.pruefe(s);
      if (meldung !== null) fehler.push(`${e.id}/${inv.id}: ${meldung}`);
    }
  }
  return fehler;
}
