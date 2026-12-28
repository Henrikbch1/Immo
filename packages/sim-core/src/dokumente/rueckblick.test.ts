/** Rückblick auf die Unterlagen (Z25 T10): Er sagt genau, was im Papier stand und was du damit gemacht hattest. */
import { describe, expect, it } from 'vitest';
import { leeresWissen } from '../akquise/aufdeckung.ts';
import type { AngebotsWissen } from '../akquise/typen.ts';
import type { Angebot, MangelCode } from '../angebote/typen.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { SEED } from '../testhelfer/bestand.ts';
import { lese, neuerStapel, schliesseAb, stapelZu, streicheStelleAn } from './logik.ts';
import { papierZu } from './rueckblick.ts';

const ANGEBOTE = vieleAngebote(3_000);
const PAPIER: readonly MangelCode[] = ['SONDERUMLAGE', 'BAULAST', 'MIETRUECKSTAND'];
const geliefert = (a: Angebot): AngebotsWissen => ({
  ...leeresWissen(),
  dokumente: neuerStapel((a.eingestellt + 2) as MonthIndex, 2),
});

describe('papierZu', () => {
  it.each([
    ['ETW', 'SONDERUMLAGE'],
    ['ETW', 'BAULAST'],
    ['ETW', 'MIETRUECKSTAND'],
    ['MFH', 'BAULAST'],
    ['MFH', 'MIETRUECKSTAND'],
  ] as const)('%s mit %s: vier Stände, je nachdem was du getan hast', (art, code) => {
    const a = ANGEBOTE.find(
      (x) => x.objektart === art && x.wahr.maengel.some((m) => m.code === code),
    ) as Angebot;
    const w = geliefert(a);
    const fund = papierZu(w, a, SEED, code);
    expect(fund?.stand).toBe('NICHT_GEOEFFNET');
    if (!fund) return;
    const dokument = stapelZu(w, a, SEED).find((d) => d.stellen.some((x) => x.id === fund.stelle));
    if (!dokument) throw new Error('Stelle fehlt im Stapel');
    if (dokument.art === 'PROTOKOLL') expect(dokument.stellen[fund.nr - 1]?.id).toBe(fund.stelle);

    const gelesen = lese(w, dokument.art);
    expect(papierZu(gelesen, a, SEED, code)?.stand).toBe('UEBERLESEN');
    const angestrichen = streicheStelleAn(gelesen, a, fund.stelle, true, SEED);
    expect(papierZu(angestrichen, a, SEED, code)?.stand).toBe('NICHT_ABGESCHLOSSEN');
    const zu = schliesseAb(angestrichen, a, SEED, w.dokumente?.geliefert as MonthIndex);
    expect(papierZu(zu, a, SEED, code)?.stand).toBe('ANGESTRICHEN');
    // Was angestrichen und abgeschlossen ist, steht als Beleg in der Akte.
    expect(zu.befunde[code]).toBeGreaterThan(0);
  });

  it('jeder Mangel, der ins Papier gehört, ist dort zu finden; Gewerk und Feuchte nie', () => {
    let n = 0;
    for (const a of ANGEBOTE.slice(0, 800)) {
      const w = geliefert(a);
      for (const m of a.wahr.maengel) {
        expect(papierZu(w, a, SEED, m.code) !== null).toBe(PAPIER.includes(m.code));
        n++;
      }
    }
    expect(n).toBeGreaterThan(200);
  });

  it('ohne Stapel (nicht angefordert, vor Z25) gibt es keine Fundstelle', () => {
    const a = ANGEBOTE[0] as Angebot;
    expect(papierZu(undefined, a, SEED, 'BAULAST')).toBeNull();
    expect(papierZu(leeresWissen(), a, SEED, 'BAULAST')).toBeNull();
  });
});
