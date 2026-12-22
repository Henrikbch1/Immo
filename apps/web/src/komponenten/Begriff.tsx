import { begriffPerId } from '@immo/content';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useId, useState } from 'react';

/**
 * Fachbegriff im Text als Link ins Glossar (03 S-34, Z20 T2). Gepunktete Unterstreichung unterscheidet ihn von
 * Handlungslinks. Auf Hover und Fokus erscheint die Kurzdefinition als Karteikarte darunter: bleibt beim Darüberfahren
 * stehen, Esc schließt sie (WCAG 1.4.13). Die Karte hängt im Link-Bereich, damit der Mauszeiger auf sie wechseln kann. Ohne Kinder steht das Glossar-Wort im Text.
 * Der senkrechte Innenabstand vergrößert nur die Berührfläche, die Zeile bleibt gleich hoch.
 */
export function Begriff({ id, children }: { id: string; children?: ReactNode }) {
  const b = begriffPerId(id);
  const tipId = useId();
  // Fokus öffnet, Esc schließt bis zum nächsten Fokus; Hover zeigt die Karte über CSS (group-hover).
  const [zustand, setZustand] = useState<'zu' | 'fokus' | 'geschlossen'>('zu');
  if (!b) return <>{children}</>;
  return (
    <span className="group relative inline">
      <Link
        to="/glossar/$begriff"
        params={{ begriff: b.id }}
        aria-describedby={tipId}
        onFocus={() => setZustand('fokus')}
        onBlur={() => setZustand('zu')}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setZustand('geschlossen');
        }}
        className="py-1 text-inherit underline decoration-primary decoration-dotted decoration-2 underline-offset-4 hover:text-primary"
      >
        {children ?? b.wort}
      </Link>
      <span
        id={tipId}
        role="tooltip"
        data-zustand={zustand}
        className={`${zustand === 'fokus' ? 'block' : zustand === 'geschlossen' ? 'hidden' : 'hidden group-hover:block'} absolute top-full left-0 z-30 mt-1 w-72 max-w-[80vw] rounded-bedien border border-border-decor border-l-4 border-l-primary bg-raised p-3 text-left text-sm font-normal text-fg shadow-sm`}
      >
        <span className="block font-display text-base font-semibold">{b.wort}</span>
        <span className="mt-1 block text-muted">{b.kurz}</span>
      </span>
    </span>
  );
}
