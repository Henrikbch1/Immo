/** Auswahl der Regeln für Region und Stichtag (Z9). Eine Quelle für Assistent, Inserat und Regionsprofil. */
import type { MonthIndex } from '../kern/kalender.ts';
import { regionStatisch, type Welt } from '../welt/typen.ts';
import { regelAufloesen } from './aufloesen.ts';
import type { RegelThema, RegelTreffer } from './typen.ts';

/** Regel eines Themas für die Referenzregion zum Monat (ARS der Region, siehe `RegionStatisch.ars`). */
export function regelFuerRegion(
  welt: Welt,
  regionId: string,
  thema: RegelThema,
  stichtag: MonthIndex,
): RegelTreffer {
  const region = regionStatisch(welt, regionId);
  return regelAufloesen(welt.regeln ?? [], welt.bundesregeln ?? [], thema, region.ars, stichtag);
}
