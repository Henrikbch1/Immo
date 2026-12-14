/**
 * Szenario-Engine (Z19 T4, T6): Schritt A10 meldet im historischen Szenario die Marktlage zu jedem Quartalsbeginn und
 * die Phasen der Politik-Ereignisse im jeweiligen Monat. Nur Werte bis zum laufenden Monat (INV-37): der Preisindex nennt
 * das letzte veröffentlichte Quartal, dessen Stützstelle erreicht ist.
 */

import { roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, monatVon } from '../kern/kalender.ts';
import { type ReplayReihe, replayWert, stuetzMonat } from '../makro/replay.ts';
import type { Nachricht } from '../speichern/spielstand.ts';
import { nachrichtenId } from '../spieler/engine.ts';
import type { Engine } from '../zeit/engine.ts';

const BP = 10_000;

/** Letzte Stützstelle der Reihe, die im Monat schon erreicht ist, mit Wert und Vorjahreswert. */
function letzterStand(
  r: ReplayReihe,
  monat: MonthIndex,
): { monat: MonthIndex; wert: number; vorjahr?: number } | null {
  let letzt: { monat: MonthIndex; wert: number } | null = null;
  for (const [p, w] of r.punkte) {
    const m = stuetzMonat(p);
    if (m > monat) break;
    letzt = { monat: m, wert: w };
  }
  if (!letzt) return null;
  const vorjahr = replayWert(r, (letzt.monat - 12) as MonthIndex);
  return vorjahr === undefined ? letzt : { ...letzt, vorjahr };
}

function veraenderungBp(neu: number, alt: number): number {
  return roundHalfAwayFromZero(((neu - alt) * BP) / alt);
}

/** Params der Marktlage im Monat (nur Vergangenheit und Gegenwart). */
export function marktlageParams(
  reihen: Readonly<Record<'bauzins10' | 'vpi' | 'miete' | 'preis', ReplayReihe>>,
  monat: MonthIndex,
): Nachricht['params'] {
  const params: Nachricht['params'] = {};
  const zins = letzterStand(reihen.bauzins10, monat);
  if (zins) {
    params.bauzinsBp = zins.wert;
    params.bauzinsMonat = zins.monat;
    if (zins.vorjahr !== undefined) params.bauzinsVorjahrBp = roundHalfAwayFromZero(zins.vorjahr);
  }
  const vpi = letzterStand(reihen.vpi, monat);
  if (vpi?.vorjahr !== undefined) params.vpiBp = veraenderungBp(vpi.wert, vpi.vorjahr);
  const miete = letzterStand(reihen.miete, monat);
  if (miete?.vorjahr !== undefined) params.mieteBp = veraenderungBp(miete.wert, miete.vorjahr);
  const preis = letzterStand(reihen.preis, monat);
  if (preis?.vorjahr !== undefined) {
    params.preisBp = veraenderungBp(preis.wert, preis.vorjahr);
    params.preisMonat = preis.monat;
  }
  params.quelle = `${reihen.bauzins10.quelle}; ${reihen.vpi.quelle}; ${reihen.preis.quelle}`;
  return params;
}

export const szenarioEngine: Engine = {
  id: 'szenario',
  schritte: [
    {
      id: 'A10',
      lauf: ({ s, monat, welt, melde }) => {
        const sz = s.meta.szenario;
        if (!sz) return;
        const reihen = welt?.marktreihen;
        const quartalsbeginn = monatVon(monat) % 3 === 1;
        if (
          reihen &&
          sz.replayBis !== undefined &&
          monat <= sz.replayBis &&
          (quartalsbeginn || monat === s.meta.startMonat)
        )
          melde({
            id: nachrichtenId('MARKTLAGE', monat),
            code: 'MARKTLAGE',
            monat,
            params: marktlageParams(reihen, monat),
            gelesen: false,
            stoppt: false,
            status: 'INFO',
          });
        for (const p of sz.politik ?? [])
          if (p.monat === monat)
            melde({
              id: `POLITIK-${p.id}-${p.phase}`,
              code: 'POLITIK',
              monat,
              params: { id: p.id, phase: p.phase },
              gelesen: false,
              stoppt: false,
              status: 'INFO',
            });
      },
    },
  ],
};
