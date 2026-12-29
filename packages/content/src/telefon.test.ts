import { pw } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { lintInhalt } from './linter.ts';
import { antwortSatz, telefonTexte } from './telefon.ts';

const texte = telefonTexte();

describe('Texte des Telefonats', () => {
  it('halten die Textregeln; nur in der Rede darf dich jemand siezen', () => {
    for (const { pfad, text, rede } of texte) {
      const m = lintInhalt(text).filter((x) => !(rede && x === 'Sie-Anrede statt du'));
      expect(m, `${pfad}: ${text}`).toEqual([]);
      expect(text.length, pfad).toBeLessThanOrEqual(110);
    }
  });

  it('jeder Satz kommt nur bei einer Antwort vor, sonst wäre sie nicht zu unterscheiden', () => {
    const rede = texte.filter((t) => t.rede);
    const je = new Map<string, Set<string>>();
    for (const { pfad, text } of rede) {
      const [frage, code] = pfad.split('.');
      const k = `${frage}|${text}`;
      je.set(k, (je.get(k) ?? new Set()).add(code as string));
    }
    for (const [k, codes] of je) expect(codes.size, k).toBe(1);
  });

  it('jede Variante des Kerns hat einen eigenen Satz', () => {
    const n = pw('acq.telefon.varianten');
    const a = { frage: 'GRUND', code: 'FAMILIE' } as const;
    expect(new Set(Array.from({ length: n }, (_, i) => antwortSatz(a, 'MAKLER', i))).size).toBe(n);
  });
});
