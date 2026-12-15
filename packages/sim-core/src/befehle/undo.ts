/**
 * Undo im laufenden Monat (02 §1.10): Monatsanfangs-Snapshot plus die Befehle des Monats ohne den letzten, erneut
 * angewendet. Zurück nur bis zur letzten Undo-Barriere (INV-06); über „Weiter“ hinweg gibt es kein Undo. Der Zufall
 * ist eine reine Funktion von Seed, Strom und Schlüssel, ein wiederholter Befehl liefert dasselbe Ergebnis (INV-07).
 */
import { istIronman } from '../challenge/logik.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { anwenden, type Befehl, validieren } from './befehle.ts';
import { istIrreversibel } from './katalog.ts';

/** `IRONMAN`: in einer Ironman-Challenge gibt es kein Zurück (04 §4, 03 O-08). */
export type UndoFehler = { fehler: 'BARRIERE' | 'LEER' | 'UNGUELTIG' | 'IRONMAN' };

/** Befehle dieses Monats (nach dem Monatsanfangs-Snapshot) und deren Startindex im Log. */
function monatsBefehle(monatsanfang: Spielstand, s: Spielstand): { ab: number; liste: Befehl[] } | null {
  const ab = monatsanfang.befehlslog.length;
  if (monatsanfang.uhr.monat !== s.uhr.monat || monatsanfang.meta.seed !== s.meta.seed) return null;
  if (s.befehlslog.length < ab) return null;
  const liste = s.befehlslog.slice(ab);
  return liste.every((b) => b.monat === s.uhr.monat) ? { ab, liste } : null;
}

/**
 * Index im `befehlslog` des ersten Befehls, den ein Undo noch erreichen darf: direkt nach der letzten Barriere dieses
 * Monats. Ohne Barriere der Beginn der Befehle dieses Monats. Gleich `befehlslog.length`: nichts mehr rückgängig.
 */
export function undoGrenze(s: Spielstand): number {
  let grenze = s.befehlslog.length;
  // Der Monat beginnt dort, wo die letzte zusammenhängende Reihe Befehle mit `monat === uhr.monat` anfängt.
  while (grenze > 0 && (s.befehlslog[grenze - 1] as Befehl).monat === s.uhr.monat) grenze -= 1;
  let ab = grenze;
  for (let i = grenze; i < s.befehlslog.length; i++) {
    if (istIrreversibel(s, s.befehlslog[i] as Befehl)) ab = i + 1;
  }
  return ab;
}

/** Der letzte Befehl des Monats, wenn er sich zurücknehmen ließe. */
export function letzterRueckgaengigBefehl(monatsanfang: Spielstand | null, s: Spielstand): Befehl | null {
  if (!monatsanfang || istIronman(s) || !monatsBefehle(monatsanfang, s)) return null;
  const n = s.befehlslog.length;
  return n > undoGrenze(s) ? (s.befehlslog[n - 1] as Befehl) : null;
}

/**
 * Nimmt den letzten Befehl des Monats zurück. `LEER`: in diesem Monat gibt es keinen Befehl (oder der Snapshot gehört
 * zu einem anderen Monat). `BARRIERE`: der letzte Befehl liegt vor oder auf einer Undo-Barriere. `UNGUELTIG`: ein
 * Befehl des Monats ist auf dem Snapshot nicht mehr gültig (etwa ein Spielstand aus einer älteren Version); dann bleibt
 * der Stand, wie er ist, statt halb neu gerechnet zu werden.
 */
export function rueckgaengig(
  monatsanfang: Spielstand,
  s: Spielstand,
  welt: Welt | null = null,
): Spielstand | UndoFehler {
  if (istIronman(s)) return { fehler: 'IRONMAN' };
  const m = monatsBefehle(monatsanfang, s);
  if (!m || m.liste.length === 0) return { fehler: 'LEER' };
  if (s.befehlslog.length <= undoGrenze(s)) return { fehler: 'BARRIERE' };
  let x = monatsanfang;
  for (const b of m.liste.slice(0, -1)) {
    if (validieren(x, b, welt)) return { fehler: 'UNGUELTIG' };
    x = anwenden(x, b, welt);
  }
  return x;
}
