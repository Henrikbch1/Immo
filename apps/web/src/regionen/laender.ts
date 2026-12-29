/** Namen der Länder und Regionen nach Land gruppiert (ZL): 60 Regionen in einer langen Liste findet niemand. */
import { BUNDESLAND, type Bundesland, type WeltLand } from '@immo/sim-core';

export const LAENDER: Record<Bundesland, string> = {
  BW: 'Baden-Württemberg',
  BY: 'Bayern',
  BE: 'Berlin',
  BB: 'Brandenburg',
  HB: 'Bremen',
  HH: 'Hamburg',
  HE: 'Hessen',
  MV: 'Mecklenburg-Vorpommern',
  NI: 'Niedersachsen',
  NW: 'Nordrhein-Westfalen',
  RP: 'Rheinland-Pfalz',
  SL: 'Saarland',
  SN: 'Sachsen',
  ST: 'Sachsen-Anhalt',
  SH: 'Schleswig-Holstein',
  TH: 'Thüringen',
};

export const landName = (land: WeltLand): string => LAENDER[BUNDESLAND[land]];

export interface LandGruppe<T> {
  land: WeltLand;
  name: string;
  regionen: T[];
}

const ALPHABETISCH = new Intl.Collator('de');

/** Regionen je Land, Länder und Regionen alphabetisch. */
export function nachLaendern<T extends { land: WeltLand; name: string }>(
  regionen: readonly T[],
): LandGruppe<T>[] {
  const gruppen = new Map<WeltLand, T[]>();
  for (const r of regionen) gruppen.set(r.land, [...(gruppen.get(r.land) ?? []), r]);
  return [...gruppen]
    .map(([land, liste]) => ({
      land,
      name: landName(land),
      regionen: liste.sort((a, b) => ALPHABETISCH.compare(a.name, b.name)),
    }))
    .sort((a, b) => ALPHABETISCH.compare(a.name, b.name));
}
