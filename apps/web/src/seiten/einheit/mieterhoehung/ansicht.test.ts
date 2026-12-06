import { describe, expect, it } from 'vitest';
import { vermieteteWohnung, WELT_BREMEN, WELT_OHNE_REGEL } from '../testHilfe.ts';
import {
  begrenzterBetrag,
  erhoehungMoeglich,
  erhoehungsAnsicht,
  GRUND_TEXT,
  zahlenstrahlText,
} from './ansicht.ts';

describe('erhoehungsAnsicht', () => {
  it('Bremen: Kappung 15 % mit Quelle, Vergleichsmiete geschätzt, Maximum ist die engere Grenze', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const a = erhoehungsAnsicht(s, WELT_BREMEN, 'MV1');
    expect(a.vergleichsmieteZulaessig).toBe(true);
    expect(a.grenzen?.kappungText).toContain('15');
    expect(a.grenzen?.quelleText).toContain('§ 558');
    expect(a.grenzen?.maximumCent).toBe(
      Math.min(a.grenzen?.kappungCent ?? 0, a.grenzen?.vergleichsmieteCent ?? 0),
    );
  });

  it('ohne Regel gilt der Rückfall von 20 %', () => {
    const s = vermieteteWohnung(WELT_OHNE_REGEL);
    const a = erhoehungsAnsicht(s, WELT_OHNE_REGEL, 'MV1');
    expect(a.grenzen?.kappungText).toContain('20');
  });

  it('nicht zulässige Wege bleiben sichtbar und tragen einen Grund (AK-S22-3)', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const a = erhoehungsAnsicht(s, WELT_BREMEN, 'MV1');
    expect(a.wege.map((w) => w.weg)).toHaveLength(5);
    for (const w of a.wege.filter((x) => !x.zulaessig)) expect(w.grund).toBeTruthy();
    expect(a.wege.find((w) => w.weg === 'INDEX_557B')?.grund).toBe(GRUND_TEXT.KEIN_INDEXVERTRAG);
  });

  it('Indexmiete: der Assistent führt § 557b, Betrag aus dem VPI-Verhältnis, ohne Zustimmung', () => {
    const s = vermieteteWohnung(WELT_BREMEN, 72_000);
    const mv = s.mietvertraege.MV1;
    if (!mv || !s.makro) throw new Error('MV1');
    const index = {
      ...s,
      makro: { ...s.makro, vpiIdx: 1_050_000 },
      mietvertraege: { ...s.mietvertraege, MV1: { ...mv, art: 'INDEX' as const, indexBasis: 1_000_000 } },
    };
    const a = erhoehungsAnsicht(index, WELT_BREMEN, 'MV1');
    expect(a.weg).toBe('INDEX_557B');
    expect(a.maximumCent).toBe(75_600);
    expect(a.index?.rechnung).toContain('105,0');
    expect(a.zustimmungText).toContain('keine Zustimmung');
    expect(erhoehungMoeglich(a)).toBe(true);
    expect(begrenzterBetrag('900', a)).toBe(75_600);
  });

  it('Zustimmung als Spielregel aus dem Parameter, kein verdeckter Wert', () => {
    const a = erhoehungsAnsicht(vermieteteWohnung(WELT_BREMEN), WELT_BREMEN, 'MV1');
    expect(a.zustimmungText).toContain('etwa 7 von 10');
    expect(a.zustimmungText).toContain('geschätzt');
  });

  it('Staffelmiete sperrt die Vergleichsmiete mit Grund', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const mv = s.mietvertraege.MV1;
    if (!mv) throw new Error('MV1');
    const staffel = { ...s, mietvertraege: { ...s.mietvertraege, MV1: { ...mv, art: 'STAFFEL' as const } } };
    const a = erhoehungsAnsicht(staffel, WELT_BREMEN, 'MV1');
    expect(a.vergleichsmieteZulaessig).toBe(false);
    expect(a.wege[0]?.grund).toBe(GRUND_TEXT.STAFFEL_VEREINBART);
  });

  it('frisch vermietet: Frühestens-Text nennt Versand und Wirksamkeit', () => {
    const frisch = vermieteteWohnung(WELT_BREMEN);
    const mv = frisch.mietvertraege.MV1;
    if (!mv) throw new Error('MV1');
    const a = erhoehungsAnsicht(
      { ...frisch, mietvertraege: { ...frisch.mietvertraege, MV1: { ...mv, beginn: frisch.uhr.monat } } },
      WELT_BREMEN,
      'MV1',
    );
    expect(a.fruehestensText).toMatch(/^Frühestens möglich: Versand .+, wirksam ab .+\.$/);
    expect(a.vergleichsmieteZulaessig).toBe(false);
  });

  it('Betrag wird nie über das Maximum angeboten (AK-S22-1)', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const a = erhoehungsAnsicht(s, WELT_BREMEN, 'MV1');
    const max = a.grenzen?.maximumCent ?? 0;
    expect(begrenzterBetrag('999.999,00', a)).toBe(max);
    expect(begrenzterBetrag('1,00', a)).toBe(a.aktuelleMieteCent);
    expect(begrenzterBetrag('abc', a)).toBeNull();
    expect(begrenzterBetrag('', a)).toBeNull();
  });

  it('Textalternative nennt alle vier Zahlen', () => {
    const s = vermieteteWohnung(WELT_BREMEN);
    const g = erhoehungsAnsicht(s, WELT_BREMEN, 'MV1').grenzen;
    if (!g) throw new Error('keine Grenzen');
    const t = zahlenstrahlText(g);
    expect(t).toContain('Aktuelle Miete');
    expect(t).toContain('Vergleichsmiete');
    expect(t).toContain('zulässig höchstens');
  });
});
