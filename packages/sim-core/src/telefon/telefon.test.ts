import { describe, expect, it } from 'vitest';
import { verhandlungsbereitBp } from '../akquise/verkaeufer.ts';
import { aktiveAngebotIds } from '../angebote/select.ts';
import type { Angebot, VerkaeuferMotiv } from '../angebote/typen.ts';
import { anwenden, befehl, validieren } from '../befehle/befehle.ts';
import { istIrreversibel } from '../befehle/katalog.ts';
import { cents } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { apKosten } from '../spieler/zeitbudget.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { MPB_GILT, reichesSpiel, SEED, tue, weltMit } from '../testhelfer/bestand.ts';
import { antwortAuf } from './logik.ts';
import { TELEFON_MOTIVE } from './parameter.ts';
import { telefonSicht } from './select.ts';
import { type Frage, GRUND_ANTWORTEN, PREIS_ANTWORTEN } from './typen.ts';

const welt = weltMit(MPB_GILT);
const start = reichesSpiel(welt);
const id = aktiveAngebotIds(start, 'R01')[0] as string;
const frage = (s: Spielstand, f: Frage) => tue(s, welt, { typ: 'frageStellen', angebotId: id, frage: f });
const fehler = (s: Spielstand, d: Parameters<typeof befehl>[1]) =>
  validieren(s, befehl(s, d), welt)?.code ?? null;

const viele = vieleAngebote(6_000);
const anteil = (liste: Angebot[], ja: (a: Angebot) => boolean) => liste.filter(ja).length / liste.length;

describe('Befehle', () => {
  it('anrufen kostet Zeit, drei Fragen sind frei, die vierte nicht', () => {
    expect(telefonSicht(start, id)).toMatchObject({ monat: null, antworten: [], frei: 3 });
    expect(fehler(start, { typ: 'frageStellen', angebotId: id, frage: 'GRUND' })).toBe('KEIN_ANRUF');
    const ruf = befehl(start, { typ: 'verkaeuferAnrufen', angebotId: id });
    expect(apKosten(ruf)).toBe(1);
    let s = anwenden(start, ruf, welt);
    expect(s.zeit.apFrei).toBe(start.zeit.apFrei - 1);
    expect(fehler(s, { typ: 'verkaeuferAnrufen', angebotId: id })).toBe('SCHON_ANGERUFEN');
    s = frage(s, 'GRUND');
    expect(fehler(s, { typ: 'frageStellen', angebotId: id, frage: 'GRUND' })).toBe('FRAGE_GESTELLT');
    s = frage(frage(s, 'PREIS'), 'ZUSTAND');
    expect(s.zeit.apFrei).toBe(start.zeit.apFrei - 1);
    expect(fehler(s, { typ: 'frageStellen', angebotId: id, frage: 'LAGE' })).toBe('FRAGEN_VERBRAUCHT');
    const t = telefonSicht(s, id);
    expect(t?.antworten.map((x) => x.frage)).toEqual(['GRUND', 'PREIS', 'ZUSTAND']);
    expect(t).toMatchObject({ frei: 0, moeglich: [], monat: s.uhr.monat });
  });

  it('eine Antwort lässt sich nicht zurücknehmen, der Anruf vorher schon', () => {
    const ruf = befehl(start, { typ: 'verkaeuferAnrufen', angebotId: id });
    const s = anwenden(start, ruf, welt);
    expect(istIrreversibel(s, ruf)).toBe(false);
    expect(istIrreversibel(s, befehl(s, { typ: 'frageStellen', angebotId: id, frage: 'GRUND' }))).toBe(true);
  });

  it('ist das Angebot weg, bleiben die Antworten, aber es gibt keine neue Frage', () => {
    const s = frage(tue(start, welt, { typ: 'verkaeuferAnrufen', angebotId: id }), 'PREIS');
    const a = s.angebote[id] as Angebot;
    const weg = { ...s, angebote: { ...s.angebote, [id]: { ...a, status: 'WEGGEKAUFT' as const } } };
    expect(telefonSicht(weg, id)).toMatchObject({ frei: 0, moeglich: [] });
    expect(telefonSicht(weg, id)?.antworten).toHaveLength(1);
    expect(fehler(weg, { typ: 'frageStellen', angebotId: id, frage: 'GRUND' })).toBe('ANGEBOT_NICHT_AKTIV');
  });

  it('ändert weder Angebot noch geprüfte Merkmale', () => {
    let s = tue(start, welt, { typ: 'verkaeuferAnrufen', angebotId: id });
    for (const f of ['MIETE', 'ZUSTAND', 'LAGE'] as const) s = frage(s, f);
    expect(s.angebote).toEqual(start.angebote);
    expect(s.wissen[id]?.merkmale).toEqual({});
    expect(s.wissen[id]?.befunde).toEqual({});
  });
});

