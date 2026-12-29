/**
 * Messgrößen der Ziele und ihr Ausgang (Z21 T3). Getrennt von `ziele.ts`, weil der Wertungsschritt der Pipeline den
 * Ausgang festhält und `ziele.ts` für die Prognose selbst Monatsschritte rechnet (kein Importzyklus).
 * Gelesen werden nur Hauptbuch, Befehlslog und Zustand (INV-04).
 */

import type { MonthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { lebenshaltungCent } from '../wohnen/select.ts';
import { cashflowFenster, jeMonat, nettovermoegenBand } from './nettovermoegen.ts';
import type { Ziel, ZielArt } from './typen.ts';

/** Angebote mit vollständiger Prüfung (Besichtigung und Unterlagen), gekauft oder nicht. */
export function vollstaendigePruefungen(s: Pick<Spielstand, 'befehlslog'>): number {
  const sicht = new Set<string>();
  const unterlagen = new Set<string>();
  for (const b of s.befehlslog) {
    if (b.typ === 'besichtigungBuchen') sicht.add(b.angebotId);
    if (b.typ === 'unterlagenAnfordern') unterlagen.add(b.angebotId);
  }
  return [...sicht].filter((id) => unterlagen.has(id)).length;
}

/** Messgröße eines Ziels im Stand (Cent je Monat, Cent oder Anzahl). */
export function zielIst(s: Spielstand, welt: Welt | null, art: ZielArt, stressBestanden = false): number {
  switch (art) {
    case 'CASHFLOW_MONAT': {
      const f = cashflowFenster(s);
      return jeMonat(f.vorSteuernCent, f.monate);
    }
    case 'NETTOVERMOEGEN':
      return nettovermoegenBand(s, welt).nominal.mitteCent;
    case 'DAVON_LEBEN': {
      const f = cashflowFenster(s);
      return jeMonat(f.nachSteuernCent, f.monate);
    }
    case 'PRUEFUNGEN':
      return vollstaendigePruefungen(s);
    case 'STRESSTEST':
      return stressBestanden ? 1 : 0;
  }
}

/** Zielwert in der Einheit der Messgröße (DAVON_LEBEN: deine Lebenshaltung je Monat; Stresstest: 1). */
export function zielWert(s: Spielstand, z: Ziel): number {
  if (z.art === 'DAVON_LEBEN') return lebenshaltungCent(s);
  if (z.art === 'STRESSTEST') return 1;
  return z.wert;
}

/**
 * Ausgänge, die am Ende des Monats `monat` feststehen: ein offenes Ziel ist erreicht, sobald die Messgröße den Zielwert
 * erreicht, und verfehlt, wenn das am Zieldatum nicht so ist. Danach gilt der Ausgang, auch wenn die Messgröße später
 * schwankt; erst eine Änderung des Ziels öffnet es wieder. Der Stresstest bleibt außen vor (er läuft nur auf Abruf).
 */
export function neueZielAusgaenge(
  s: Spielstand,
  welt: Welt | null,
  monat: MonthIndex,
): Array<{ zielId: string; status: 'ERREICHT' | 'VERFEHLT' }> {
  const aus: Array<{ zielId: string; status: 'ERREICHT' | 'VERFEHLT' }> = [];
  for (const z of s.wertung?.ziele ?? []) {
    if (z.beendet !== undefined || z.ausgang !== undefined || z.art === 'STRESSTEST') continue;
    if (zielIst(s, welt, z.art) >= zielWert(s, z)) aus.push({ zielId: z.id, status: 'ERREICHT' });
    else if (z.bis !== undefined && monat >= z.bis) aus.push({ zielId: z.id, status: 'VERFEHLT' });
  }
  return aus;
}
