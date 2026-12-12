import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { krisenBanner } from '../seiten/krise/ansicht.ts';
import { SPIEL_ID } from '../shell/navigation.ts';
import { useSpiel } from '../spiel/app.ts';
import { knopfUmriss } from './knopf.ts';

/**
 * Krisen-Banner (03 O-08): ab Stufe 2 sichtbar. Er lässt sich einklappen, aber nicht wegklicken. Ab Stufe 3 meldet
 * ihn die Live-Region dringend, vorher höflich.
 */
export function KrisenBanner() {
  const { stand } = useSpiel();
  const [zu, setZu] = useState(false);
  const b = stand ? krisenBanner(stand) : null;
  if (!b) return null;
  return (
    <section
      aria-label="Krise"
      className="border-b border-critical bg-surface px-4 py-2"
      role={b.stufeNr >= 3 ? 'alert' : 'status'}
    >
      <div className="flex flex-wrap items-center gap-3">
        <p className="m-0 font-medium">
          {b.stufeNr <= 4 ? `Stufe ${b.stufeNr} von 4: ` : ''}
          {b.titel}
        </p>
        <Link to="/spiel/$spielId/krise" params={{ spielId: SPIEL_ID } as never} className={knopfUmriss}>
          Zur Krise
        </Link>
        <button type="button" className={knopfUmriss} aria-expanded={!zu} onClick={() => setZu(!zu)}>
          {zu ? 'Mehr zeigen' : 'Einklappen'}
        </button>
      </div>
      {zu ? null : <p className="mt-1 mb-0 max-w-prose">{b.text}</p>}
    </section>
  );
}
