import { ChevronsLeft, ChevronsRight } from 'lucide-react';
import { type ReactNode, type RefObject, useCallback, useEffect, useId, useRef, useState } from 'react';

/** Wo noch Spalten verborgen sind; `null`, solange die Tabelle ganz in den Bereich passt. */
export type Ueberlauf = null | 'rechts' | 'links' | 'beide';

/** Liest den Überlauf aus den Maßen des Bereichs (1 px Toleranz gegen Rundung beim Zoomen). */
export function ueberlaufVon(m: { scrollLeft: number; scrollWidth: number; clientWidth: number }): Ueberlauf {
  if (m.scrollWidth - m.clientWidth <= 1) return null;
  const links = m.scrollLeft > 1;
  const rechts = m.scrollLeft + m.clientWidth < m.scrollWidth - 1;
  if (links && rechts) return 'beide';
  return links ? 'links' : 'rechts';
}

const HINWEIS: Record<Exclude<Ueberlauf, null>, string> = {
  rechts: 'Weitere Spalten rechts. Wische zur Seite oder nutze die Pfeiltasten.',
  links: 'Weitere Spalten links. Wische zur Seite oder nutze die Pfeiltasten.',
  beide: 'Weitere Spalten links und rechts. Wische zur Seite oder nutze die Pfeiltasten.',
};

/**
 * Waagerecht scrollbarer Bereich für breite Tabellen. Er ist per Tastatur erreichbar und benannt, damit
 * Pfeiltasten das Scrollen übernehmen können (WCAG 2.1.1, axe `scrollable-region-focusable`). Passt die Tabelle
 * nicht hinein, steht über ihr ein sichtbarer Hinweis, auf welcher Seite noch Spalten liegen (03 G4).
 */
export function Scrollbereich({ name, children }: { name: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const hinweisId = useId();
  const [ueberlauf, setUeberlauf] = useState<Ueberlauf>(null);

  const messen = useCallback(() => {
    const el = ref.current;
    if (el) setUeberlauf(ueberlaufVon(el));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    messen();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(messen);
    ro.observe(el);
    if (el.firstElementChild) ro.observe(el.firstElementChild);
    return () => ro.disconnect();
  }, [messen]);

  return (
    <div>
      {ueberlauf ? (
        <p id={hinweisId} className="mt-0 mb-1 flex items-center gap-1 text-sm text-muted">
          {ueberlauf !== 'rechts' ? <ChevronsLeft aria-hidden="true" className="size-4 shrink-0" /> : null}
          <span>{HINWEIS[ueberlauf]}</span>
          {ueberlauf !== 'links' ? <ChevronsRight aria-hidden="true" className="size-4 shrink-0" /> : null}
        </p>
      ) : null}
      <Bereich name={name} hinweisId={ueberlauf ? hinweisId : undefined} bereichRef={ref} onScroll={messen}>
        {children}
      </Bereich>
    </div>
  );
}

function Bereich({
  name,
  hinweisId,
  bereichRef,
  onScroll,
  children,
}: {
  name: string;
  hinweisId: string | undefined;
  bereichRef: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
  children: ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/useSemanticElements: `section` mit Name wäre ein Abschnitt, hier geht es um den Scrollbereich.
    <div
      ref={bereichRef}
      className="relative overflow-x-auto"
      // biome-ignore lint/a11y/noNoninteractiveTabindex: Der Bereich scrollt und muss den Fokus bekommen können.
      tabIndex={0}
      role="region"
      aria-label={name}
      aria-describedby={hinweisId}
      onScroll={onScroll}
    >
      {children}
    </div>
  );
}
