import { KAPITEL, kapitelSpiel, spieleMusterloesung } from '@immo/content';
import { szenarioPerId } from '@immo/data';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../../spiel/welt.ts';
import { frueherGesehen, musterloesungAnsicht } from './ansicht.ts';

const welt = weltDerApp();
const k2 = KAPITEL.find((k) => k.id === 'K2');
const k1 = KAPITEL.find((k) => k.id === 'K1');
if (!k1 || !k2) throw new Error('Kapitel fehlen');

describe('Musterlösung-Ansicht', () => {
  it('jede Zahl stammt aus dem Replay im Kern', () => {
    const sz = szenarioPerId(k2.szenario);
    const lauf = spieleMusterloesung(kapitelSpiel(k2, welt, sz?.seedFix ?? ''), welt, k2);
    const a = musterloesungAnsicht(k2, welt, {}, false);
    expect(a.schritte).toHaveLength(lauf.schritte.length);
    a.schritte.forEach((s, i) => {
      for (const z of s.zahlen) expect(z.wert).toBe(lauf.schritte[i]?.zahlen[z.schluessel]);
    });
  });

  it('ohne frühere Kapitel ist alles vorgerechnet, mit früheren verkürzt und dann ausgeblendet', () => {
    const erste = musterloesungAnsicht(k2, welt, {}, false);
    expect(erste.schritte.every((s) => s.fading === 'voll' && s.text === s.schritt.text)).toBe(true);

    const nach1 = frueherGesehen(k2, KAPITEL, new Set(['K1']));
    const a = musterloesungAnsicht(k2, welt, nach1, false);
    const gesehen = a.schritte.filter((s) => (nach1[s.schritt.aktion.aktion] ?? 0) === 1);
    expect(gesehen.length).toBeGreaterThan(0);
    for (const s of gesehen) {
      expect(s.fading).toBe('kurz');
      expect(s.text).toBe(s.schritt.kurz);
    }

    const aus = musterloesungAnsicht(k2, welt, { ANGEBOT_WAEHLEN: 2 }, false);
    const s = aus.schritte.find((x) => x.schritt.aktion.aktion === 'ANGEBOT_WAEHLEN');
    expect(s?.fading).toBe('aus');
    expect(s?.text).toBeNull();
  });

  it('nach dem Abschluss lässt sich immer alles zeigen', () => {
    const a = musterloesungAnsicht(k2, welt, { ANGEBOT_WAEHLEN: 5, BESICHTIGEN: 5 }, true);
    expect(a.schritte.every((s) => s.fading === 'voll')).toBe(true);
  });

  it('nennt die Annahmen mit „unter diesen Annahmen“', () => {
    expect(musterloesungAnsicht(k1, welt, {}, false).annahmen).toMatch(/unter diesen Annahmen/);
    expect(musterloesungAnsicht(k2, welt, {}, false).annahmen).toMatch(/unter diesen Annahmen/);
  });
});
