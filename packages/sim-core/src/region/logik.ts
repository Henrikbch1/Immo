/**
 * Regionalmarkt v1 (02 §2.2): ein Monatsschritt je Referenzregion aus nationalem Pfad, Lageklasse und Leerstand.
 * Reine Funktionen, nur + − × ÷ und detmath; gerundet wird nur der gespeicherte Zustand (Indizes ganzzahlig, Basis 10 000).
 *
 * Vereinfachungen v1 (Rest in P5): Preisschock je Monat unabhängig statt AR(1); Leerstand durch Rückkehr und
 * Nachfragesog statt Fertigstellungsbilanz (LR-06); Phase aus Preistrend ohne Zins- und Momentum-Historie;
 * Mietmarkt als ein Index (kein Spread Neu-/Bestandsmiete, das kommt mit 2.8).
 */

import { expDet, lnDet } from '../kern/detmath.ts';
import { type Bp, bp, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { Zufall } from '../kern/zufall.ts';
import type { MakroZustand } from '../makro/typen.ts';
import type { Lageklasse, RegionStatisch, Welt } from '../welt/typen.ts';
import type { RegionParameter } from './parameter.ts';
import type { MarktPhase, RegionZustand } from './typen.ts';

const EINS = 10_000;
/** Mindest-Monatsfaktor der Miete, damit ein extremer Parameter den Index nie auf 0 oder darunter drückt. */
const MIETE_MIN_FAKTOR = 0.5;

/** Lageklassenregel (02 §2.2, `region.lageklasse.regel`): Einwohner und DEGURBA (1 = Stadt, 2, 3 = ländlich). */
export function lageklasseAusStruktur(einwohner: number, degurba: 1 | 2 | 3, p: RegionParameter): Lageklasse {
  if (einwohner >= p.ewA) return 'A';
  if (einwohner >= p.ewB && degurba === 1) return 'B';
  if (einwohner >= p.ewC) return 'C';
  return 'D';
}

/** Standardnormalverteilte Zahl aus 12 Gleichverteilten (Irwin-Hall, Varianz 1), deterministisch aus dem Strom. */
export function normalZahl(wurf: Zufall): number {
  let s = -6;
  for (let k = 0; k < 12; k++) s += wurf.zahl(k);
  return s;
}

/**
 * Startzustand einer Region: Indizes auf dem nationalen Startindex (freies Spiel: 10 000 = Welt), Leerstand und Phase aus
 * Lageklasse. Z19: Im historischen Szenario liegt der nationale Index unter 10 000, die Region startet entsprechend tiefer.
 */
export function regionStart(
  statisch: RegionStatisch,
  p: RegionParameter,
  natPreisIdx = EINS,
  natMietIdx = EINS,
): RegionZustand {
  const phase: MarktPhase = 'ERHOLUNG';
  return {
    preisIdx: natPreisIdx,
    mietIdx: natMietIdx,
    leerstandBp: bp(p.startLeerstandBp[statisch.lageklasse]),
    phase,
    angebotsdruckBp: bp(p.druckBp[phase]),
    natPreisIdxVor: natPreisIdx,
  };
}

/** Startzustand aller Regionen der Welt, nach Id. */
export function regionenStart(
  welt: Welt,
  p: RegionParameter,
  natPreisIdx = EINS,
  natMietIdx = EINS,
): Record<string, RegionZustand> {
  return Object.fromEntries(welt.regionen.map((r) => [r.id, regionStart(r, p, natPreisIdx, natMietIdx)]));
}

/** Phasenautomat v1 aus dem Preistrend (Basispunkte je Jahr, ohne Schock). Mit Hysterese gegen Springen. */
export function naechstePhase(phase: MarktPhase, trendJahrBp: number, p: RegionParameter): MarktPhase {
  const korr = p.schwelleKorrekturBp;
  switch (phase) {
    case 'ERHOLUNG':
      return trendJahrBp < korr ? 'KORREKTUR' : trendJahrBp >= p.schwelleBoomBp ? 'BOOM' : phase;
    case 'BOOM':
      if (trendJahrBp < korr) return 'KORREKTUR';
      if (trendJahrBp >= p.schwelleUeberhitzungBp) return 'UEBERHITZUNG';
      return trendJahrBp < p.schwelleErholungBp ? 'ERHOLUNG' : phase;
    case 'UEBERHITZUNG':
      if (trendJahrBp < korr) return 'KORREKTUR';
      return trendJahrBp < p.schwelleUeberhitzungBp - p.hystereseBp ? 'BOOM' : phase;
    case 'KORREKTUR':
      return trendJahrBp >= korr + p.hystereseBp ? 'TAL' : phase;
    case 'TAL':
      if (trendJahrBp < korr) return 'KORREKTUR';
      return trendJahrBp >= p.schwelleErholungBp ? 'ERHOLUNG' : phase;
  }
}

/** Kaufpreisfaktor F = Preis / (12 × Monatsmiete) je m², mal 100 und gerundet (Integer). */
export function kaufpreisfaktor(statisch: RegionStatisch, z: RegionZustand): number {
  const preis = statisch.etwPreisCentJeM2.wert * z.preisIdx;
  const miete = statisch.mieteCentJeM2.wert * z.mietIdx;
  // Beide Indizes haben dieselbe Basis, sie kürzt sich im Quotienten.
  return roundHalfAwayFromZero((preis * 100) / (12 * miete));
}

/**
 * Ein Monat: ΔlnP = β·ΔlnP_nat + a_k + θ·(v* − v) + η; Miete wächst mit a_m·(v* − v) + VPI/12;
 * Leerstand kehrt zu v* zurück und sinkt bei steigendem nationalem Preis. Der Preis bleibt im Faktorband.
 * `z.natPreisIdxVor` ist der nationale Index des Vormonats; `makro.preisIdxNat` der neue.
 */
export function regionSchritt(
  z: RegionZustand,
  statisch: RegionStatisch,
  makro: MakroZustand,
  p: RegionParameter,
  wurf: Zufall,
  monat?: number,
): RegionZustand {
  const k = statisch.lageklasse;
  const luecke = (p.vstarBp[k] - z.leerstandBp) / EINS;
  const natLn = lnDet(makro.preisIdxNat / z.natPreisIdxVor);
  const signal = p.beta[k] * natLn + p.trendMonatBp[k] / EINS + (p.thetaBp / EINS) * luecke;
  const eta = (p.sigmaEtaBp[k] / EINS) * normalZahl(wurf);

  // Indizes als Verhältnis (Basis 10 000 → 1); gerundet wird erst beim Speichern. Die Miete wird zuerst gerundet,
  // damit das Faktorband gegen den gespeicherten Mietindex gilt; Bandgrenzen werden einwärts gerundet (ceil/floor).
  const mietIdx = roundHalfAwayFromZero(
    (z.mietIdx / EINS) *
      Math.max(MIETE_MIN_FAKTOR, 1 + (p.aMBp / EINS) * luecke + makro.vpiJahresrateBp / 12 / EINS) *
      EINS,
  );
  // Preis im Band F ∈ [min, max]: Preisverhältnis ≤ F_max/100 × 12 × m·Verh / P0 (und analog nach unten).
  const jeFaktor =
    (12 * statisch.mieteCentJeM2.wert * (mietIdx / EINS)) / (100 * statisch.etwPreisCentJeM2.wert);
  const untergrenze = Math.ceil(p.faktorMinX100 * jeFaktor * EINS);
  const obergrenze = Math.floor(p.faktorMaxX100 * jeFaktor * EINS);
  const preisIdx = Math.min(
    Math.max(roundHalfAwayFromZero((z.preisIdx / EINS) * expDet(signal + eta) * EINS), untergrenze),
    obergrenze,
  );

  const leerstandBp = Math.min(
    p.leerstandMaxBp,
    Math.max(
      0,
      roundHalfAwayFromZero(
        z.leerstandBp + (p.cRevBp / EINS) * (p.vstarBp[k] - z.leerstandBp) - p.cNachfrageBp * natLn,
      ),
    ),
  );
  const phase = naechstePhase(z.phase, 12 * signal * EINS, p);
  const ziel = p.druckBp[phase];
  const angebotsdruckBp =
    z.angebotsdruckBp + roundHalfAwayFromZero(((ziel - z.angebotsdruckBp) * p.druckTempoBp) / EINS);

  const phaseSeit = phase !== z.phase && monat !== undefined ? monat : z.phaseSeit;
  return {
    preisIdx,
    mietIdx,
    leerstandBp: bp(leerstandBp),
    phase,
    angebotsdruckBp: bp(angebotsdruckBp) as Bp,
    natPreisIdxVor: makro.preisIdxNat,
    ...(phaseSeit !== undefined ? { phaseSeit } : {}),
  };
}
