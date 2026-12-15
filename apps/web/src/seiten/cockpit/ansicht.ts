/** Sicht des Ziel-Blocks im Cockpit (03 S-06, AK-S36-4): Vorsatz aus dem letzten Debrief und freie Aktionspunkte. */
import type { MonthIndex, Spielstand, Welt } from '@immo/sim-core';
import { type ZielZeile, zielZeilen } from '../ziele/ansicht.ts';

export interface ZielAnsicht {
  /** Vorsatz des jüngsten Jahres mit Vorsatz; `null`, wenn du noch keinen gesetzt hast. */
  vorsatz: { text: string; jahr: number; monat: MonthIndex | null } | null;
  /** Erstes aktives Ziel (S-37), falls eines gesetzt ist. */
  ziel?: ZielZeile;
  apFrei: number;
  apText: string;
}

export function zielAnsicht(s: Spielstand, welt: Welt | null = null): ZielAnsicht {
  const jahre = Object.keys(s.jahresabschluss)
    .map(Number)
    .filter((j) => Number.isFinite(j))
    .sort((a, b) => b - a);
  let vorsatz: ZielAnsicht['vorsatz'] = null;
  for (const j of jahre) {
    const a = s.jahresabschluss[String(j)];
    if (a?.vorsatz) {
      vorsatz = { text: a.vorsatz, jahr: j, monat: a.vorsatzMonat ?? null };
      break;
    }
  }
  const apFrei = s.zeit.apFrei;
  const [ziel] = zielZeilen(s, welt, null);
  return {
    vorsatz,
    ...(ziel ? { ziel } : {}),
    apFrei,
    apText:
      apFrei === 0
        ? '0 Aktionspunkte frei. Mehr Befehle gehen erst im nächsten Monat, oder du gibst Verwaltung ab.'
        : `${apFrei} Aktionspunkte frei in diesem Monat. Aktionspunkte sind Spielmechanik, keine Arbeitszeit.`,
  };
}
