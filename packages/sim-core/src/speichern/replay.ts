/**
 * Replay (02 §1.10, INV-23): Ein Stand lässt sich aus einem früheren Stand und dem Befehlslog neu rechnen.
 * Je Monat laufen zuerst die Befehle dieses Monats in Logreihenfolge, danach der Monatsschritt. Im Zielmonat laufen
 * nur noch die Befehle. Der Kern ist deterministisch, daher entsteht innerhalb derselben `rulesVersion` derselbe Hash.
 */
import { anwenden, type Befehl } from '../befehle/befehle.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { Welt } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import type { Spielstand } from './spielstand.ts';

/**
 * Rechnet `start` bis `bisMonat` mit den Befehlen aus `befehle` weiter. Befehle, die schon im Log von `start` stehen
 * (gleiche ID), werden übersprungen, so dass auch das vollständige Log eines späteren Standes übergeben werden darf.
 */
export function replay(
  start: Spielstand,
  befehle: readonly Befehl[],
  bisMonat: MonthIndex,
  welt: Welt | null = null,
): Spielstand {
  const schonDa = new Set(start.befehlslog.map((b) => b.id));
  const offen = befehle.filter((b) => !schonDa.has(b.id));
  let s = start;
  for (;;) {
    for (const b of offen) if (b.monat === s.uhr.monat) s = anwenden(s, b, welt);
    if (s.uhr.monat >= bisMonat) return s;
    s = monatsSchritt(s, welt);
  }
}
