import { monthIndex } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { Kalenderblatt } from '../komponenten/Kalenderblatt.tsx';
import { BEREICHE, DEMO_SPIEL_ID } from '../shell/navigation.ts';

/** Startmonat jedes neuen Spiels (Spielbeginn laut Plan: November 2026). */
const STARTMONAT = monthIndex(2026, 11);

const WERKZEUGE = [
  {
    to: '/rechner/darlehen',
    titel: 'Darlehensrechner',
    text: 'Rate, Tilgungsplan, Restschuld nach der Zinsbindung und Sondertilgung.',
  },
  {
    to: '/rechner/kalkulator',
    titel: 'Bierdeckel & Kalkulator',
    text: 'Eine Wohnung durchrechnen: Kaufnebenkosten je Bundesland, Rendite, Cashflow.',
  },
  {
    to: '/regionen',
    titel: 'Regionen',
    text: 'Karte aller Kreise mit Bevölkerungsdichte, Mietrecht und Realsteuern.',
  },
] as const;

const zeile =
  'grid gap-x-6 gap-y-0.5 border-b border-border-decor py-3 text-fg no-underline hover:bg-surface erweitert:grid-cols-[12rem_minmax(0,1fr)_auto] erweitert:items-baseline';

/** S-01 Startbildschirm (ADR 0012): Kalenderblatt, eine klare Aussage, ein Knopf; darunter das Register. */
export function Start() {
  return (
    <div className="max-w-5xl">
      <section
        aria-labelledby="start-titel"
        className="flex flex-col gap-8 erweitert:flex-row erweitert:items-start erweitert:gap-12"
      >
        <div className="pt-1">
          <Kalenderblatt monat={STARTMONAT} groesse="gross" />
        </div>
        <div className="max-w-[36rem]">
          <h1 id="start-titel" className="m-0 text-3xl text-balance erweitert:text-4xl">
            Deine erste Wohnung, Monat für Monat.
          </h1>
          <p className="mt-4 mb-0 text-lg text-muted">
            Du suchst ein Objekt, rechnest es durch, finanzierst und kaufst. Danach läuft die Zeit: Miete
            kommt herein, die Rate geht ab, einmal im Jahr wird abgerechnet. Regeln und Regionaldaten sind
            echt, und jede Zahl lässt sich erklären.
          </p>
          <Link
            to="/spiel/$spielId/cockpit"
            params={{ spielId: DEMO_SPIEL_ID }}
            className="mt-8 inline-flex min-h-12 items-center rounded-bedien bg-primary px-6 text-lg font-medium text-on-primary no-underline hover:bg-primary/90"
          >
            Neues Spiel starten
          </Link>
        </div>
      </section>

      <section aria-labelledby="bereiche" className="mt-14">
        <h2 id="bereiche" className="mt-0 mb-2 text-2xl">
          Bereiche
        </h2>
        <ul className="m-0 list-none border-t border-border-decor p-0">
          {BEREICHE.map((b) => (
            <li key={b.id}>
              <Link to={`/spiel/$spielId/${b.pfad}`} params={{ spielId: DEMO_SPIEL_ID }} className={zeile}>
                <span className="font-medium">{b.titel}</span>
                <span className="text-muted">{b.beschreibung}</span>
                <span className="text-sm text-muted">ab Sprint {b.ab}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <section aria-labelledby="werkzeuge" className="mt-12">
        <h2 id="werkzeuge" className="mt-0 mb-2 text-2xl">
          Ohne Spiel nutzbar
        </h2>
        <ul className="m-0 list-none border-t border-border-decor p-0">
          {WERKZEUGE.map((w) => (
            <li key={w.to}>
              <Link to={w.to} className={zeile}>
                <span className="font-medium">{w.titel}</span>
                <span className="text-muted">{w.text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
