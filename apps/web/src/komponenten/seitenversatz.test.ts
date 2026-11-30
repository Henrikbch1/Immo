import { describe, expect, it } from 'vitest';
import { beobachteSeitenversatz, type VersatzUmgebung } from './seitenversatz.ts';

function umgebung() {
  let rueckruf: (() => void) | null = null;
  let scroll = 0;
  const u: VersatzUmgebung = {
    scrollY: () => scroll,
    beobachte(bei) {
      rueckruf = bei;
      return () => {
        rueckruf = null;
      };
    },
  };
  return {
    u,
    layoutAendert: () => rueckruf?.(),
    scrolle: (px: number) => {
      scroll = px;
    },
    aktiv: () => rueckruf !== null,
  };
}

describe('Seitenversatz für die virtuelle Liste im Posteingang', () => {
  it('misst nach einer Layoutänderung über der Liste neu, nicht nur einmal', () => {
    let top = 120;
    const el = { getBoundingClientRect: () => ({ top }) as DOMRect };
    const werte: number[] = [];
    const e = umgebung();
    const ab = beobachteSeitenversatz(el, (px) => werte.push(px), e.u);
    expect(werte).toEqual([120]);
    // Ein Hinweis erscheint über der Liste: sie rutscht 64 px nach unten.
    top = 184;
    e.layoutAendert();
    expect(werte).toEqual([120, 184]);
    // Gescrollt: top sinkt, scrollY steigt, der Versatz bleibt gleich, also keine neue Meldung.
    top = 84;
    e.scrolle(100);
    e.layoutAendert();
    expect(werte).toEqual([120, 184]);
    ab();
    expect(e.aktiv()).toBe(false);
  });
});
