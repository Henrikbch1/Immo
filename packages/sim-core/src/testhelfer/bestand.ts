/**
 * Hilfen für Kern-Tests ab Z8: Spielstand mit gekauftem Objekt (Kauf aus der Z7-Pipeline ohne Darlehen, zum
 * Angebotspreis) und kleine Welten mit und ohne Mietpreisbremse. Nur für Tests, nicht aus `index.ts` exportiert.
 */
import { aktiveAngebotIds } from '../angebote/select.ts';
import type { Angebot, Mangel } from '../angebote/typen.ts';
import { anwenden, type BefehlDaten, befehl } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { bucheSofort } from '../buch/konto.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { baueWelt, type Mietpreisbremse, type RegionStatisch, type Welt } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';

export const SEED = '00112233445566778899aabbccddeeff';

export function bremen(mpb?: Mietpreisbremse): RegionStatisch {
  return {
    id: 'R01',
    ars: '04011',
    name: 'Stadt Bremen',
    land: 'HB',
    lageklasse: 'A',
    etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
    mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
    ...(mpb ? { mietpreisbremse: mpb } : {}),
  };
}

export const MPB_GILT: Mietpreisbremse = { abdeckung: 'erfasst', gilt: true, stand: '2026-12-01' };
export const MPB_GILT_NICHT: Mietpreisbremse = { abdeckung: 'erfasst', gilt: false, stand: '2026-12-01' };
export const MPB_UNGEPRUEFT: Mietpreisbremse = { abdeckung: 'ungeprueft', gilt: false, stand: '2026-12-01' };

export function weltMit(mpb?: Mietpreisbremse): Welt {
  return baueWelt([bremen(mpb)]);
}

export function tue(s: Spielstand, welt: Welt | null, daten: BefehlDaten): Spielstand {
  return anwenden(s, befehl(s, daten), welt);
}

export function monate(s: Spielstand, welt: Welt | null, n: number): Spielstand {
  let x = s;
  for (let i = 0; i < n; i++) x = monatsSchritt(x, welt);
  return x;
}

/** Neues Spiel mit viel Geld (damit Kaufpreis und Nebenkosten zahlbar sind). */
export function reichesSpiel(welt: Welt | null, seed = SEED): Spielstand {
  const s = neuesSpiel({ profilId: 'S1', seed, ...(welt ? { welt } : {}) });
  return bucheSofort(s, { art: 'START', betragCent: 2_000_000_00 });
}

/** Spielstand mit Objekt O1 (Wohnung oder MFH) im Bestand (Kauf zum Angebotspreis ohne Darlehen, Nutzen-Lasten-Wechsel erreicht). */
export function startMitObjekt(
  welt: Welt,
  seed = SEED,
  art: 'ETW' | 'MFH' = 'ETW',
  /** Mängel, die jedes Angebot der Art in R01 vor dem Kauf bekommt (ZF); ohne Angabe die gewürfelten. */
  maengel?: readonly Mangel[],
): Spielstand {
  let x = reichesSpiel(welt, seed);
  if (maengel) {
    const angebote = { ...x.angebote };
    for (const id of aktiveAngebotIds(x, 'R01')) {
      const a = angebote[id] as Angebot;
      if (a.objektart === art) angebote[id] = { ...a, wahr: { ...a.wahr, maengel: [...maengel] } };
    }
    x = { ...x, angebote };
  }
  // Ein Verkäufer kann an einen anderen Bieter verkaufen (Deal VERLOREN, hängt vom Marktpfad ab): dann das nächste Angebot.
  const kandidaten = aktiveAngebotIds(x, 'R01')
    .map((id) => x.angebote[id] as Angebot)
    .filter((a) => a.objektart === art);
  if (kandidaten.length === 0) throw new Error(`Testhelfer: kein Angebot der Art ${art}`);
  for (const a of kandidaten) {
    const dealId = `D${Object.keys(x.deals).length + 1}`;
    x = tue(x, welt, { typ: 'dealStarten', angebotId: a.id });
    x = tue(x, welt, { typ: 'kaufangebot', dealId, preisCent: a.preisCent });
    x = monate(x, welt, 1);
    for (
      let i = 0;
      i < 8 && x.deals[dealId]?.unter !== 'TERMIN' && x.deals[dealId]?.status !== 'VERLOREN';
      i++
    )
      x = monate(x, welt, 1);
    if (x.deals[dealId]?.unter !== 'TERMIN') continue;
    x = tue(x, welt, { typ: 'beurkunden', dealId });
    for (let i = 0; i < 8 && !x.objekte.O1; i++) x = monate(x, welt, 1);
    if (x.objekte.O1) return x;
  }
  throw new Error('Testhelfer: Objekt wurde nicht übergeben');
}
