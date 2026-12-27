/**
 * INV-39 (ZR): Hinsehen lohnt sich. Verglichen wird, wie weit die Mitte deiner Kostenspanne im Mittel von der wahren Summe der
 * sichtbaren Mängel entfernt ist: ohne Besichtigung, nach der Checkliste und nach dem eigenen Rundgang mit genauerem Hinsehen.
 */
import { describe, expect, it } from 'vitest';
import type { Angebot } from '../angebote/typen.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import {
  nachCheckliste,
  neuerRundgang,
  RUNDGANG_MERKMALE,
  seheAn,
  seheGenauerHin,
  streicheAn,
} from '../rundgang/logik.ts';
import { istMessung } from '../rundgang/stellen.ts';
import { STELLEN } from '../rundgang/typen.ts';
import { blickAuf, mangelAn } from '../rundgang/zeichen.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { SEED } from '../testhelfer/bestand.ts';
import { leeresWissen } from './aufdeckung.ts';
import type { AngebotsWissen } from './typen.ts';

const ANGEBOTE = vieleAngebote(3_000);
const MONAT = 330 as MonthIndex;
const termin = (): AngebotsWissen => ({ ...leeresWissen(), rundgang: neuerRundgang(MONAT) });

const wahr = (a: Angebot) =>
  a.wahr.maengel
    .filter((m) => m.code === 'GEWERK' || m.code === 'FEUCHTE' || m.code === 'SONDERUMLAGE')
    .reduce((n, m) => n + m.kostenCent, 0);

function mitte(w: AngebotsWissen): number {
  let summe = 0;
  for (const m of RUNDGANG_MERKMALE) {
    const x = w.merkmale[m];
    if (x?.stufe === 'SCHAETZUNG') summe += (x.spanne[0] + x.spanne[1]) / 2;
  }
  return summe;
}

function selbst(a: Angebot): AngebotsWissen {
  let w = termin();
  for (const s of STELLEN) {
    w = seheGenauerHin(seheAn(w, a, s, SEED, MONAT), a, s, SEED);
    if (w.rundgang?.gesehen[s]?.genauer === 'SCHADEN') w = streicheAn(w, a, s, true);
  }
  return w;
}

const abstand = (f: (a: Angebot) => number) =>
  ANGEBOTE.reduce((n, a) => n + Math.abs(f(a) - wahr(a)), 0) / ANGEBOTE.length;

describe('INV-39: Hinsehen lohnt sich', () => {
  it('selbst hinsehen ist genauer als die Checkliste, beide genauer als gar nicht hinsehen', () => {
    const eigen = abstand((a) => mitte(selbst(a)));
    const liste = abstand((a) => mitte(nachCheckliste(termin(), a, SEED, MONAT)));
    // Ohne Besichtigung glaubst du dem Exposé: kein Sanierungsbedarf.
    const nichts = abstand(() => 0);
    expect(eigen).toBeLessThan(liste);
    expect(liste).toBeLessThan(nichts);
  });

  it('40 bis 70 % der ersten Zeichen gehören zu einem echten Mangel', () => {
    let zeichen = 0;
    let echt = 0;
    for (const a of ANGEBOTE)
      for (const s of STELLEN) {
        if (istMessung(s) || blickAuf(a, s, SEED).stufe === 'UNAUFFAELLIG') continue;
        zeichen += 1;
        if (mangelAn(a, s, SEED)) echt += 1;
      }
    expect(echt / zeichen).toBeGreaterThan(0.4);
    expect(echt / zeichen).toBeLessThan(0.7);
  });
});
