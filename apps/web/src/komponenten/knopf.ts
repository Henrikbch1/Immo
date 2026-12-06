/**
 * Gemeinsame Klassen für Knöpfe und Textlinks (ADR 0012: Bedienelemente 6 px, Petrol = Handlung). Gesperrte Knöpfe
 * werden grau mit gedämpftem Text statt durchscheinend, damit der Text in beiden Themen lesbar bleibt (Kontrast 4,5:1).
 */
export const knopfPrimaer =
  'inline-flex min-h-11 items-center justify-center rounded-bedien bg-primary px-5 font-medium text-on-primary no-underline ' +
  'hover:bg-primary/90 aria-disabled:cursor-not-allowed aria-disabled:border aria-disabled:border-border-control ' +
  'aria-disabled:bg-surface aria-disabled:text-muted aria-disabled:hover:bg-surface';

export const knopfUmriss =
  'inline-flex min-h-11 items-center justify-center rounded-bedien border border-border-control bg-raised px-4 font-medium text-primary no-underline ' +
  'hover:border-primary aria-disabled:cursor-not-allowed aria-disabled:bg-surface aria-disabled:text-muted ' +
  'aria-disabled:hover:border-border-control';

export const knopfKritisch =
  'inline-flex min-h-11 items-center justify-center rounded-bedien bg-critical px-5 font-medium text-on-primary no-underline hover:bg-critical/90';

export const textLink = 'text-primary underline hover:no-underline';

/** Textlink außerhalb von Fließtext (Brotkrume, Tabelle, Fußzeile): mindestens 24 px hoch (WCAG 2.2, SC 2.5.8). */
export const textLinkZiel = `${textLink} inline-flex min-h-6 items-center`;
