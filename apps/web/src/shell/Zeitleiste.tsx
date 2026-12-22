import { jahrVon, type MonthIndex, monthIndex, pw, type WeiterModus } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { ChevronDown, Undo2 } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { Kalenderblatt } from '../komponenten/Kalenderblatt.tsx';
import { anzahlMonate, anzahlMonaten, euro, monatLang, offenText } from '../spiel/texte.ts';
import { SPIEL_ID } from './navigation.ts';
import type { Klick } from './weiterSperre.ts';

/** Stabile Schnittstelle der Zeitleiste; der Spielzustand wird von außen hineingereicht. */
export interface ZeitleisteProps {
  /** Aktueller Spielmonat; `null` = kein Spiel geladen. */
  monat: MonthIndex | null;
  /** Kontostand in Cent; `null` blendet den Kontostand aus. */
  kontostandCent: number | null;
  /** Freie Aktionspunkte im Monat (Spielmechanik, 02 §2.7); `null` blendet sie aus. */
  apFrei?: number | null;
  /** Anzahl offener Entscheidungen im Posteingang. */
  offeneEntscheidungen: number;
  /** Jahresabschluss, der auf dich wartet: Jahr und Kurztext („3 Pflichten offen“). Hält „Weiter“ nicht an. */
  abschluss?: { jahr: number; text: string } | null;
  /** Schaltet einen Monat weiter; der Klick entscheidet über die Sperre gegen Doppelklicks. Fehlt der Handler, ist „Weiter“ nicht bedienbar. */
  onWeiter?: (klick: Klick) => void;
  /** Mehrere Monate am Stück (Menü „Weiter bis …“). */
  onWeiterBis?: (modus: WeiterModus) => void;
  /** Letzter umkehrbarer Befehl des Monats; ohne Angabe gibt es keinen Rückgängig-Knopf (Z7 T6, 03 §3.4). */
  rueckgaengig?: { aktion: string; onClick: () => void };
  /** Während der Monat gerechnet wird. */
  beschaeftigt?: boolean;
  /** Kleine Darstellung für die Leiste unten auf schmalen Bildschirmen. */
  kompakt?: boolean;
}

const knopf =
  'inline-flex min-h-11 items-center justify-center bg-primary font-medium text-on-primary no-underline ' +
  'hover:bg-primary/90 aria-disabled:cursor-not-allowed aria-disabled:bg-surface aria-disabled:text-muted aria-busy:cursor-progress aria-busy:opacity-70';

/** Ohne Spiel ruhiger: Umriss statt Fläche, damit der Startknopf der Seite die eine Hauptaktion bleibt. */
const knopfNeben =
  'inline-flex min-h-11 items-center justify-center rounded-bedien border border-border-control bg-raised px-4 font-medium text-primary no-underline hover:border-primary';

/** Ziel für „Bis Jahresende“: der Januar danach, der Dezember wird also noch abgeschlossen. */
export function jahresendeZiel(monat: MonthIndex): MonthIndex {
  return monthIndex(jahrVon(monat) + 1, 1);
}

/** Zeitleiste (K-02, 03 §1.4, ADR 0012): Kalenderblatt, Kontostand, offene Entscheidungen und „Weiter“. */
export function Zeitleiste({
  monat,
  kontostandCent,
  apFrei = null,
  offeneEntscheidungen,
  abschluss = null,
  onWeiter,
  onWeiterBis,
  rueckgaengig,
  beschaeftigt = false,
  kompakt = false,
}: ZeitleisteProps) {
  const offenId = useId();

  if (monat === null) {
    return (
      <div className="flex items-center gap-3">
        <Kalenderblatt monat={null} groesse={kompakt ? 'klein' : 'normal'} />
        <Link to="/neu" className={knopfNeben}>
          Neues Spiel
        </Link>
      </div>
    );
  }

  const bedienbar = Boolean(onWeiter) && !beschaeftigt;

  return (
    <div className={`flex items-center ${kompakt ? 'gap-2 min-[400px]:gap-3' : 'gap-4'}`}>
      <Kalenderblatt monat={monat} groesse={kompakt ? 'klein' : 'normal'} animiereWechsel />
      {kontostandCent === null ? null : (
        <p className="m-0 flex flex-col leading-tight">
          <span className={kompakt && apFrei !== null ? 'sr-only' : 'text-xs text-muted'}>Kontostand</span>
          <span
            className={`tabular font-display font-semibold whitespace-nowrap ${kompakt ? 'text-base min-[360px]:text-lg' : 'text-xl'} ${kontostandCent < 0 ? 'text-critical' : ''}`}
          >
            {euro(kontostandCent, true)}
          </span>
          {kompakt && apFrei !== null ? (
            <span className="text-xs whitespace-nowrap text-muted">
              <span aria-hidden>{apFrei === 0 ? 'keine Punkte frei' : `${apFrei} Punkte frei`}</span>
              <span className="sr-only">
                Aktionspunkte: {apFrei === 0 ? '0 frei, Engpass' : `${apFrei} frei`}
              </span>
            </span>
          ) : null}
        </p>
      )}
      {apFrei === null || kompakt ? null : (
        <p className="m-0 flex flex-col leading-tight">
          <span className="text-xs text-muted">Aktionspunkte</span>
          <span className="tabular font-display text-xl font-semibold whitespace-nowrap">
            {apFrei === 0 ? '0 frei, Engpass' : `${apFrei} frei`}
          </span>
        </p>
      )}
      {offeneEntscheidungen > 0 ? (
        <Link
          id={offenId}
          to="/spiel/$spielId/post"
          params={{ spielId: SPIEL_ID }}
          className={`text-sm text-primary underline hover:no-underline ${kompakt ? 'sr-only focus:not-sr-only' : 'hidden erweitert:inline'}`}
        >
          {offenText(offeneEntscheidungen)}
        </Link>
      ) : null}
      {abschluss ? (
        <Link
          to="/spiel/$spielId/jahresabschluss"
          params={{ spielId: SPIEL_ID }}
          search={{ jahr: abschluss.jahr } as never}
          className={`text-sm text-primary underline hover:no-underline ${kompakt ? 'sr-only focus:not-sr-only' : 'hidden erweitert:inline'}`}
        >
          {abschluss.text}
        </Link>
      ) : null}
      {rueckgaengig ? (
        <button
          type="button"
          onClick={rueckgaengig.onClick}
          aria-keyshortcuts="Control+Z"
          title={`Rückgängig: ${rueckgaengig.aktion} (Strg+Z)`}
          className={`ml-auto inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-bedien px-2 text-sm font-medium text-primary hover:underline ${kompakt ? '-mr-2' : ''}`}
        >
          <Undo2 aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />
          <span className={kompakt ? 'sr-only' : 'max-w-44 truncate'}>Rückgängig: {rueckgaengig.aktion}</span>
        </button>
      ) : null}
      <div className={rueckgaengig ? 'flex' : 'ml-auto flex'}>
        <button
          type="button"
          onClick={bedienbar ? (e) => onWeiter?.({ zeit: e.timeStamp, detail: e.detail }) : undefined}
          aria-disabled={bedienbar ? undefined : true}
          aria-busy={beschaeftigt || undefined}
          aria-describedby={offeneEntscheidungen > 0 ? offenId : undefined}
          aria-keyshortcuts="Control+Enter"
          title="Weiter zum nächsten Monat (Strg+Enter)"
          className={`${knopf} ${onWeiterBis ? 'rounded-l-bedien' : 'rounded-bedien'} ${kompakt ? 'px-3' : 'px-4'}`}
        >
          Weiter
          <span className="sr-only"> zum nächsten Monat</span>
        </button>
        {onWeiterBis ? (
          <WeiterBisMenue monat={monat} kompakt={kompakt} bedienbar={bedienbar} onWeiterBis={onWeiterBis} />
        ) : null}
      </div>
    </div>
  );
}

