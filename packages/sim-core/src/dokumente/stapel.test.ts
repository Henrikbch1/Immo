/** Der Stapel (Z25 T3): Jeder belegbare Mangel hat genau eine Stelle, kein Papier widerspricht dem Bestand. */
import { describe, expect, it } from 'vitest';
import { kommtVomMakler } from '../angebote/select.ts';
import type { Angebot, MangelCode } from '../angebote/typen.ts';
import { bauteileVorKauf } from '../gebaeude/bauteile.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import { jahrVon, type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { SEED } from '../testhelfer/bestand.ts';
import { vorgeschichteVorKauf } from '../vermietung/uebernahme.ts';
import { wegVorKauf } from '../weg/hausgeld.ts';
import { stapel } from './stapel.ts';
import type { Beitrag, Dokument, DokumentStelle } from './typen.ts';

const ANGEBOTE = vieleAngebote(4_000);
const geliefert = (a: Angebot): MonthIndex => plusMonate(a.eingestellt, 2);
const FAELLE = ANGEBOTE.map((a) => ({ a, st: stapel(a, SEED, geliefert(a), false) }));
const ETW = FAELLE.filter((f) => f.a.objektart === 'ETW');
const MFH = FAELLE.filter((f) => f.a.objektart === 'MFH');

const alle = (st: Dokument[]): DokumentStelle[] => st.flatMap((d) => d.stellen);
const nimm = (st: Dokument[], id: string) => alle(st).find((x) => x.id === id);
const beitraege = <A extends Beitrag['art']>(st: Dokument[], art: A) =>
  alle(st)
    .flatMap((x) => x.beitrag ?? [])
    .filter((b): b is Extract<Beitrag, { art: A }> => b.art === art);
const mangelVon = (a: Angebot, code: MangelCode) => a.wahr.maengel.find((m) => m.code === code);

describe('Mängel im Papier', () => {
  it('Wohnung: Umlage, Baulast und Rückstand haben genau eine wichtige Stelle mit Betrag, sonst keine', () => {
    for (const { a, st } of ETW) {
      const befunde = beitraege(st, 'BEFUND');
      for (const code of ['SONDERUMLAGE', 'BAULAST', 'MIETRUECKSTAND'] as const) {
        const m = mangelVon(a, code);
        const treffer = befunde.filter((b) => b.code === code);
        expect(treffer.map((b) => b.kostenCent)).toEqual(m ? [m.kostenCent] : []);
        if (m?.bauteil) expect(treffer[0]?.bauteil).toBe(m.bauteil);
      }
      expect(befunde.some((b) => b.code === 'GEWERK' || b.code === 'FEUCHTE')).toBe(false);
      for (const x of alle(st))
        if (x.beitrag?.some((b) => b.art === 'BEFUND')) expect(x.urteil).toBe('WICHTIG');
    }
  });

  it('Haus: eine Zeile je Einheit, die Summen ergeben Miete, Fläche und Rückstand', () => {
    expect(MFH.length).toBeGreaterThan(100);
    for (const { a, st } of MFH) {
      const zeilen = beitraege(st, 'EINHEIT');
      expect(zeilen.map((z) => z.nr)).toEqual(a.wahr.einheiten?.map((_, i) => i + 1));
      const summe = (f: (z: (typeof zeilen)[number]) => number) => zeilen.reduce((x, z) => x + f(z), 0);
      expect(summe((z) => z.istMieteCent)).toBe(a.wahr.istMieteCent);
      expect(summe((z) => z.flaecheM2x100)).toBe(a.wahr.flaecheM2x100);
      expect(summe((z) => z.rueckstandCent)).toBe(mangelVon(a, 'MIETRUECKSTAND')?.kostenCent ?? 0);
      expect(beitraege(st, 'BEFUND').map((b) => b.code)).toEqual(mangelVon(a, 'BAULAST') ? ['BAULAST'] : []);
      expect(st.some((d) => d.art === 'PROTOKOLL' || d.art === 'WIRTSCHAFTSPLAN')).toBe(false);
    }
  });

  it('die Maßnahme nennt das Bauteil des Mangels und die Kosten für das ganze Haus', () => {
    let faelle = 0;
    for (const { a, st } of ETW) {
      const x = nimm(st, 'PROTOKOLL.MASSNAHME');
      const m = mangelVon(a, 'SONDERUMLAGE');
      expect(x !== undefined).toBe(m !== undefined);
      if (!x || !m) continue;
      faelle += 1;
      const mea = wegVorKauf(a, SEED, geliefert(a)).einheiten[0]?.meaBp as number;
      expect(x.werte.bauteil).toBe(m.bauteil);
      const anteil = ((x.werte.gesamtCent as number) * mea) / 10_000;
      // Rundung der Kosten je m² und des Anteils, siehe Plan „Entscheidung 2“.
      expect(Math.abs(anteil - m.kostenCent)).toBeLessThanOrEqual(60);
      // Die Rücklage trägt sie nie allein: Dann ist auch der Stand der Rücklage wichtig.
      expect(nimm(st, 'WIRTSCHAFTSPLAN.RUECKLAGE')?.urteil).toBe('WICHTIG');
    }
    expect(faelle).toBeGreaterThan(300);
  });
});

