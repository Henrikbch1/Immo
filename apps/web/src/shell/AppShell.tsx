import { offeneEntscheidungen, type WeiterModus } from '@immo/sim-core';
import { Link, Outlet, useRouterState } from '@tanstack/react-router';
import { CircleHelp } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { KapitelBanner } from '../komponenten/KapitelBanner.tsx';
import { KrisenBanner } from '../komponenten/KrisenBanner.tsx';
import { MentorKarte } from '../komponenten/MentorKarte.tsx';
import { MentorPanel } from '../komponenten/MentorPanel.tsx';
import { RueckgaengigToast } from '../komponenten/RueckgaengigToast.tsx';
import { Signet } from '../komponenten/Signet.tsx';
import { useMentor } from '../mentor/useMentor.ts';
import { Coachmark } from '../onboarding/Coachmark.tsx';
import { abschlussHinweis } from '../seiten/jahresabschluss/ansicht.ts';
import { spielStore, useSpiel } from '../spiel/app.ts';
import { useRueckgaengig } from '../spiel/hooks.ts';
import { BEFEHL_AKTION } from '../spiel/texte.ts';
import { Fusszeile } from './Fusszeile.tsx';
import { Menue } from './Menue.tsx';
import { BEREICHE, SPIEL_ID } from './navigation.ts';
import { PwaHinweis } from './PwaHinweis.tsx';
import { SpielHinweise, WeiterMeldungLeiste, WeiterMeldungZeile } from './SpielHinweise.tsx';
import { TabAbgleich } from './TabAbgleich.tsx';
import { mitWeiterSperre } from './weiterSperre.ts';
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

/** Ziel eines Bereichs in der Navigation; die Akademie (Z20) liegt außerhalb des Spiels unter `/akademie`. */
const bereichsZiel = (b: { id: string; pfad: string }) =>
  (b.id === 'akademie' ? '/akademie' : `/spiel/$spielId/${b.pfad}`) as never;

/** Ohne Spiel: leeres Kalenderblatt, „Neues Spiel“. */
const OHNE_SPIEL: ZeitleisteProps = { monat: null, kontostandCent: null, offeneEntscheidungen: 0 };

const weiterBis = (modus: WeiterModus) => spielStore.weiter(modus);
/** Knopf und Tastenkürzel teilen sich die Sperre gegen den Doppelklick (U-11). */
const weiterEinMonat = mitWeiterSperre(() => spielStore.weiter({ typ: 'MONAT' }));

/** Strg+Enter = Weiter (03 §1.4), nicht während der Fokus in einem Eingabefeld liegt. */
function useWeiterTaste(aktiv: boolean) {
  useEffect(() => {
    if (!aktiv) return;
    const beiTaste = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      const ziel = e.target as HTMLElement | null;
      if (ziel?.closest('input, textarea, select, [contenteditable="true"]')) return;
      e.preventDefault();
      // Gehaltene Tasten wiederholen sich; ein Monat je Tastendruck.
      if (!e.repeat) weiterEinMonat({ zeit: e.timeStamp, detail: 0 });
    };
    document.addEventListener('keydown', beiTaste);
    return () => document.removeEventListener('keydown', beiTaste);
  }, [aktiv]);
}

/** Strg+Z = letzten umkehrbaren Befehl des Monats zurücknehmen (03 §3.4), nicht in Eingabefeldern. */
function useRueckgaengigTaste(aktiv: boolean) {
  useEffect(() => {
    if (!aktiv) return;
    const beiTaste = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'z' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) return;
      const ziel = e.target as HTMLElement | null;
      if (ziel?.closest('input, textarea, select, [contenteditable="true"]')) return;
      if (spielStore.rueckgaengig()) e.preventDefault();
    };
    document.addEventListener('keydown', beiTaste);
    return () => document.removeEventListener('keydown', beiTaste);
  }, [aktiv]);
}

/** Führt ein Befehl gleich auf seine Folgeseite, bleibt die Bestätigung dort stehen; ein späterer Wechsel blendet sie aus. */
const TOAST_FOLGESEITE_MS = 1000;

/**
 * Bestätigung mit „Rückgängig“ nach jedem neuen umkehrbaren Befehl (O-07). Nach einem Undo erscheint kein Hinweis, nach
 * einem Seitenwechsel verschwindet er (U-08); zurücknehmen geht dann weiter über die Zeitleiste.
 */
function useRueckgaengigHinweis(pfad: string) {
  const r = useRueckgaengig();
  const [zeige, setZeige] = useState<{ nr: number; text: string } | null>(null);
  const vorher = useRef(r.befehlNr);
  const seit = useRef(0);
  useEffect(() => {
    const gewachsen = r.befehlNr > vorher.current;
    vorher.current = r.befehlNr;
    if (!r.moeglich || !r.letzter) setZeige(null);
    else if (gewachsen) {
      seit.current = performance.now();
      setZeige({ nr: r.befehlNr, text: BEFEHL_AKTION[r.letzter].tat });
    }
  }, [r.befehlNr, r.moeglich, r.letzter]);
  useEffect(() => {
    if (performance.now() - seit.current > TOAST_FOLGESEITE_MS) setZeige(null);
  }, [pfad]);
  if (!zeige || !r.moeglich) return null;
  return (
    <RueckgaengigToast
      key={zeige.nr}
      text={zeige.text}
      onRueckgaengig={() => {
        r.ausfuehren();
        setZeige(null);
      }}
      onSchliessen={() => setZeige(null)}
    />
  );
}

