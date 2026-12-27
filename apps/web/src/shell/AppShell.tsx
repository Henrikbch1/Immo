import { offeneEntscheidungen } from '@immo/sim-core';
import { Link, Outlet } from '@tanstack/react-router';
import { CircleAlert } from 'lucide-react';
import { type ComponentType, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { knopfUmriss } from '../komponenten/knopf.ts';
import { Signet } from '../komponenten/Signet.tsx';
import { useSpiel } from '../spiel/app.ts';
import { Fusszeile } from './Fusszeile.tsx';
import { Menue } from './Menue.tsx';
import { BEREICHE, SPIEL_ID } from './navigation.ts';
import { PwaHinweis } from './PwaHinweis.tsx';
import type { SpielTeileProps, Stelle } from './SpielTeile.tsx';

/** Kommt mit dem Rechenkern nach. Lässt es sich nicht laden, meldet das der Rahmen (`KernFehlt`). */
const SpielTeile = lazy(
  (): Promise<{ default: ComponentType<SpielTeileProps> }> =>
    import('./SpielTeile.tsx').catch(() => ({ default: () => null })),
);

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

/** Ziel eines Bereichs in der Navigation; die Akademie (Z20) liegt außerhalb des Spiels unter `/akademie`. */
const bereichsZiel = (b: { id: string; pfad: string }) =>
  (b.id === 'akademie' ? '/akademie' : `/spiel/$spielId/${b.pfad}`) as never;

/** App-Shell (03 §1.2, ADR 0012): Register ≥ 600 px (Rail bis 1199 px), Tab-Leiste und Zeitleiste unten < 600 px. */
export function AppShell() {
  const spielId = SPIEL_ID;
  const { stand, ladezustand, ladefehler } = useSpiel();
  const offen = stand ? offeneEntscheidungen(stand).length : 0;
  const [mentorOffen, setMentorOffen] = useState(false);
  const stellen = useRef<Partial<Record<Stelle, HTMLElement | null>>>({});
  const stelle = (name: Stelle) => (el: HTMLElement | null) => {
    stellen.current[name] = el;
  };
  // Portale brauchen die fertigen Stellen im Dokument.
  const [steht, setSteht] = useState(false);
  useEffect(() => setSteht(true), []);

  return (
    <div
      className={`flex min-h-dvh flex-col bg-page text-fg ${mentorOffen ? 'mittel:pr-[22rem]' : ''} print:block mittel:grid mittel:grid-cols-[88px_minmax(0,1fr)] mittel:grid-rows-[auto_auto_1fr_auto] gross:grid-cols-[224px_minmax(0,1fr)]`}
    >
      {/* biome-ignore lint/a11y/useValidAnchor: Sprunglink; der Klick setzt nur den Fokus, damit die Hash-Route bleibt. */}
      <a
        href="#inhalt"
        // Hash-History: ein echter Sprung zu „#inhalt“ würde die Route ersetzen. Nur den Fokus setzen.
        onClick={(e) => {
          e.preventDefault();
          document.getElementById('inhalt')?.focus();
        }}
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-bedien focus:bg-primary focus:p-3 focus:text-on-primary"
      >
        Zum Inhalt springen
      </a>

      <header className="sticky top-0 z-20 col-span-2 flex print:hidden h-14 items-center gap-3 bg-page pr-2 pl-4 mittel:h-[76px] mittel:pr-6 mittel:pl-0 gross:pr-8">
        <Link
          to="/"
          className="flex items-center gap-2 text-fg no-underline mittel:w-[88px] mittel:justify-center gross:w-[224px] gross:justify-start gross:pl-[29px]"
          aria-label="Immo, Startseite"
        >
          <Signet groesse={26} />
          <span className="font-display text-xl font-semibold mittel:hidden gross:inline">Immo</span>
        </Link>
        <div className="ml-auto flex items-center gap-2 mittel:gap-4">
          <div ref={stelle('zeitleiste')} className="hidden mittel:block" />
          <div ref={stelle('mentorKnopf')} className="size-11" />
          <Menue spielId={spielId} />
        </div>
      </header>

      <div className="col-start-2 px-4 pb-3 print:hidden mittel:px-0 mittel:pr-6 gross:pr-8">
        <p role="note" className="m-0 text-sm text-muted">
          Lernspiel, keine Anlage-, Steuer- oder Rechtsberatung. Werte vereinfacht, teils geschätzt.{' '}
          <Link to="/quellen" className="text-muted underline hover:text-fg">
            Datenquellen &amp; Lizenzen
          </Link>
        </p>
        <PwaHinweis />
        {ladefehler === 'PROGRAMM' ? <KernFehlt /> : null}
        <div ref={stelle('meldungen')} />
      </div>

      <div ref={stelle('mentorPanel')} className="contents" />

      <nav
        aria-label="Hauptnavigation"
        className="sticky top-[76px] col-start-1 row-start-3 hidden flex-col self-start pt-6 pl-2 mittel:flex print:hidden gross:pl-3"
      >
        {BEREICHE.map((b) => (
          <Link
            key={b.id}
            to={bereichsZiel(b)}
            params={{ spielId } as never}
            className={`${register} flex-col justify-center gap-1 px-1 py-2 text-xs gross:flex-row gross:justify-start gross:gap-3 gross:px-4 gross:text-base ${b.id === 'akademie' ? 'mt-6' : ''}`}
          >
            <b.icon aria-hidden size={20} strokeWidth={1.75} className="shrink-0" />
            <span className="gross:hidden">
              {b.kurz}
              <Zaehler bereich={b.id} offen={offen} />
            </span>
            <span className="hidden gross:inline">
              {b.titel}
              <Zaehler bereich={b.id} offen={offen} />
            </span>
          </Link>
        ))}
      </nav>

      <main
        id="inhalt"
        tabIndex={-1}
        // Solange der Stand lädt, füllt das Blatt den Bildschirm: Sonst rutschte die Fußzeile hoch und gleich wieder weg.
        className={`col-start-2 row-start-3 min-w-0 max-w-[1280px] flex-1 border-y border-border-decor bg-raised px-4 py-6 shadow-kante mittel:mr-6 mittel:rounded-blatt mittel:border mittel:px-8 mittel:py-8 gross:mr-8 gross:px-12 gross:py-10 print:m-0 print:max-w-none print:border-0 print:bg-transparent print:p-0 print:shadow-none${ladezustand === 'laedt' ? ' min-h-dvh' : ''}`}
      >
        <div ref={stelle('vorInhalt')} className="print:hidden" />
        <Outlet />
      </main>

      <Fusszeile />
      {/* Platz unter dem Seitenende: auf dem Handy für die Leiste (104 px) und die Zeile darüber, sonst für den Hinweis. */}
      <div aria-hidden className="print:hidden h-[calc(149px+env(safe-area-inset-bottom))] mittel:hidden" />
      <div ref={stelle('ende')} className="contents" />

      <div className="fixed inset-x-0 bottom-0 z-20 print:hidden border-t border-border-decor bg-page pb-[env(safe-area-inset-bottom)] mittel:hidden">
        <div ref={stelle('leiste')} className="min-h-[47px]" />
        <nav aria-label="Hauptnavigation" className="grid h-14 grid-cols-5 border-t border-border-decor">
          {BEREICHE.filter((b) => !b.nurMenueMobil).map((b) => (
            <Link key={b.id} to={bereichsZiel(b)} params={{ spielId } as never} className={tab}>
              <b.icon aria-hidden size={20} strokeWidth={1.75} />
              <span>
                {b.kurz}
                <Zaehler bereich={b.id} offen={offen} />
              </span>
            </Link>
          ))}
        </nav>
      </div>
      {steht ? (
        <Suspense fallback={null}>
          <SpielTeile stellen={stellen.current} mentorOffen={mentorOffen} setMentorOffen={setMentorOffen} />
        </Suspense>
      ) : null}
    </div>
  );
}

/** Der Rechenkern kam nicht an, etwa ohne Netz beim ersten Besuch. Der gespeicherte Stand ist davon nicht betroffen. */
function KernFehlt() {
  return (
    <div
      role="alert"
      className="mt-2 flex flex-wrap items-start gap-3 border-l-3 border-critical bg-critical-tint p-3"
    >
      <CircleAlert aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-critical" />
      <div className="min-w-0 flex-1">
        <p className="m-0 font-medium">Das Spiel ließ sich nicht laden</p>
        <p className="m-0 mt-1 text-sm">
          Ein Teil von Immo kam nicht an, vielleicht fehlt gerade das Netz. Dein Spielstand auf diesem Gerät
          ist unberührt. Lade die Seite neu, sobald du wieder verbunden bist.
        </p>
        <button type="button" className={`${knopfUmriss} mt-2`} onClick={() => location.reload()}>
          Neu laden
        </button>
      </div>
    </div>
  );
}

/** Offene Entscheidungen am Posteingang: schlichte Zahl in Klammern, keine Pille (Nutzer-Feedback 29.11.2026). */
function Zaehler({ bereich, offen }: { bereich: string; offen: number }) {
  if (bereich !== 'post' || offen === 0) return null;
  return (
    <>
      {' '}
      <span className="tabular">({offen})</span>
      <span className="sr-only">{offen === 1 ? ' offene Entscheidung' : ' offene Entscheidungen'}</span>
    </>
  );
}
