import { offeneEntscheidungen, type WeiterModus } from '@immo/sim-core';
import { useRouterState } from '@tanstack/react-router';
import { CircleHelp } from 'lucide-react';
import { lazy, type ReactNode, Suspense, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { KrisenBanner } from '../komponenten/KrisenBanner.tsx';
import { MentorKarte } from '../komponenten/MentorKarte.tsx';
import { RueckgaengigToast } from '../komponenten/RueckgaengigToast.tsx';
import { useMentor } from '../mentor/useMentor.ts';
import { Coachmark } from '../onboarding/Coachmark.tsx';
import { abschlussHinweis } from '../seiten/jahresabschluss/ansicht.ts';
import { spielStore, useSpiel } from '../spiel/app.ts';
import { useRueckgaengig } from '../spiel/hooks.ts';
import { BEFEHL_AKTION } from '../spiel/texte.ts';
import { SpielHinweise, WeiterMeldungLeiste, WeiterMeldungZeile } from './SpielHinweise.tsx';
import { TabAbgleich } from './TabAbgleich.tsx';
import { mitWeiterSperre } from './weiterSperre.ts';
import { Zeitleiste, type ZeitleisteProps } from './Zeitleiste.tsx';

/** Nur mit Kapitel, Szenario oder Challenge. `maschine.ts` lädt es dann vor dem Spielstand, damit nichts nachrückt. */
const KapitelBanner = lazy(async () => ({
  default: (await import('../komponenten/KapitelBanner.tsx')).KapitelBanner,
}));
const MentorPanel = lazy(async () => ({
  default: (await import('../komponenten/MentorPanel.tsx')).MentorPanel,
}));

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
    // Im Rundgang und in den Unterlagen nimmt derselbe Knopf den Anstrich zurück; ein Hinweis nach jeder Stelle wäre lästig.
    else if (gewachsen && (r.letzter === 'stelleAnstreichen' || r.letzter === 'dokumentAnstreichen'))
      setZeige(null);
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

/** Stellen im Rahmen (`AppShell`), die erst mit dem Rechenkern gefüllt werden. */
export type Stelle =
  | 'zeitleiste'
  | 'mentorKnopf'
  | 'meldungen'
  | 'mentorPanel'
  | 'vorInhalt'
  | 'ende'
  | 'leiste';

export interface SpielTeileProps {
  stellen: Readonly<Partial<Record<Stelle, HTMLElement | null>>>;
  mentorOffen: boolean;
  setMentorOffen: (offen: boolean) => void;
}

/**
 * Alles im Rahmen, was den Spielstand oder den Rechenkern braucht: Zeitleiste, Meldungen, Banner, Mentor, Rückgängig. Der
 * Rahmen steht sofort, diese Datei kommt nach (P-03) und zeichnet per Portal in seine freien Stellen. So bleibt die Seite
 * darin stehen und verliert nichts, was du schon eingegeben hast.
 */
export default function SpielTeile({ stellen, mentorOffen, setMentorOffen }: SpielTeileProps) {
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
  const mentorKnopf = useRef<HTMLButtonElement>(null);
  const fakt = mentor.hinweis
    ? (mentor.aktiv.find((a) => a.thema === mentor.hinweis?.thema)?.fakt ?? null)
    : null;

  const an = (stelle: Stelle, inhalt: ReactNode) => {
    const ziel = stellen[stelle];
    return ziel ? createPortal(inhalt, ziel) : null;
  };

  return (
    <>
      {an('zeitleiste', <Zeitleiste {...zeit} />)}
      {an(
        'mentorKnopf',
        <button
          ref={mentorKnopf}
          type="button"
          aria-expanded={mentorOffen}
          aria-controls="mentor-panel"
          title={mentor.hinweis ? 'Mentor: ein Hinweis' : 'Mentor'}
          onClick={() => setMentorOffen(!mentorOffen)}
          className="relative flex size-11 items-center justify-center rounded-bedien text-muted hover:bg-raised hover:text-fg aria-expanded:text-primary"
        >
          <CircleHelp aria-hidden size={22} strokeWidth={1.75} />
          {mentor.hinweis ? (
            <span aria-hidden className="absolute top-2 right-2 size-2 rounded-full bg-primary" />
          ) : null}
          <span className="sr-only">{mentor.hinweis ? 'Mentor, ein Hinweis' : 'Mentor'}</span>
        </button>,
      )}
      {an(
        'meldungen',
        <>
          <div className="hidden mittel:block">
            <WeiterMeldungLeiste />
          </div>
          <TabAbgleich />
          <KrisenBanner />
          {stand?.meta.szenario || stand?.meta.challenge ? (
            <Suspense fallback={null}>
              <KapitelBanner />
            </Suspense>
          ) : null}
          <SpielHinweise />
        </>,
      )}
      {an(
        'mentorPanel',
        mentorOffen ? (
          <Suspense fallback={null}>
            <MentorPanel
              mentor={mentor}
              hilfestufe={stand?.einstellungen.hilfestufe ?? null}
              onClose={() => setMentorOffen(false)}
              ausloeser={mentorKnopf}
            />
          </Suspense>
        ) : null,
      )}
      {an(
        'vorInhalt',
        <>
          <Coachmark />
          <MentorKarte key={mentor.pfad} hinweis={mentor.hinweis} fakt={fakt} monat={mentor.monat} />
        </>,
      )}
      {an(
        'ende',
        toast ? (
          <>
            {toast}
            <div aria-hidden className="col-start-2 hidden h-20 mittel:block" />
          </>
        ) : null,
      )}
      {an(
        'leiste',
        <>
          {toast ? null : <WeiterMeldungZeile pfad={pfad} />}
          <div className="flex h-[47px] items-center px-4">
            <div className="w-full">
              <Zeitleiste {...zeit} kompakt />
            </div>
          </div>
        </>,
      )}
    </>
  );
}