/** App-Shell (03 §1.2, ADR 0012): Register ≥ 600 px (Rail bis 1199 px), Tab-Leiste und Zeitleiste unten < 600 px. */
export function AppShell() {
  const spielId = SPIEL_ID;
  const { stand } = useSpiel();
  const offen = stand ? offeneEntscheidungen(stand).length : 0;
  const rueck = useRueckgaengig();
  const zeit: ZeitleisteProps = stand
    ? {
        monat: stand.uhr.monat,
        kontostandCent: stand.konten.giroCent,
        apFrei: stand.zeit.apFrei,
        offeneEntscheidungen: offen,
        abschluss: abschlussHinweis(stand),
        onWeiter: weiterEinMonat,
        onWeiterBis: weiterBis,
        ...(rueck.moeglich && rueck.letzter
          ? { rueckgaengig: { aktion: BEFEHL_AKTION[rueck.letzter].knopf, onClick: rueck.ausfuehren } }
          : {}),
      }
    : OHNE_SPIEL;
  useWeiterTaste(stand !== null);
  useRueckgaengigTaste(stand !== null);
  const pfad = useRouterState({ select: (s) => s.location.pathname });
  const toast = useRueckgaengigHinweis(pfad);
  const mentor = useMentor();
  const [mentorOffen, setMentorOffen] = useState(false);
  const mentorKnopf = useRef<HTMLButtonElement>(null);
  const fakt = mentor.hinweis
    ? (mentor.aktiv.find((a) => a.thema === mentor.hinweis?.thema)?.fakt ?? null)
    : null;

  return (
    <div
      className={`flex min-h-dvh flex-col bg-page text-fg ${mentorOffen ? 'mittel:pr-[22rem]' : ''} mittel:grid mittel:grid-cols-[88px_minmax(0,1fr)] mittel:grid-rows-[auto_auto_1fr_auto] gross:grid-cols-[224px_minmax(0,1fr)]`}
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
          <button
            ref={mentorKnopf}
            type="button"
            aria-expanded={mentorOffen}
            aria-controls="mentor-panel"
            title={mentor.hinweis ? 'Mentor: ein Hinweis' : 'Mentor'}
            onClick={() => setMentorOffen((o) => !o)}
            className="relative flex size-11 items-center justify-center rounded-bedien text-muted hover:bg-raised hover:text-fg aria-expanded:text-primary"
          >
            <CircleHelp aria-hidden size={22} strokeWidth={1.75} />
            {mentor.hinweis ? (
              <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-primary" />
            ) : null}
            <span className="sr-only">{mentor.hinweis ? 'Mentor, ein Hinweis' : 'Mentor'}</span>
          </button>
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
        <div className="hidden mittel:block">
          <WeiterMeldungLeiste />
        </div>
        <TabAbgleich />
        <KrisenBanner />
        <KapitelBanner />
        <SpielHinweise />
      </div>

      {mentorOffen ? (
        <MentorPanel
          mentor={mentor}
          hilfestufe={stand?.einstellungen.hilfestufe ?? null}
          onClose={() => setMentorOffen(false)}
          ausloeser={mentorKnopf}
        />
      ) : null}

      <nav
        aria-label="Hauptnavigation"
        className="sticky top-[76px] col-start-1 row-start-3 hidden flex-col self-start pt-6 pl-2 mittel:flex gross:pl-3"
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
        className="col-start-2 row-start-3 min-w-0 max-w-[1280px] flex-1 border-y border-border-decor bg-raised px-4 py-6 shadow-kante mittel:mr-6 mittel:rounded-blatt mittel:border mittel:px-8 mittel:py-8 gross:mr-8 gross:px-12 gross:py-10"
      >
        <Coachmark />
        <MentorKarte key={mentor.pfad} hinweis={mentor.hinweis} fakt={fakt} monat={mentor.monat} />
        <Outlet />
      </main>

      <Fusszeile />
      {toast}
      {/* Platz unter dem Seitenende: auf dem Handy für die Leiste (104 px) und die Zeile darüber, sonst für den Hinweis. */}
      <div aria-hidden className="h-[calc(149px+env(safe-area-inset-bottom))] mittel:hidden" />
      {toast ? <div aria-hidden className="col-start-2 hidden h-20 mittel:block" /> : null}

      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border-decor bg-page pb-[env(safe-area-inset-bottom)] mittel:hidden">
        {toast ? null : <WeiterMeldungZeile pfad={pfad} />}
        <div className="flex h-[47px] items-center px-4">
          <div className="w-full">
            <Zeitleiste {...zeit} kompakt />
          </div>
        </div>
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
