/**
 * „Dein Auge“ (Z26 T3): Welche Mängel du vor der Entscheidung erkannt hast und welche nicht, über alle Angebote hinweg, die sich
 * aufgelöst haben, und über deine eigenen Objekte. Verdecktes bleibt verdeckt (INV-09): Es zählt nur, was schon herauskam.
 */

import type { MangelCode } from '../angebote/typen.ts';
import { objektArt } from '../bestand/select.ts';
import { papierZu } from '../dokumente/rueckblick.ts';
import { mangelSpuren } from '../maengel/logik.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { type Erkennbar, erkennbar, schicksal } from './schicksal.ts';

/** Wo man nachsieht: am Haus, in Protokoll und Grundbuch, im Mietkonto. */
export const AUGE_BEREICHE = ['HAUS', 'GEMEINSCHAFT', 'MIETE'] as const;
export type AugeBereich = (typeof AUGE_BEREICHE)[number];

const BEREICH: Readonly<Record<MangelCode, AugeBereich>> = {
  GEWERK: 'HAUS',
  FEUCHTE: 'HAUS',
  SONDERUMLAGE: 'GEMEINSCHAFT',
  BAULAST: 'GEMEINSCHAFT',
  MIETRUECKSTAND: 'MIETE',
};

export interface Auge {
  bereiche: Record<AugeBereich, Record<Erkennbar, number>>;
  /** Alle gezählten Mängel. */
  gesamt: number;
}

export function auge(s: Spielstand): Auge {
  const leer = (): Record<Erkennbar, number> => ({
    ERKANNT: 0,
    UEBERSEHEN: 0,
    NICHT_GEPRUEFT: 0,
    VERBORGEN: 0,
  });
  const bereiche: Auge['bereiche'] = { HAUS: leer(), GEMEINSCHAFT: leer(), MIETE: leer() };
  let gesamt = 0;
  const zaehle = (code: MangelCode, e: Erkennbar) => {
    bereiche[BEREICH[code]][e] += 1;
    gesamt += 1;
  };
  for (const id of Object.keys(s.wissen))
    for (const m of schicksal(s, id)?.maengel ?? []) zaehle(m.code, m.erkennbar);
  const eigene = [...Object.values(s.objekte), ...Object.values(s.verkauf.vollzogen).map((v) => v.objekt)];
  for (const o of eigene) {
    const w = Object.hasOwn(s.wissen, o.angebotId) ? s.wissen[o.angebotId] : undefined;
    if (!w) continue;
    for (const m of o.maengel ?? []) {
      if (!m.entdeckt) continue;
      const papier = papierZu(w, s.angebote[o.angebotId], s.meta.seed, m.code);
      zaehle(m.code, erkennbar(m.code, w, mangelSpuren(objektArt(o), m, w, papier)));
    }
  }
  return { bereiche, gesamt };
}
