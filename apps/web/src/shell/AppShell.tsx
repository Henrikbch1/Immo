import { Link, Outlet, useParams } from '@tanstack/react-router';
import { Signet } from '../komponenten/Signet.tsx';
import { Fusszeile } from './Fusszeile.tsx';
import { Menue } from './Menue.tsx';
import { BEREICHE, DEMO_SPIEL_ID } from './navigation.ts';
import { PwaHinweis } from './PwaHinweis.tsx';
import { Zeitleiste, type ZeitleisteProps } from './Zeitleiste.tsx';

/**
 * Register (ADR 0012): Einträge liegen auf dem Papier. Der aktive Eintrag ist ein weißer Reiter mit
 * Petrol-Kante links, der 1 px über die Blattkante greift und so nahtlos ins Inhaltsblatt übergeht.
 */
const register =
  'relative -mr-px flex min-h-11 items-center gap-3 rounded-l-blatt border-y border-l-3 border-transparent text-muted no-underline ' +
  'hover:text-fg data-[status=active]:z-10 data-[status=active]:border-y-border-decor data-[status=active]:border-l-primary ' +
  'data-[status=active]:bg-raised data-[status=active]:font-medium data-[status=active]:text-fg';

/** Tab-Leiste unten (< 600 px): aktiver Tab mit Petrol-Strich oben und kräftigerem Text. */
const tab =
  'flex flex-col items-center justify-center gap-0.5 border-t-2 border-transparent text-xs text-muted no-underline ' +
  'hover:text-fg data-[status=active]:border-primary data-[status=active]:font-medium data-[status=active]:text-fg';

/** Solange kein Spielzustand verdrahtet ist: leeres Kalenderblatt, „Neues Spiel“. */
const OHNE_SPIEL: ZeitleisteProps = { monat: null, kontostandCent: null, offeneEntscheidungen: 0 };

/** App-Shell (03 §1.2, ADR 0012): Register ≥ 600 px (Rail bis 1199 px), Tab-Leiste und Zeitleiste unten < 600 px. */
export function AppShell() {
  const params = useParams({ strict: false }) as { spielId?: string };
  const spielId = params.spielId ?? DEMO_SPIEL_ID;
  const zeit = OHNE_SPIEL;

  return (
    <div className="flex min-h-dvh flex-col bg-page text-fg mittel:grid mittel:grid-cols-[88px_minmax(0,1fr)] mittel:grid-rows-[auto_auto_1fr_auto] gross:grid-cols-[224px_minmax(0,1fr)]">
      <a
        href="#inhalt"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-bedien focus:bg-primary focus:p-3 focus:text-on-primary"
      >
        Zum Inhalt springen
      </a>

      <header className="sticky top-0 z-20 col-span-2 flex h-14 items-center gap-3 bg-page pr-2 pl-4 mittel:h-[76px] mittel:pr-6 mittel:pl-0 gross:pr-8">
        <Link
          to="/"
          className="flex items-center gap-2 text-fg no-underline mittel:w-[88px] mittel:justify-center gross:w-[224px] gross:justify-start gross:pl-[29px]"
          aria-label="Immo, Startseite"
        >
          <Signet groesse={26} />
          <span className="font-display text-xl font-semibold mittel:hidden gross:inline">Immo</span>
        </Link>
        <div className="ml-auto flex items-center gap-2 mittel:gap-4">
          <div className="hidden mittel:block">
            <Zeitleiste {...zeit} />
          </div>
          <Menue spielId={spielId} />
        </div>
      </header>

      <div className="col-start-2 px-4 pb-3 mittel:px-0 mittel:pr-6 gross:pr-8">
        <p role="note" className="m-0 text-sm text-muted">
          Lernspiel, keine Anlage-, Steuer- oder Rechtsberatung. Werte vereinfacht, teils geschätzt.{' '}
          <Link to="/quellen" className="text-muted underline hover:text-fg">
            Datenquellen &amp; Lizenzen
          </Link>
        </p>
        <PwaHinweis />
      </div>

      <nav
        aria-label="Hauptnavigation"
        className="sticky top-[76px] col-start-1 row-start-3 hidden flex-col self-start pt-6 pl-2 mittel:flex gross:pl-3"
      >
        {BEREICHE.map((b) => (
          <Link
            key={b.id}
            to={`/spiel/$spielId/${b.pfad}`}
            params={{ spielId }}
            className={`${register} flex-col justify-center gap-1 px-1 py-2 text-xs gross:flex-row gross:justify-start gross:gap-3 gross:px-4 gross:text-base ${b.id === 'akademie' ? 'mt-6' : ''}`}
          >
            <b.icon aria-hidden size={20} strokeWidth={1.75} className="shrink-0" />
            <span className="gross:hidden">{b.kurz}</span>
            <span className="hidden gross:inline">{b.titel}</span>
          </Link>
        ))}
      </nav>

      <main
        id="inhalt"
        tabIndex={-1}
        className="col-start-2 row-start-3 min-w-0 max-w-[1280px] flex-1 border-y border-border-decor bg-raised px-4 py-6 shadow-kante mittel:mr-6 mittel:rounded-blatt mittel:border mittel:px-8 mittel:py-8 gross:mr-8 gross:px-12 gross:py-10"
      >
        <Outlet />
      </main>

      <Fusszeile />
      {/* Platzhalter für die feste Leiste unten auf kompakten Breiten */}
      <div aria-hidden className="h-[calc(104px+env(safe-area-inset-bottom))] mittel:hidden" />

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border-decor bg-page pb-[env(safe-area-inset-bottom)] mittel:hidden">
        <div className="flex h-[47px] items-center px-4">
          <div className="w-full">
            <Zeitleiste {...zeit} kompakt />
          </div>
        </div>
        <nav aria-label="Hauptnavigation" className="grid h-14 grid-cols-5 border-t border-border-decor">
          {BEREICHE.filter((b) => !b.nurMenueMobil).map((b) => (
            <Link key={b.id} to={`/spiel/$spielId/${b.pfad}`} params={{ spielId }} className={tab}>
              <b.icon aria-hidden size={20} strokeWidth={1.75} />
              <span>{b.kurz}</span>
            </Link>
          ))}
        </nav>
      </div>
    </div>
  );
}
