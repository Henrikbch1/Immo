/** Gemeinsame Klassen für Knöpfe und Textlinks (ADR 0012: Bedienelemente 6 px, Petrol = Handlung). */
export const knopfPrimaer =
  'inline-flex min-h-11 items-center justify-center rounded-bedien bg-primary px-5 font-medium text-on-primary no-underline ' +
  'hover:bg-primary/90 aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

export const knopfUmriss =
  'inline-flex min-h-11 items-center justify-center rounded-bedien border border-border-control bg-raised px-4 font-medium text-primary no-underline ' +
  'hover:border-primary aria-disabled:cursor-not-allowed aria-disabled:opacity-50';

export const knopfKritisch =
  'inline-flex min-h-11 items-center justify-center rounded-bedien bg-critical px-5 font-medium text-on-primary no-underline hover:bg-critical/90';

export const textLink = 'text-primary underline hover:no-underline';
