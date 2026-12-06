import type { ReactNode } from 'react';

/**
 * Waagerecht scrollbarer Bereich für breite Tabellen. Er ist per Tastatur erreichbar und benannt, damit
 * Pfeiltasten das Scrollen übernehmen können (WCAG 2.1.1, axe `scrollable-region-focusable`).
 */
export function Scrollbereich({ name, children }: { name: string; children: ReactNode }) {
  return (
    // biome-ignore lint/a11y/noNoninteractiveTabindex: Der Bereich scrollt und muss den Fokus bekommen können.
    // biome-ignore lint/a11y/useSemanticElements: `section` mit Name wäre ein Abschnitt, hier geht es um den Scrollbereich.
    <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={name}>
      {children}
    </div>
  );
}
