import { monatsbericht, monatsSchluessel, type NachrichtCode, plusMonate } from '@immo/sim-core';
import { Link, useNavigate } from '@tanstack/react-router';
import { CircleAlert, Info, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { NachrichtLink } from '../komponenten/NachrichtLink.tsx';
import { spielStore, useSpiel } from '../spiel/app.ts';
import { LADEFEHLER_TEXTE, LOESCHFEHLER_TEXT, weiterMeldungKurz, weiterMeldungText } from '../spiel/texte.ts';
import { SPIEL_ID } from './navigation.ts';

/**
 * Auffälligkeiten, für die sich der Bericht bei „bei Auffälligkeiten“ von selbst öffnet: Ereignisse, mit denen du
 * nicht rechnest. Antworten in einem laufenden Vorgang (Bank, Verkäufer, Notar, Übergabe) erwartest du auf der Seite
 * des Vorgangs; dafür bleibt es bei der Meldung mit Link, damit dich der Bericht nicht aus dem Ablauf reißt.
 */
const UNERWARTET: ReadonlySet<NachrichtCode> = new Set<NachrichtCode>([
  'MIETE_FEHLT',
  'KONTO_NEGATIV',
  'DEAL_VERLOREN',
  'ZUSAGE_LAEUFT_AB',
  'KRISE_STUFE',
  'KRISE_BANK',
  'KRISE_ENDE',
]);

const knopfUmriss =
  'inline-flex min-h-11 items-center rounded-bedien border border-border-control bg-raised px-4 font-medium text-fg hover:border-primary';

/**
 * Sichtbare Meldung nach „Weiter“ (mehrere Monate oder Stopp). Angesagt wird sie einmal über die
 * Live-Region in `SpielHinweise`, deshalb ist diese Leiste selbst keine Live-Region.
 */
export function WeiterMeldungLeiste() {
  const { meldung } = useSpiel();
  if (!meldung) return null;
  const { text, sichtbar } = weiterMeldungText(meldung);
  // Ruhige Monate (und die Einstellung „nie“) zeigen nur diese Meldung mit Link zum Bericht (03 §1.6, S-07).
  const berichtLink = meldung.simulierteMonate > 0;
  if (!sichtbar && !berichtLink) return null;
  const berichtMonat = monatsSchluessel(plusMonate(meldung.monat, -1));
  return (
    <div className="mt-2 flex items-start gap-2 border-l-3 border-info bg-info-tint py-2 pr-1 pl-3 text-sm text-fg">
      <Info aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-info" />
      <p className="m-0 flex-1 py-0.5">
        {text}
        {meldung.entscheidungId ? (
          <>
            {' '}
            <NachrichtLink
              nachrichtId={meldung.entscheidungId}
              className="inline-flex min-h-6 items-center font-medium text-primary underline hover:no-underline"
              onClick={() => spielStore.meldungSchliessen()}
            >
              Zur Entscheidung
            </NachrichtLink>
          </>
        ) : null}
        {berichtLink ? (
          <>
            {' '}
            <Link
              to="/spiel/$spielId/bericht"
              params={{ spielId: SPIEL_ID }}
              search={{ monat: berichtMonat }}
              className="inline-flex min-h-6 items-center font-medium text-primary underline hover:no-underline"
              onClick={() => spielStore.meldungSchliessen()}
            >
              Bericht ansehen
            </Link>
          </>
        ) : null}
      </p>
      <button
        type="button"
        onClick={() => spielStore.meldungSchliessen()}
        className="flex size-8 shrink-0 items-center justify-center rounded-bedien text-muted hover:bg-raised hover:text-fg"
      >
        <X aria-hidden size={16} />
        <span className="sr-only">Meldung schließen</span>
      </button>
    </div>
  );
}

/**
 * Meldung nach „Weiter“ auf dem Handy: eine Zeile über der Zeitleiste, die beim Seitenwechsel verschwindet (U-03). Der volle
 * Satz wird angesagt; Kontostand und Monat stehen ohnehin direkt darunter.
 */
export function WeiterMeldungZeile({ pfad }: { pfad: string }) {
  const { meldung } = useSpiel();
  const [seite, setSeite] = useState({ nr: meldung?.nr, pfad });
  if (seite.nr !== meldung?.nr) setSeite({ nr: meldung?.nr, pfad });
  if (!meldung || (seite.nr === meldung.nr && seite.pfad !== pfad)) return null;
  const klasse =
    'inline-flex min-h-11 shrink-0 items-center font-medium text-primary underline hover:no-underline';
  return (
    <div className="flex items-center gap-2 border-l-3 border-info bg-info-tint pr-1 pl-3 text-sm text-fg">
      <p className="m-0 min-w-0 truncate">{weiterMeldungKurz(meldung)}</p>
      {meldung.entscheidungId ? (
        <NachrichtLink
          nachrichtId={meldung.entscheidungId}
          className={klasse}
          onClick={() => spielStore.meldungSchliessen()}
        >
          Zur Entscheidung
        </NachrichtLink>
      ) : meldung.simulierteMonate > 0 ? (
        <Link
          to="/spiel/$spielId/bericht"
          params={{ spielId: SPIEL_ID }}
          search={{ monat: monatsSchluessel(plusMonate(meldung.monat, -1)) }}
          className={klasse}
          onClick={() => spielStore.meldungSchliessen()}
        >
          Bericht ansehen
        </Link>
      ) : null}
      <button
        type="button"
        onClick={() => spielStore.meldungSchliessen()}
        className="ml-auto flex size-11 shrink-0 items-center justify-center rounded-bedien text-muted hover:bg-raised hover:text-fg"
      >
        <X aria-hidden size={16} />
        <span className="sr-only">Meldung schließen</span>
      </button>
    </div>
  );
}

/** Live-Region für „Weiter“ sowie Lade- und Speicherfehler, einmal in der Shell. */
export function SpielHinweise() {
  const { meldung, ladezustand, ladefehler, speicherstatus, speicherfehler, loeschfehler, stand } =
    useSpiel();
  const navigate = useNavigate();
  const ansage = meldung ? weiterMeldungText(meldung).text : '';
  const verhalten = stand?.einstellungen.monatsbericht;

  // „immer“: der Bericht öffnet sich nach jedem „Weiter“; „bei Auffälligkeiten“ (Standard) nur bei unerwarteten
  // Ereignissen im letzten Monat (`UNERWARTET`); sonst und bei „nie“ bleibt es bei der Meldung mit Link.
  const nr = meldung?.nr;
  const berichtMonat = meldung ? monatsSchluessel(plusMonate(meldung.monat, -1)) : null;
  const gestoppt = meldung?.simulierteMonate === 0;
  useEffect(() => {
    if (nr === undefined || gestoppt || !berichtMonat || !meldung || !stand) return;
    if (verhalten === 'NIE') return;
    if (verhalten !== 'IMMER') {
      const b = monatsbericht(stand, plusMonate(meldung.monat, -1));
      if (!b.auffaellig.some((n) => UNERWARTET.has(n.code))) return;
    }
    void navigate({
      to: '/spiel/$spielId/bericht',
      params: { spielId: SPIEL_ID },
      search: { monat: berichtMonat },
    });
  }, [nr]);

  return (
    <>
      <p role="status" aria-live="polite" className="sr-only">
        {ansage}
      </p>
      {ladezustand === 'fehler' && ladefehler && ladefehler !== 'PROGRAMM' ? (
        <div
          role="alert"
          className="mt-2 flex flex-wrap items-start gap-3 border-l-3 border-critical bg-critical-tint p-3"
        >
          <CircleAlert aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-critical" />
          <div className="min-w-0 flex-1">
            <p className="m-0 font-medium">Spielstand nicht geladen</p>
            <p className="m-0 mt-1 text-sm">
              {LADEFEHLER_TEXTE[ladefehler]} Du kannst den gespeicherten Stand löschen und ein neues Spiel
              beginnen.
            </p>
            <button
              type="button"
              className={`${knopfUmriss} mt-2`}
              onClick={async () => {
                // Scheitert das Löschen, zeigt `loeschfehler` den Grund; neu beginnen geht trotzdem.
                await spielStore.loesche();
                await navigate({ to: '/neu' });
              }}
            >
              Gespeicherten Stand löschen und neu beginnen
            </button>
          </div>
        </div>
      ) : null}
      {loeschfehler ? (
        <div
          role="alert"
          className="mt-2 flex flex-wrap items-start gap-3 border-l-3 border-critical bg-critical-tint p-3"
        >
          <CircleAlert aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-critical" />
          <div className="min-w-0 flex-1">
            <p className="m-0 font-medium">Nicht gelöscht</p>
            <p className="m-0 mt-1 text-sm">
              {LOESCHFEHLER_TEXT} Meldung des Browsers: {loeschfehler}
            </p>
            {stand ? null : (
              <button
                type="button"
                className={`${knopfUmriss} mt-2`}
                onClick={() => void navigate({ to: '/neu' })}
              >
                Neues Spiel beginnen
              </button>
            )}
          </div>
        </div>
      ) : null}
      {speicherstatus === 'fehler' ? (
        <div
          role="alert"
          className="mt-2 flex flex-wrap items-start gap-3 border-l-3 border-critical bg-critical-tint p-3"
        >
          <CircleAlert aria-hidden size={20} strokeWidth={1.75} className="mt-0.5 shrink-0 text-critical" />
          <div className="min-w-0 flex-1">
            <p className="m-0 font-medium">Nicht gespeichert</p>
            <p className="m-0 mt-1 text-sm">
              Dein Spiel läuft weiter, ist aber auf diesem Gerät nicht gesichert. Lädst du die Seite neu,
              fehlt der letzte Stand. Meldung des Browsers: {speicherfehler}
            </p>
            <button
              type="button"
              className={`${knopfUmriss} mt-2`}
              onClick={() => spielStore.speichereErneut()}
            >
              Erneut speichern
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
