import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { MENTOR, type ThemaId } from '@immo/content';
import { type MonthIndex, monthIndex, neuesSpiel } from '@immo/sim-core';
import { describe, expect, expectTypeOf, it } from 'vitest';
import { weltDerApp } from '../spiel/welt.ts';
import {
  abgleichen,
  ausblenden,
  einblenden,
  gezeigt,
  LEERER_VERLAUF,
  type MentorVerlauf,
  spaeter,
  waehleHinweis,
} from './daempfung.ts';
import { type MentorLage, mentorLage } from './lage.ts';
import { aktiveThemen } from './regeln.ts';

const MONAT = monthIndex(2026, 1);
const RUHIG: MentorLage = {
  monat: MONAT,
  hilfestufe: 2,
  monateSeitKauf: null,
  unterReserve: false,
  krisenStufe: 'GRUEN',
  bindungenOhneAnschluss: [],
  erhoehungMoeglich: [],
};
const ALLE: ThemaId[] = [
  'KAUF_OHNE_RESERVE',
  'BINDUNG_OHNE_ANSCHLUSS',
  'FRUEHWARNUNG',
  'MIETERHOEHUNG_ZULAESSIG',
];

describe('Mentor: Auslöser (Z20 T6)', () => {
  it('ruhige Lage: kein Thema', () => {
    expect(aktiveThemen(RUHIG)).toEqual([]);
  });

  it('Kauf ohne Reserve nur im Fenster nach dem Nutzen-Lasten-Wechsel', () => {
    const l = { ...RUHIG, unterReserve: true, monateSeitKauf: 1 };
    expect(aktiveThemen(l).map((t) => t.thema)).toEqual(['KAUF_OHNE_RESERVE']);
    expect(aktiveThemen({ ...l, monateSeitKauf: MENTOR.daempfung.kaufFensterMonate + 1 })).toEqual([]);
    expect(aktiveThemen({ ...l, monateSeitKauf: null })).toEqual([]);
  });

  it('Bindungsende in höchstens zwölf Monaten ohne Anschluss', () => {
    const b = (m: number) => ({
      ...RUHIG,
      bindungenOhneAnschluss: [{ darlehenId: 'd1', bindungEnde: (MONAT + m) as MonthIndex }],
    });
    expect(aktiveThemen(b(12))[0]?.thema).toBe('BINDUNG_OHNE_ANSCHLUSS');
    expect(aktiveThemen(b(12))[0]?.fakt).toMatch(/^Bindungsende: Januar 2027\.$/);
    expect(aktiveThemen(b(13))).toEqual([]);
  });

  it('Frühwarnung ab Krisenstufe Gelb, Mieterhöhung mit Zahl der Verträge', () => {
    expect(aktiveThemen({ ...RUHIG, krisenStufe: 'GELB' })[0]?.thema).toBe('FRUEHWARNUNG');
    const zwei = [
      { mietvertragId: 'm1', einheitId: 'e1' },
      { mietvertragId: 'm2', einheitId: 'e2' },
    ];
    expect(aktiveThemen({ ...RUHIG, erhoehungMoeglich: zwei })[0]?.fakt).toBe(
      'Bei 2 Mietverträgen sind die Fristen erfüllt.',
    );
  });

  it('die Lage aus einem neuen Spiel ist ruhig', () => {
    const s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt: weltDerApp() });
    const l = mentorLage(s);
    expect(l.monateSeitKauf).toBeNull();
    expect(l.bindungenOhneAnschluss).toEqual([]);
    expect(aktiveThemen(l)).toEqual([]);
  });

  it('liest nur Projektionen: die Lage hat keine verdeckten Werte, der Mentor sendet keine Befehle (04 §10)', () => {
    expectTypeOf<MentorLage>().not.toHaveProperty('wahr');
    expectTypeOf<Parameters<typeof aktiveThemen>[0]>().toEqualTypeOf<MentorLage>();
    const dir = import.meta.dirname;
    for (const f of readdirSync(dir).filter((n) => !n.includes('.test.'))) {
      const text = readFileSync(join(dir, f), 'utf8');
      expect(text, f).not.toMatch(/spielStore|sendeBefehl|wendeBefehlAn|\.wahr\b/);
    }
  });
});

