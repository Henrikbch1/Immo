import { Link } from '@tanstack/react-router';
import type { Bereich } from '../shell/navigation.ts';

const werkzeug =
  'grid gap-0.5 border-b border-border-decor py-3 text-fg no-underline hover:bg-surface erweitert:grid-cols-[14rem_minmax(0,1fr)] erweitert:gap-x-6';

/** Leerzustand (K-18) für Bereiche ohne Inhalt, mit Sprint-Hinweis statt angedeuteter Funktion (03 §8). */
export function Platzhalter({ bereich }: { bereich: Bereich }) {
  return (
    <div className="max-w-2xl">
      <h1 className="mt-0 text-3xl">{bereich.titel}</h1>
      <div className="mt-6 rounded-blatt border border-dashed border-border-control p-6">
        <p className="m-0 text-lg font-medium">Noch leer</p>
        <p className="mt-1 mb-0 text-muted">{bereich.beschreibung}</p>
        <p className="mt-1 text-muted">Dieser Bereich bekommt erste Inhalte ab Sprint {bereich.ab}.</p>
        <Link to="/" className="text-primary underline hover:no-underline">
          Zur Startseite
        </Link>
      </div>
      {bereich.id === 'markt' ? (
        <section aria-labelledby="werkzeuge" className="mt-10">
          <h2 id="werkzeuge" className="mt-0 mb-2 text-xl">
            Schon nutzbar
          </h2>
          <div className="border-t border-border-decor">
            <Link to="/rechner/kalkulator" className={werkzeug}>
              <span className="font-medium">Bierdeckel &amp; Kalkulator</span>
              <span className="text-muted">Eine Wohnung durchrechnen, mit Rechenweg zu jeder Zahl</span>
            </Link>
          </div>
        </section>
      ) : null}
      {bereich.id === 'finanzen' ? (
        <section aria-labelledby="werkzeuge" className="mt-10">
          <h2 id="werkzeuge" className="mt-0 mb-2 text-xl">
            Schon nutzbar
          </h2>
          <div className="border-t border-border-decor">
            <Link to="/rechner/darlehen" className={werkzeug}>
              <span className="font-medium">Darlehensrechner</span>
              <span className="text-muted">Rate, Tilgungsplan, Restschuld und Sondertilgung</span>
            </Link>
          </div>
        </section>
      ) : null}
    </div>
  );
}
