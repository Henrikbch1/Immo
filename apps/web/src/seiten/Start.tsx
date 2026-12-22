import { startMonat } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { Kalenderblatt } from '../komponenten/Kalenderblatt.tsx';
import { knopfUmriss, textLink } from '../komponenten/knopf.ts';
import { LernpfadKarte } from '../onboarding/LernpfadKarte.tsx';
import { BEREICHE, SPIEL_ID } from '../shell/navigation.ts';
import { euro, monatLang } from '../spiel/anzeige.ts';
import { useSpiel } from '../spiel/app.ts';
import { liesMerkzettel, merkzettelAus } from '../spiel/merkzettel.ts';
import { PROFIL_TEXTE } from '../spiel/profilTexte.ts';

const knopfGross =
  'inline-flex min-h-12 items-center rounded-bedien bg-primary px-6 text-lg font-medium text-on-primary no-underline hover:bg-primary/90';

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
    to: '/rechner/rechtsform',
    titel: 'Privat oder GmbH',
    text: 'Derselbe Überschuss privat, in einer GmbH und unter einer Holding versteuert.',
  },
  {
    to: '/rechner/neubau-afa',
    titel: 'Neubau-AfA',
    text: 'Degressive Abschreibung und Sonder-AfA für eine neue Mietwohnung, Jahr für Jahr.',
  },
  {
    to: '/regionen',
    titel: 'Regionen',
    text: 'Karte aller Kreise mit Bevölkerungsdichte, Mietrecht und Realsteuern.',
  },
] as const;

const zeile =
  'grid gap-x-6 gap-y-0.5 border-b border-border-decor py-3 text-fg no-underline hover:bg-surface erweitert:grid-cols-[12rem_minmax(0,1fr)] erweitert:items-baseline';

/** S-01 Startbildschirm (ADR 0012): Kalenderblatt, eine klare Aussage, ein Knopf; darunter das Register. */
export function Start() {
  const { stand, ladezustand } = useSpiel();
  // Bis der Stand geladen ist, steht hier, was der Merkzettel vom letzten Mal weiß.
  const spiel = stand ? merkzettelAus(stand) : ladezustand === 'laedt' ? liesMerkzettel() : null;
  return (
    <div className="max-w-5xl">
      <section
        aria-labelledby="start-titel"
        className="flex flex-col gap-8 erweitert:flex-row erweitert:items-start erweitert:gap-12"
      >
        <div className="pt-1">
          <Kalenderblatt monat={spiel ? spiel.monat : startMonat()} groesse="gross" />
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
          {spiel ? (
            <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
              <div>
                <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={knopfGross}>
                  Weiterspielen
                </Link>
                <p className="mt-2 mb-0 text-sm text-muted">
                  {PROFIL_TEXTE[spiel.profilId].name}, {monatLang(spiel.monat)}, Kontostand{' '}
                  <span className="tabular">{euro(spiel.giroCent, true)}</span>
                </p>
              </div>
              <Link to="/neu" className={`${knopfUmriss} self-start`}>
                Neues Spiel starten
              </Link>
            </div>
          ) : (
            <Link to="/neu" className={`${knopfGross} mt-8`}>
              Neues Spiel starten
            </Link>
          )}
        </div>
      </section>

      <LernpfadKarte />

      <p className="mt-8 mb-0">
        <Link to="/spielstaende" className={textLink}>
          Spielstände verwalten
        </Link>
        <span className="text-muted">: speichern, laden, exportieren und importieren.</span>
      </p>

      <section aria-labelledby="bereiche" className="mt-14">
        <h2 id="bereiche" className="mt-0 mb-2 text-2xl">
          Bereiche
        </h2>
        <ul className="m-0 list-none border-t border-border-decor p-0">
          {BEREICHE.map((b) => (
            <li key={b.id}>
              <Link to={`/spiel/$spielId/${b.pfad}`} params={{ spielId: SPIEL_ID }} className={zeile}>
                <span className="font-medium">{b.titel}</span>
                <span className="text-muted">{b.beschreibung}</span>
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