describe('Mentor: Dämpfung (AK-O03-3)', () => {
  const k = (besuch: ThemaId | null = null, stufe: 1 | 2 | 3 = 2) => ({ stufe, monat: MONAT, besuch });

  it('höchstens ein Hinweis je Bildschirmbesuch: das gezeigte Thema bleibt, kein zweites kommt dazu', () => {
    const h = waehleHinweis(ALLE, k(), LEERER_VERLAUF);
    expect(h?.thema).toBe('KAUF_OHNE_RESERVE');
    expect(waehleHinweis(ALLE, k('KAUF_OHNE_RESERVE'), LEERER_VERLAUF)?.thema).toBe('KAUF_OHNE_RESERVE');
    expect(waehleHinweis(['FRUEHWARNUNG'], k('KAUF_OHNE_RESERVE'), LEERER_VERLAUF)).toBeNull();
  });

  it('jedes Thema einmal je Spielmonat, höchstens drei Themen je Monat', () => {
    let v: MentorVerlauf = LEERER_VERLAUF;
    const folge: (ThemaId | undefined)[] = [];
    for (let i = 0; i < 5; i++) {
      const h = waehleHinweis(ALLE, k(null, 1), v);
      folge.push(h?.thema);
      if (h) v = gezeigt(v, h.thema, MONAT);
    }
    expect(folge.filter(Boolean)).toHaveLength(MENTOR.daempfung.jeMonat);
    expect(new Set(folge.filter(Boolean)).size).toBe(MENTOR.daempfung.jeMonat);
    expect(waehleHinweis(ALLE, { ...k(null, 1), monat: MONAT + 1 }, v)).not.toBeNull();
  });

  it('Hilfestufe: Profi bekommt nichts, Mieterhöhung nur im Lernmodus', () => {
    expect(waehleHinweis(ALLE, k(null, 3), LEERER_VERLAUF)).toBeNull();
    expect(waehleHinweis(['MIETERHOEHUNG_ZULAESSIG'], k(null, 2), LEERER_VERLAUF)).toBeNull();
    expect(waehleHinweis(['MIETERHOEHUNG_ZULAESSIG'], k(null, 1), LEERER_VERLAUF)?.reaktion).toBe('HINWEIS');
    expect(waehleHinweis(['KAUF_OHNE_RESERVE'], k(null, 1), LEERER_VERLAUF)?.reaktion).toBe(
      'HINWEIS_PRUEFFRAGEN',
    );
  });

  it('„Später“ wartet bis zum nächsten Monat, „Nicht mehr“ bis zum Einschalten, „aus“ schaltet alles ab', () => {
    const s = spaeter(LEERER_VERLAUF, 'FRUEHWARNUNG', MONAT);
    expect(waehleHinweis(['FRUEHWARNUNG'], k(), s)).toBeNull();
    expect(waehleHinweis(['FRUEHWARNUNG'], { ...k(), monat: MONAT + 1 }, s)?.thema).toBe('FRUEHWARNUNG');
    const a = ausblenden(LEERER_VERLAUF, 'FRUEHWARNUNG');
    expect(waehleHinweis(['FRUEHWARNUNG'], { ...k(), monat: MONAT + 24 }, a)).toBeNull();
    expect(waehleHinweis(['FRUEHWARNUNG'], k(), einblenden(a, 'FRUEHWARNUNG'))?.thema).toBe('FRUEHWARNUNG');
    expect(waehleHinweis(ALLE, k(), { ...LEERER_VERLAUF, an: false })).toBeNull();
  });

  it('Kompetenz: dreimal erledigt, im Standard kein Hinweis mehr, im Lernmodus weiter', () => {
    let v: MentorVerlauf = LEERER_VERLAUF;
    for (let i = 0; i < MENTOR.daempfung.kompetenz; i++) {
      v = gezeigt(v, 'FRUEHWARNUNG', MONAT + i);
      v = abgleichen(v, []);
    }
    expect(v.erledigt.FRUEHWARNUNG).toBe(MENTOR.daempfung.kompetenz);
    expect(waehleHinweis(['FRUEHWARNUNG'], { ...k(), monat: MONAT + 10 }, v)).toBeNull();
    expect(waehleHinweis(['FRUEHWARNUNG'], { ...k(null, 1), monat: MONAT + 10 }, v)?.thema).toBe(
      'FRUEHWARNUNG',
    );
  });

  it('abgleichen lässt Themen offen, deren Lage noch besteht', () => {
    const v = gezeigt(LEERER_VERLAUF, 'FRUEHWARNUNG', MONAT);
    expect(abgleichen(v, ['FRUEHWARNUNG'])).toBe(v);
  });
});

describe('Mentor: Verweise', () => {
  it('jeder Verweis aus Themen und Kontext zeigt auf eine Seite im Spiel', async () => {
    const { MENTOR: M } = await import('@immo/content');
    const router = readFileSync(join(import.meta.dirname, '..', 'router.tsx'), 'utf8');
    const pfade = [
      ...Object.values(M.themen).flatMap((t) => t.pruefFragen.flatMap((f) => (f.ziel ? [f.ziel.pfad] : []))),
      ...M.kontext.flatMap((k) => k.punkte.flatMap((p) => (p.ziel ? [p.ziel] : []))),
    ];
    for (const p of pfade) expect(router, p).toContain(`'/spiel/$spielId/${p}'`);
  });
});
