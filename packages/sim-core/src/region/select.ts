/**
 * Lesesicht auf den Regionalmarkt (02 §2.2): Preis und Miete je m² mit Status, Phase, Leerstand, Druck.
 * Niveau = Startwert der Welt × Index ÷ 10 000; auf Cent gerundet (Anzeigegröße, kein Buchungsbetrag).
 */

import { abgeleitet, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { roundHalfAwayFromZero } from '../kern/geld.ts';
import type { ParameterStatus } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { KaskadenStufe, Lageklasse, RegionStatisch, Welt, WeltWert } from '../welt/typen.ts';
import { kaufpreisfaktor } from './logik.ts';
import type { MarktPhase, RegionZustand } from './typen.ts';

export interface RegionWertSicht {
  /** Cent je m². */
  centJeM2: number;
  status: ParameterStatus;
  stufe: KaskadenStufe;
  quelle: string;
}

export interface RegionSicht {
  id: string;
  name: string;
  lageklasse: Lageklasse;
  preis: RegionWertSicht;
  miete: RegionWertSicht;
  leerstandBp: number;
  phase: MarktPhase;
  angebotsdruckBp: number;
  /** Kaufpreisfaktor mal 100. */
  kaufpreisfaktorX100: number;
}

const INDEX_BASIS = 10_000;

function wertSicht(w: WeltWert, idx: number): RegionWertSicht {
  return {
    centJeM2: roundHalfAwayFromZero((w.wert * idx) / INDEX_BASIS),
    status: w.status,
    stufe: w.stufe,
    quelle: w.quelle,
  };
}

function sichtAus(statisch: RegionStatisch, z: RegionZustand): RegionSicht {
  return {
    id: statisch.id,
    name: statisch.name,
    lageklasse: statisch.lageklasse,
    preis: wertSicht(statisch.etwPreisCentJeM2, z.preisIdx),
    miete: wertSicht(statisch.mieteCentJeM2, z.mietIdx),
    leerstandBp: z.leerstandBp,
    phase: z.phase,
    angebotsdruckBp: z.angebotsdruckBp,
    kaufpreisfaktorX100: kaufpreisfaktor(statisch, z),
  };
}

/** Sicht auf eine Region; `null`, wenn sie nicht in der Welt oder noch ohne Zustand ist (Markt nicht gestartet). */
export function regionSicht(s: Spielstand, welt: Welt, id: string): RegionSicht | null {
  const statisch = welt.regionen.find((r) => r.id === id);
  const z = s.regionen[id];
  return statisch && z ? sichtAus(statisch, z) : null;
}

/** Alle Regionen mit Zustand, nach Id. */
export function alleRegionSichten(s: Spielstand, welt: Welt): RegionSicht[] {
  return welt.regionen.flatMap((r) => {
    const z = s.regionen[r.id];
    return z ? [sichtAus(r, z)] : [];
  });
}

/** Rechenweg des Kaufpreisfaktors F = Preis ÷ (12 × Monatsmiete) (explain, 04 §3.3). */
export function erklaereKaufpreisfaktor(statisch: RegionStatisch, z: RegionZustand): Kennzahl {
  const preis = (statisch.etwPreisCentJeM2.wert * z.preisIdx) / INDEX_BASIS;
  const miete = (statisch.mieteCentJeM2.wert * z.mietIdx) / INDEX_BASIS;
  const k = abgeleitet({
    schluessel: 'region.kaufpreisfaktor',
    einheit: 'FAKTOR',
    zeitbezug: 'EINMALIG',
    rechenart: 'quotient',
    herleitung: [
      { schluessel: 'eingabe.preisJeM2', op: '+', wert: preis, einheit: 'EUR_JE_M2' },
      { schluessel: 'konst.monate', op: '÷', wert: 12, einheit: 'ANZAHL' },
      { schluessel: 'eingabe.mieteJeM2', op: '÷', wert: miete, einheit: 'EUR_JE_M2' },
    ],
    vereinfachungen: ['region.v1.einKreisIndex'],
  });
  const geschaetzt =
    statisch.etwPreisCentJeM2.status === 'GESCHÄTZT' || statisch.mieteCentJeM2.status === 'GESCHÄTZT';
  return { ...k, enthaeltSchaetzung: k.enthaeltSchaetzung || geschaetzt };
}