function WeiterBisMenue({
  monat,
  kompakt,
  bedienbar,
  onWeiterBis,
}: {
  monat: MonthIndex;
  kompakt: boolean;
  bedienbar: boolean;
  onWeiterBis: (modus: WeiterModus) => void;
}) {
  const [offen, setOffen] = useState(false);
  const id = useId();
  const knopfRef = useRef<HTMLButtonElement>(null);
  const flaeche = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!offen) return;
    flaeche.current?.querySelector('button')?.focus();
    const beiTaste = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOffen(false);
        knopfRef.current?.focus();
      }
    };
    const beiKlick = (e: MouseEvent) => {
      const ziel = e.target as Node;
      if (!flaeche.current?.contains(ziel) && !knopfRef.current?.contains(ziel)) setOffen(false);
    };
    document.addEventListener('keydown', beiTaste);
    document.addEventListener('mousedown', beiKlick);
    return () => {
      document.removeEventListener('keydown', beiTaste);
      document.removeEventListener('mousedown', beiKlick);
    };
  }, [offen]);

  const ziel = jahresendeZiel(monat);
  const limit = pw('spiel.weiter.bisEreignisLimit');
  const waehle = (modus: WeiterModus) => {
    setOffen(false);
    knopfRef.current?.focus();
    onWeiterBis(modus);
  };
  const eintrag =
    'block w-full rounded-bedien px-3 py-2 text-left text-fg hover:bg-surface focus-visible:bg-surface';

  return (
    <div className="relative">
      <button
        ref={knopfRef}
        type="button"
        aria-expanded={offen}
        aria-controls={id}
        aria-disabled={bedienbar ? undefined : true}
        onClick={bedienbar ? () => setOffen((o) => !o) : undefined}
        className={`${knopf} rounded-r-bedien border-l border-on-primary/40 px-2`}
      >
        <ChevronDown aria-hidden size={18} strokeWidth={2} />
        <span className="sr-only">Weiter bis …</span>
      </button>
      {offen ? (
        <div
          ref={flaeche}
          id={id}
          className={`absolute right-0 z-30 w-72 rounded-blatt border border-border-decor bg-raised p-2 shadow-schwebend ${kompakt ? 'bottom-full mb-2' : 'mt-2'}`}
        >
          <p className="m-0 px-3 pt-1 pb-2 text-sm font-medium text-muted">Weiter bis …</p>
          <button type="button" className={eintrag} onClick={() => waehle({ typ: 'BIS_EREIGNIS' })}>
            <span className="block font-medium">Bis zum nächsten Ereignis</span>
            <span className="block text-sm text-muted">
              Hält bei jeder Entscheidung an, spätestens nach {anzahlMonaten(limit)}.
            </span>
          </button>
          <button type="button" className={eintrag} onClick={() => waehle({ typ: 'BIS_DATUM', ziel })}>
            <span className="block font-medium">Bis Jahresende</span>
            <span className="block text-sm text-muted">
              {anzahlMonate(ziel - monat)}, danach steht der Kalender auf {monatLang(ziel)}.
            </span>
          </button>
        </div>
      ) : null}
    </div>
  );
}
