/**
 * Standardfolge der Ereignisse (02 §2.15, A11): Läuft die Frist einer Katalog-Instanz ab, entscheidet A10 für dich und
 * markiert die Instanz; hier wird der Befehl der Standardoption ausgeführt, wie wenn du ihn gewählt hättest. Der Befehl muss
 * gültig sein (sonst bleibt die Folge aus und die Chronik hält es fest). Die Datei liegt in `befehle/`, weil `ereignisse/`
 * `befehle/` nicht importieren darf.
 */
import type { Draft } from 'immer';
import { optionVon } from '../ereignisse/select.ts';
import type { EreignisInstanz } from '../ereignisse/typen.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { befehlsId, validiereFachlich, wendeBefehl } from './befehle.ts';
import { katalogBefehl } from './ereignisBefehl.ts';

export function standardfolgeA11(ctx: SchrittKontext): void {
  const { s, welt } = ctx;
  const offen = Object.keys(s.ereignisse.instanzen)
    .sort()
    .map((id) => s.ereignisse.instanzen[id] as EreignisInstanz)
    .filter((i) => i.standardAusstehend);
  if (offen.length === 0) return;
  let stand: Spielstand = s;
  const instanzen: Record<string, EreignisInstanz> = {};
  for (const i of offen) {
    const e = welt?.ereignisse?.find((x) => x.id === i.katalogId);
    const optionId = i.gewaehlt;
    const n = Object.hasOwn(stand.posteingang, i.nachrichtId)
      ? (stand.posteingang[i.nachrichtId] as Nachricht)
      : undefined;
    const { standardAusstehend: _a, ...ohne } = i;
    void _a;
    instanzen[i.id] = ohne;
    if (!e || !optionId || !n || !optionVon(e, optionId)) continue;
    const basis = { id: befehlsId(stand), monat: stand.uhr.monat };
    const befehl = katalogBefehl(welt, n, optionId, basis);
    if (!befehl) continue;
    // Gültig oder nicht: der Fristablauf selbst ist entschieden; ein unzulässiger Befehl (z. B. kein Geld) bleibt aus.
    // Standardfolgen laufen von selbst und kosten keine AP (Z13).
    if (validiereFachlich(stand, befehl, welt) === null) stand = wendeBefehl(stand, befehl, welt);
  }
  ctx.aendere((d: Draft<Spielstand>) => {
    // Der Befehl hat den Zustand schon verändert; die Instanzen übernehmen wir aus dem Stand vor dem Befehl.
    for (const k of Object.keys(stand) as (keyof Spielstand)[]) {
      if (k === 'ereignisse') continue;
      (d as Record<string, unknown>)[k] = stand[k] as unknown;
    }
    for (const [id, i] of Object.entries(instanzen)) d.ereignisse.instanzen[id] = i as Draft<EreignisInstanz>;
  });
}

export const standardfolgeEngine: Engine = {
  id: 'standardfolge',
  schritte: [{ id: 'A11', lauf: standardfolgeA11 }],
};