describe('Was die Antworten verraten', () => {
  it('Anteile je Motiv ergeben zusammen 100 %', () => {
    for (const m of TELEFON_MOTIVE) {
      expect(GRUND_ANTWORTEN.reduce((n, c) => n + pw(`acq.telefon.grund.${m}.${c}`), 0)).toBe(10_000);
      expect(PREIS_ANTWORTEN.reduce((n, c) => n + pw(`acq.telefon.preis.${m}.${c}`), 0)).toBe(10_000);
    }
  });

  it('kein einzelner Satz verrät das Motiv sicher', () => {
    for (const f of ['GRUND', 'PREIS'] as const) {
      const je = new Map<string, Map<VerkaeuferMotiv, number>>();
      for (const a of viele) {
        const { code } = antwortAuf(a, f, SEED);
        const m = je.get(code) ?? new Map();
        je.set(code, m.set(a.verkaeufer.motiv, (m.get(a.verkaeufer.motiv) ?? 0) + 1));
      }
      for (const [code, m] of je) {
        const alle = [...m.values()].reduce((x, y) => x + y, 0);
        expect(Math.max(...m.values()) / alle, `${f} ${code}`).toBeLessThan(0.9);
      }
    }
  });

  it('wer schnell verkaufen will, gibt im Schnitt mehr nach als wer beim Preis bleibt', () => {
    const nachlass = (code: string) => {
      const x = viele.filter((a) => antwortAuf(a, 'PREIS', SEED).code === code);
      return (
        x.reduce(
          (n, a) =>
            n +
            verhandlungsbereitBp(a.verkaeufer.motiv, 'ERHOLUNG', 0, strom(SEED, 'NEGOTIATION', a.id).zahl()),
          0,
        ) / x.length
      );
    };
    expect(nachlass('SCHNELL')).toBeGreaterThan(nachlass('FEST') * 1.25);
  });

  it('ein genanntes Problem ist wahrscheinlicher, „nichts bekannt“ schließt keins aus', () => {
    const bau = (a: Angebot) =>
      a.wahr.maengel.some((m) => ['GEWERK', 'FEUCHTE', 'SONDERUMLAGE'].includes(m.code));
    const mit = (code: string) => viele.filter((a) => antwortAuf(a, 'ZUSTAND', SEED).code === code);
    expect(anteil(mit('STEHT_AN'), bau)).toBeGreaterThan(anteil(viele, bau) + 0.15);
    expect(anteil(mit('NICHTS'), bau)).toBeLessThan(anteil(viele, bau));
    expect(anteil(mit('NICHTS'), bau)).toBeGreaterThan(0.05);
  });

  it('zur Miete fragst du nur, wenn laut Exposé jemand wohnt', () => {
    const a = start.angebote[id] as Angebot;
    const leer = {
      ...start,
      angebote: { ...start.angebote, [id]: { ...a, expose: { ...a.expose, istMieteCent: cents(0) } } },
    };
    const s = tue(leer, welt, { typ: 'verkaeuferAnrufen', angebotId: id });
    expect(telefonSicht(s, id)?.moeglich).toEqual(['GRUND', 'PREIS', 'ZUSTAND', 'LAGE']);
    expect(fehler(s, { typ: 'frageStellen', angebotId: id, frage: 'MIETE' })).toBe('FRAGE_UNBEKANNT');
  });

  it('die Lage beschreibt niemand schlechter, als sie ist', () => {
    const grenze = pw('acq.telefon.lage.abstand');
    for (const a of viele) {
      const l = antwortAuf(a, 'LAGE', SEED).code;
      if (l === 'LEBHAFT') expect(a.wahr.mikrolageBp).toBeLessThan(10_000 - grenze);
      if (l === 'NORMAL') expect(a.wahr.mikrolageBp).toBeLessThanOrEqual(10_000 + grenze);
    }
  });
});