describe('Angaben im Papier', () => {
  it('Positionen ergeben genau das Hausgeld, der eigene Teil ist kleiner', () => {
    for (const { a, st } of ETW) {
      const h = beitraege(st, 'HAUSGELD')[0];
      const pos = Object.values(nimm(st, 'WIRTSCHAFTSPLAN.POSITIONEN')?.werte ?? {}) as number[];
      expect(pos.reduce((x, y) => x + y, 0)).toBe(a.wahr.hausgeldCent);
      expect(h?.gesamtCent).toBe(a.wahr.hausgeldCent);
      expect(h?.eigenCent).toBeGreaterThan(0);
      expect(h?.eigenCent).toBeLessThan(a.wahr.hausgeldCent);
    }
  });

  it('Miete und Fläche sind ab der Schwelle wichtig, darunter stimmen sie', () => {
    const schwelle = pw('dokument.wichtig.angabe') / 10_000;
    for (const { a, st } of ETW) {
      const ab = (echt: number, laut: number) => (laut - echt) / laut >= schwelle;
      expect(nimm(st, 'MIETVERTRAG.MIETE')?.urteil).toBe(
        ab(a.wahr.istMieteCent, a.expose.istMieteCent) ? 'WICHTIG' : 'STIMMT',
      );
      expect(nimm(st, 'MIETVERTRAG.FLAECHE')?.urteil).toBe(
        ab(a.wahr.flaecheM2x100, a.expose.flaecheM2x100) ? 'WICHTIG' : 'STIMMT',
      );
    }
  });

  it('letzte Erhöhung und Mietbeginn stehen wie im späteren Vertrag, die nächste frühestens ein Jahr danach', () => {
    for (const { a, st } of ETW) {
      const vor = vorgeschichteVorKauf(a, SEED);
      expect(nimm(st, 'MIETVERTRAG.BEGINN')?.werte.beginnMonat).toBe(vor?.beginn);
      const e = beitraege(st, 'ERHOEHUNG')[0];
      expect(e?.monat).toBe(vor?.letzteErhoehung);
      if (e) expect(e.naechsteAb).toBe(e.monat + 12);
    }
  });

  it('abgeschlossen ist nur, was in den fünf Jahren davor wirklich eingebaut wurde', () => {
    let n = 0;
    for (const { a, st } of ETW) {
      const x = nimm(st, 'PROTOKOLL.ERLEDIGT');
      if (!x) continue;
      n += 1;
      const teil = bauteileVorKauf(a, SEED, geliefert(a)).find(
        (b) => b.typ === (x.werte.bauteil as BauteilTyp),
      );
      expect(teil?.eigentum).toBe('GE');
      expect(teil?.einbauJahr).toBe(x.werte.jahr);
      expect(jahrVon(geliefert(a)) - (x.werte.jahr as number)).toBeLessThanOrEqual(5);
      expect(x.werte.bauteil).not.toBe(nimm(st, 'PROTOKOLL.MASSNAHME')?.werte.bauteil);
    }
    expect(n / ETW.length).toBeGreaterThan(0.1);
  });
});

