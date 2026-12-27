import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { textLinkZiel } from '../../komponenten/knopf.ts';

/** Kopf jeder Übung: Weg zurück zur Akademie, Titel, ein Satz zur Aufgabe und der Stand der letzten Antworten. */
export function UebungsRahmen({
  titel,
  text,
  stand,
  fuss,
  children,
}: {
  titel: string;
  text: ReactNode;
  stand?: string;
  fuss?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="max-w-4xl">
      <nav aria-label="Brotkrume" className="mb-2 text-sm">
        <Link to="/akademie" className={textLinkZiel}>
          Akademie
        </Link>
      </nav>
      <h1 className="mt-0 mb-1 text-3xl">{titel}</h1>
      <p className="mt-0 max-w-prose text-lg text-muted">{text}</p>
      {stand === undefined ? null : (
        <p aria-live="polite" className="mt-2 mb-0 min-h-6">
          {stand}
        </p>
      )}
      {children}
      {fuss ? <p className="mt-6 max-w-prose text-sm text-muted">{fuss}</p> : null}
    </div>
  );
}

/** Verweis auf eine Lektion im Fließtext. */
export function LektionLink({ id, titel }: { id: string; titel: string }) {
  return (
    <Link to="/lektion/$id" params={{ id }} className="text-primary underline hover:no-underline">
      {titel}
    </Link>
  );
}
