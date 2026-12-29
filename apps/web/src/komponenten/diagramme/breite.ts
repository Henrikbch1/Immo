import { useCallback, useRef, useState } from 'react';

/**
 * Breite der Zeichenfläche eines Diagramms. Gemessen wird schon beim Einhängen, vor dem ersten Bild: So springt das Diagramm
 * nicht erst von einer angenommenen auf die echte Breite. Danach folgt es jeder Größenänderung.
 */
export function useBreite(mindestens: number, angenommen = 640) {
  const [breite, setBreite] = useState(angenommen);
  const element = useRef<HTMLDivElement | null>(null);
  const huelle = useCallback(
    (el: HTMLDivElement | null) => {
      element.current = el;
      if (!el) return;
      const setze = (px: number) => px > 0 && setBreite(Math.max(mindestens, px));
      setze(el.clientWidth);
      if (typeof ResizeObserver === 'undefined') return;
      const ro = new ResizeObserver(([e]) => e && setze(e.contentRect.width));
      ro.observe(el);
      return () => {
        element.current = null;
        ro.disconnect();
      };
    },
    [mindestens],
  );
  return { huelle, element, breite };
}
