/**
 * Abstand eines Elements vom Seitenanfang, für `scrollMargin` virtualisierter Listen, die mit der Seite scrollen.
 * Einmal messen reicht nicht: Hinweise, Meldungen oder Schriften darüber verschieben die Liste später.
 * Deshalb neu messen, sobald sich die Größe der Seite oder des Fensters ändert.
 */
import { type RefObject, useLayoutEffect, useState } from 'react';

export interface VersatzUmgebung {
  scrollY: () => number;
  /** Ruft `bei` nach jeder Layoutänderung; liefert die Abmeldung. */
  beobachte: (bei: () => void) => () => void;
}

function browserUmgebung(): VersatzUmgebung {
  return {
    scrollY: () => window.scrollY,
    beobachte(bei) {
      const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(bei);
      ro?.observe(document.body);
      window.addEventListener('resize', bei);
      return () => {
        ro?.disconnect();
        window.removeEventListener('resize', bei);
      };
    },
  };
}

/** Misst sofort und nach jeder Layoutänderung; meldet nur geänderte Werte. Liefert die Abmeldung. */
export function beobachteSeitenversatz(
  el: Pick<Element, 'getBoundingClientRect'>,
  setze: (px: number) => void,
  umgebung: VersatzUmgebung = browserUmgebung(),
): () => void {
  let zuletzt: number | null = null;
  const miss = () => {
    const px = el.getBoundingClientRect().top + umgebung.scrollY();
    if (px === zuletzt) return;
    zuletzt = px;
    setze(px);
  };
  miss();
  return umgebung.beobachte(miss);
}

/** React-Hook: aktueller Seitenversatz des Elements hinter `ref`. */
export function useSeitenversatz(ref: RefObject<Element | null>): number {
  const [versatz, setVersatz] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    return beobachteSeitenversatz(el, setVersatz);
  }, [ref]);
  return versatz;
}