describe('Harmlose und unwichtige Stellen', () => {
  it('kommen so oft vor, wie die Parameter sagen (auf 2 Punkte genau)', () => {
    const anteil = (liste: typeof FAELLE, id: string) =>
      (liste.filter((f) => nimm(f.st, id)).length / liste.length) * 10_000;
    const nahe = (ist: number, soll: number) => expect(Math.abs(ist - soll)).toBeLessThanOrEqual(200);
    nahe(anteil(ETW, 'PROTOKOLL.STREIT'), pw('dokument.protokoll.streit'));
    nahe(anteil(ETW, 'PROTOKOLL.RUECKSTAND'), pw('dokument.protokoll.rueckstand'));
    nahe(anteil(FAELLE, 'LASTEN.LEITUNG'), pw('dokument.lasten.leitung'));
    nahe(anteil(FAELLE, 'LASTEN.WEG'), pw('dokument.lasten.weg'));
    nahe(anteil(FAELLE, 'LASTEN.GRUNDSCHULD'), pw('dokument.lasten.grundschuld'));
    for (const { a, st } of ETW) {
      const betrag = nimm(st, 'PROTOKOLL.KLEIN')?.werte.betragCent as number | undefined;
      if (betrag === undefined) continue;
      expect(betrag).toBeGreaterThanOrEqual(50_000);
      expect(betrag).toBeLessThanOrEqual(wegVorKauf(a, SEED, geliefert(a)).ruecklageCent);
    }
    // Ohne große Maßnahme steht immer eine kleine im Protokoll: Eine Kostenstelle allein verrät nichts.
    expect(ETW.every((f) => nimm(f.st, 'PROTOKOLL.MASSNAHME') || nimm(f.st, 'PROTOKOLL.KLEIN'))).toBe(true);
  });

  it('das Protokoll hat vier bis acht Punkte, die Maßnahme steht nicht immer an derselben Stelle', () => {
    const plaetze = new Set<number>();
    for (const { st } of ETW) {
      const p = st.find((d) => d.art === 'PROTOKOLL') as Dokument;
      expect(p.stellen.length).toBeGreaterThanOrEqual(4);
      expect(p.stellen.length).toBeLessThanOrEqual(8);
      const i = p.stellen.findIndex((x) => x.id === 'PROTOKOLL.MASSNAHME');
      if (i >= 0) plaetze.add(i);
      expect(p.kopf.versammlungMonat as number).toBeLessThan(p.stellen.at(-1)?.werte.terminMonat as number);
    }
    expect(plaetze.size).toBeGreaterThan(2);
  });

  it('die Zusatzseiten sind harmlos und ändern sonst nichts', () => {
    for (const { a, st } of FAELLE.slice(0, 400)) {
      const mehr = stapel(a, SEED, geliefert(a), true);
      const neu = mehr.filter((d) => !st.some((x) => x.art === d.art));
      expect(neu.map((d) => d.art)).toEqual(
        a.objektart === 'MFH' ? ['VERSICHERUNG'] : ['PROTOKOLL_VORJAHR', 'VERSICHERUNG'],
      );
      expect(neu.flatMap((d) => d.stellen).every((x) => x.urteil === 'HARMLOS' && !x.beitrag)).toBe(true);
      expect(mehr.filter((d) => !neu.includes(d))).toEqual(st);
    }
  });
});

describe('Aufbau', () => {
  it('gleiche Eingaben, gleicher Stapel; Kennungen sind eindeutig; der Brief kommt nur vom Makler', () => {
    for (const { a, st } of FAELLE.slice(0, 400)) {
      expect(stapel(a, SEED, geliefert(a), false)).toEqual(st);
      const ids = alle(st).map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const d of st) for (const x of d.stellen) expect(x.id.startsWith(`${d.art}.`)).toBe(true);
      expect(st[0]?.art === 'ANSCHREIBEN').toBe(kommtVomMakler(a));
    }
  });
});
