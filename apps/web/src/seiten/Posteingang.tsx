import type { Fehler, Nachricht, Spielstand } from '@immo/sim-core';
import { formatEuro } from '@immo/ui';
import { Link, useNavigate, useParams, useSearch } from '@tanstack/react-router';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import {
  ChevronLeft,
  CircleAlert,
  CircleCheck,
  CircleX,
  type LucideIcon,
  Mail,
  MailOpen,
} from 'lucide-react';
import { type KeyboardEvent, useEffect, useId, useRef, useState } from 'react';
import { KontoZeile } from '../komponenten/KontoZeile.tsx';
import { knopfPrimaer, knopfUmriss, textLink } from '../komponenten/knopf.ts';
import { NachrichtLink } from '../komponenten/NachrichtLink.tsx';
import { useSeitenversatz } from '../komponenten/seitenversatz.ts';
import { SPIEL_ID } from '../shell/navigation.ts';
import { spielStore, useSpiel } from '../spiel/app.ts';
import {
  anzahlJeFilter,
  nachrichten,
  POST_FILTER,
  type PostFilter,
  zeilenMitMonaten,
} from '../spiel/auswertung.ts';
import { type AbschlussAnzeige, alsNeu, useAbschlussAnzeige } from '../spiel/postAnzeige.ts';
import {
  euro,
  euroMitVorzeichen,
  FEHLER_TEXTE,
  monatKurz,
  monatLang,
  NACHRICHT_TEXTE,
  optionText,
  statusText,
} from '../spiel/texte.ts';
import { OhneSpiel } from './Cockpit.tsx';
import { AnnahmePruefschritt } from './finanzierung/AnnahmePruefschritt.tsx';

const REITER: Record<PostFilter, string> = {
  offen: 'Zu entscheiden',
  info: 'Info',
  erledigt: 'Erledigt',
  verpasst: 'Verpasst',
};

const LEER: Record<PostFilter, string> = {
  offen: 'Keine offenen Entscheidungen. Du kannst den Monat abschließen.',
  info: 'Keine Nachrichten.',
  erledigt: 'Noch nichts entschieden.',
  verpasst: 'Noch nichts verpasst.',
};

function statusIcon(n: Nachricht, neu = !n.gelesen): { Icon: LucideIcon; farbe: string } {
  switch (n.status) {
    case 'OFFEN':
      return { Icon: CircleAlert, farbe: 'text-warning' };
    case 'ENTSCHIEDEN':
      return { Icon: CircleCheck, farbe: 'text-positive' };
    case 'VERFALLEN':
      return { Icon: CircleX, farbe: 'text-critical' };
    case 'INFO':
      return neu ? { Icon: Mail, farbe: 'text-info' } : { Icon: MailOpen, farbe: 'text-subtle' };
  }
}

/** S-08 Posteingang und S-09 Nachricht (03 §2): Liste mit Reitern, ab 840 px mit Detail daneben. */
export function Posteingang() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Posteingang" laedt={ladezustand === 'laedt'} />;
  return <PosteingangMitSpiel stand={stand} />;
}

function PosteingangMitSpiel({ stand }: { stand: Spielstand }) {
  const { nachrichtId } = useParams({ strict: false }) as { nachrichtId?: string };
  const suche = useSearch({ strict: false }) as { filter?: PostFilter };
  const anzahl = anzahlJeFilter(stand, useAbschlussAnzeige());
  const filter: PostFilter = suche.filter ?? (anzahl.offen > 0 ? 'offen' : 'info');
  const offen = nachrichtId !== undefined;

  return (
    <div className="max-w-6xl">
      <h1 className={`mt-0 text-3xl ${offen ? 'hidden erweitert:block' : ''}`}>Posteingang</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 erweitert:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
        <div className={offen ? 'hidden erweitert:block' : ''}>
          <Liste stand={stand} filter={filter} anzahl={anzahl} aktivId={nachrichtId} />
        </div>
        <div className={offen ? '' : 'hidden erweitert:block'}>
          <div className="erweitert:sticky erweitert:top-[96px]">
            {nachrichtId ? (
              <Detail key={nachrichtId} stand={stand} id={nachrichtId} filter={filter} />
            ) : (
              <p className="m-0 border-t border-border-decor pt-3 text-muted">
                Wähle links eine Nachricht, um sie zu lesen.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function Liste({
  stand,
  filter,
  anzahl,
  aktivId,
}: {
  stand: Spielstand;
  filter: PostFilter;
  anzahl: Record<PostFilter, number>;
  aktivId: string | undefined;
}) {
  const navigate = useNavigate();
  const panelId = useId();
  const reiterRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  const waehle = (f: PostFilter, fokus = false) => {
    void navigate({ to: '.', search: { filter: f }, replace: true });
    if (fokus) reiterRefs.current[f]?.focus();
  };
  const beiTaste = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = POST_FILTER.indexOf(filter);
    const n = POST_FILTER.length;
    const ziel =
      e.key === 'ArrowRight'
        ? POST_FILTER[(i + 1) % n]
        : e.key === 'ArrowLeft'
          ? POST_FILTER[(i - 1 + n) % n]
          : e.key === 'Home'
            ? POST_FILTER[0]
            : e.key === 'End'
              ? POST_FILTER[n - 1]
              : undefined;
    if (!ziel) return;
    e.preventDefault();
    waehle(ziel, true);
  };

  const anzeige = useAbschlussAnzeige();
  const liste = nachrichten(stand, filter, anzeige);

  return (
    <section aria-label="Nachrichten">
      <div
        role="tablist"
        aria-label="Filter"
        onKeyDown={beiTaste}
        className="flex flex-wrap border-b border-border-decor"
      >
        {POST_FILTER.map((f) => {
          const aktiv = f === filter;
          return (
            <button
              key={f}
              ref={(el) => {
                reiterRefs.current[f] = el;
              }}
              type="button"
              role="tab"
              id={`${panelId}-${f}`}
              aria-selected={aktiv}
              aria-controls={panelId}
              tabIndex={aktiv ? 0 : -1}
              onClick={() => waehle(f)}
              className={`-mb-px min-h-11 shrink-0 rounded-t-blatt border-x border-t-2 px-3 text-sm whitespace-nowrap ${
                aktiv
                  ? 'border-x-border-decor border-t-primary bg-raised font-medium text-fg'
                  : 'border-transparent text-muted hover:text-fg'
              }`}
              style={aktiv ? { borderBottom: '1px solid var(--bg-raised)' } : undefined}
            >
              {REITER[f]}
              {f === 'offen' ? <span className="tabular"> ({anzahl.offen})</span> : null}
            </button>
          );
        })}
      </div>
      <div id={panelId} role="tabpanel" aria-labelledby={`${panelId}-${filter}`}>
        {liste.length === 0 ? (
          <div className="py-6">
            <p className="m-0 font-medium">{LEER[filter]}</p>
            {filter === 'offen' ? (
              <p className="mt-1 mb-0 text-sm text-muted">
                Mit „Weiter“ in der Zeitleiste oder Strg+Enter schließt du den Monat ab.
              </p>
            ) : null}
          </div>
        ) : (
          <VirtuelleListe liste={liste} filter={filter} aktivId={aktivId} anzeige={anzeige} />
        )}
      </div>
    </section>
  );
}

/** Virtualisiert (AK-S08-3): auch 200 und mehr Einträge bleiben flüssig. Scrollt mit der Seite. */
function VirtuelleListe({
  liste,
  filter,
  aktivId,
  anzeige,
}: {
  liste: readonly Nachricht[];
  filter: PostFilter;
  aktivId: string | undefined;
  anzeige: AbschlussAnzeige;
}) {
  const zeilen = zeilenMitMonaten(liste);
  const ref = useRef<HTMLUListElement>(null);
  // Neu gemessen bei jeder Layoutänderung (Hinweise, Meldungen darüber), nicht nur beim ersten Zeichnen.
  const rand = useSeitenversatz(ref);

  const v = useWindowVirtualizer({
    count: zeilen.length,
    estimateSize: (i) => (zeilen[i]?.typ === 'monat' ? 44 : 68),
    overscan: 10,
    scrollMargin: rand,
  });

  return (
    <ul ref={ref} className="relative m-0 list-none p-0" style={{ height: v.getTotalSize() }}>
      {v.getVirtualItems().map((item) => {
        const z = zeilen[item.index];
        if (!z) return null;
        return (
          <li
            key={item.key}
            data-index={item.index}
            ref={v.measureElement}
            className="absolute inset-x-0 top-0"
            style={{ transform: `translateY(${item.start - v.options.scrollMargin}px)` }}
          >
            {z.typ === 'monat' ? (
              <h2 className="m-0 border-b border-border-decor pt-4 pb-1 text-base font-semibold text-muted">
                {monatLang(z.monat)}
              </h2>
            ) : (
              <Eintrag
                n={z.nachricht}
                filter={filter}
                aktiv={z.nachricht.id === aktivId}
                neu={alsNeu(z.nachricht, anzeige)}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}

function Eintrag({
  n,
  filter,
  aktiv,
  neu,
}: {
  n: Nachricht;
  filter: PostFilter;
  aktiv: boolean;
  neu: boolean;
}) {
  const { Icon, farbe } = statusIcon(n, neu);
  const ungelesen = neu;
  return (
    <NachrichtLink
      nachrichtId={n.id}
      filter={filter}
      aktuell={aktiv}
      className={`flex items-start gap-3 border-b border-l-3 border-b-border-decor py-3 pr-2 pl-2 text-fg no-underline hover:bg-surface ${
        aktiv ? 'border-l-primary bg-surface' : 'border-l-transparent'
      }`}
    >
      <Icon aria-hidden size={18} strokeWidth={1.75} className={`mt-0.5 shrink-0 ${farbe}`} />
      <span className="min-w-0 flex-1">
        <span className={`block ${ungelesen ? 'font-semibold' : ''}`}>
          {NACHRICHT_TEXTE[n.code].titel(n)}
        </span>
        <span className="block text-sm text-muted">
          <span className="sr-only">{monatLang(n.monat)}, </span>
          {statusText(n, neu)}
          {n.frist !== undefined && n.status === 'OFFEN' ? `, Frist ${monatKurz(n.frist)}` : ''}
        </span>
      </span>
    </NachrichtLink>
  );
}

function Detail({ stand, id, filter }: { stand: Spielstand; id: string; filter: PostFilter }) {
  const n = Object.hasOwn(stand.posteingang, id) ? stand.posteingang[id] : undefined;
  const titelRef = useRef<HTMLHeadingElement>(null);
  const navigate = useNavigate();

  // Öffnen = gelesen (Befehl `nachrichtLesen`). Frischer Stand aus dem Store, damit StrictMode nicht doppelt bucht.
  useEffect(() => {
    const aktuell = spielStore.get().stand?.posteingang[id];
    if (aktuell && !aktuell.gelesen) spielStore.fuehreAus({ typ: 'nachrichtLesen', nachrichtId: id });
    titelRef.current?.focus();
  }, [id]);

  const zurueck = (
    <Link
      to="/spiel/$spielId/post"
      params={{ spielId: SPIEL_ID }}
      search={{ filter }}
      className={`${textLink} inline-flex min-h-11 items-center gap-1 erweitert:hidden`}
    >
      <ChevronLeft aria-hidden size={18} />
      Posteingang
    </Link>
  );

  if (!n) {
    return (
      <div>
        {zurueck}
        <p className="mt-2 font-medium">Diese Nachricht gibt es in deinem Spiel nicht.</p>
      </div>
    );
  }

  const text = NACHRICHT_TEXTE[n.code];
  const { Icon, farbe } = statusIcon(n);

  return (
    <article
      aria-labelledby="nachricht-titel"
      onKeyDown={(e) => {
        if (e.key === 'Escape')
          void navigate({ to: '/spiel/$spielId/post', params: { spielId: SPIEL_ID }, search: { filter } });
      }}
    >
      {zurueck}
      <h2 id="nachricht-titel" ref={titelRef} tabIndex={-1} className="mt-2 mb-1 text-2xl erweitert:mt-0">
        {text.titel(n)}
      </h2>
      <p className="m-0 flex flex-wrap items-center gap-x-2 text-sm text-muted">
        <span>Eingang {monatLang(n.monat)}.</span>
        <span className="inline-flex items-center gap-1">
          <Icon aria-hidden size={16} strokeWidth={1.75} className={farbe} />
          Status: {statusText(n)}
        </span>
        {n.frist !== undefined ? <span>Frist {monatLang(n.frist)}.</span> : null}
      </p>
      <div className="mt-4 max-w-prose border-t border-border-decor pt-4">
        {text.text(n, stand).map((absatz) => (
          <p key={absatz} className="mt-0 mb-3">
            {absatz}
          </p>
        ))}
      </div>
      {n.code === 'MONATSABSCHLUSS' ? <Abschluss n={n} /> : null}
      <NachrichtZiel n={n} />
      {n.optionen && n.optionen.length > 0 ? <Entscheidung n={n} /> : null}
    </article>
  );
}

/** Link von einer Nachricht zum Kauf oder zur Bankentscheidung, wenn sie einen Kauf betrifft. */
function NachrichtZiel({ n }: { n: Nachricht }) {
  const dealId = typeof n.params.dealId === 'string' ? n.params.dealId : null;
  if (!dealId) return null;
  const params = { spielId: SPIEL_ID, dealId } as never;
  if (n.code === 'BANK_ANTWORT' || n.code === 'BANK_RUECKFRAGE' || n.code === 'ZUSAGE_LAEUFT_AB') {
    return (
      <p className="mt-0 mb-4">
        <Link to="/spiel/$spielId/finanzen/finanzierung/$dealId" params={params} className={textLink}>
          Zur Entscheidung der Bank
        </Link>
      </p>
    );
  }
  if (
    n.code === 'VERKAEUFER_ANTWORT' ||
    n.code === 'NOTARENTWURF' ||
    n.code === 'KAUFPREIS_FAELLIG' ||
    n.code === 'UEBERGABE' ||
    n.code === 'DEAL_VERLOREN'
  ) {
    return (
      <p className="mt-0 mb-4">
        <Link to="/spiel/$spielId/markt/kaeufe/$dealId" params={params} className={textLink}>
          Zum Kauf
        </Link>
      </p>
    );
  }
  return null;
}

function Abschluss({ n }: { n: Nachricht }) {
  const z = (k: string) => (typeof n.params[k] === 'number' ? (n.params[k] as number) : 0);
  return (
    <dl className="m-0 mt-2 max-w-prose border-t border-border-decor">
      <KontoZeile titel="Gehalt" wert={formatEuro(z('einnahmenCent'))} />
      <KontoZeile titel="Lebenshaltung" wert={euro(-z('ausgabenCent'))} kritisch />
      <KontoZeile
        titel="Monatsergebnis"
        wert={euroMitVorzeichen(z('saldoCent'))}
        kritisch={z('saldoCent') < 0}
      />
      <KontoZeile
        titel="Kontostand am Monatsende"
        wert={euro(z('kontostandCent'))}
        kritisch={z('kontostandCent') < 0}
      />
    </dl>
  );
}

/** Knopftext einer Nachricht mit nur einer Antwort („Absage zur Kenntnis nehmen“). */
function einzelKnopfText(n: Nachricht, option: string): string {
  if (option === 'ok') {
    if (n.code === 'BANK_ANTWORT') return 'Absage der Bank zur Kenntnis nehmen';
    if (n.code === 'BANK_RUECKFRAGE') return 'Rückfrage der Bank zur Kenntnis nehmen';
    return 'Zur Kenntnis nehmen';
  }
  return optionText(option);
}

function Entscheidung({ n }: { n: Nachricht }) {
  const optionen = n.optionen ?? [];
  const [wahl, setWahl] = useState<string | null>(optionen.length === 1 ? (optionen[0] ?? null) : null);
  const [fehler, setFehler] = useState<Fehler | null>(null);
  const name = useId();

  if (n.status !== 'OFFEN') {
    return (
      <p className="mt-4 flex items-center gap-2 border-t border-border-decor pt-3">
        {n.status === 'ENTSCHIEDEN' ? (
          <>
            <CircleCheck aria-hidden size={18} className="text-positive" />
            Entschieden: {n.gewaehlt ? optionText(n.gewaehlt) : ''}
          </>
        ) : (
          <>
            <CircleX aria-hidden size={18} className="text-critical" />
            Verpasst. Die Frist ist abgelaufen, ohne dass du entschieden hast.
          </>
        )}
      </p>
    );
  }

  // Ein Bankangebot nimmst du nur über den Prüfschritt an (AK-S17-5), nie mit einem Klick im Posteingang.
  if (n.code === 'BANK_ANTWORT' && optionen.includes('annehmen')) return <BankAngebot n={n} />;

  // Eine einzige Antwort ist keine Wahl: ein Knopf mit konkreter Handlung statt Radio und „Entscheiden“.
  const einzige = optionen.length === 1 ? (optionen[0] as string) : null;
  if (einzige !== null) {
    return (
      <div className="mt-4 max-w-prose border-t border-border-decor pt-3">
        <button
          type="button"
          className={knopfPrimaer}
          onClick={() =>
            setFehler(
              spielStore.fuehreAus({ typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: einzige }),
            )
          }
        >
          {einzelKnopfText(n, einzige)}
        </button>
        {fehler ? (
          <p role="alert" className="mt-2 mb-0 text-sm text-critical">
            ✕ {FEHLER_TEXTE[fehler.code]}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form
      className="mt-4 max-w-prose"
      onSubmit={(e) => {
        e.preventDefault();
        if (!wahl) {
          setFehler({ code: 'OPTION_UNBEKANNT', params: {} });
          return;
        }
        setFehler(spielStore.fuehreAus({ typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: wahl }));
      }}
    >
      <fieldset className="m-0 border-0 border-t border-border-decor p-0 pt-3">
        <legend className="float-left mb-2 w-full p-0 font-semibold">Deine Entscheidung</legend>
        <div className="clear-both grid gap-1">
          {optionen.map((o) => (
            <label
              key={o}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-bedien px-2 hover:bg-surface"
            >
              <input
                type="radio"
                name={name}
                value={o}
                checked={wahl === o}
                onChange={() => {
                  setWahl(o);
                  setFehler(null);
                }}
                className="size-4"
              />
              {optionText(o)}
            </label>
          ))}
        </div>
      </fieldset>
      {fehler ? (
        <p role="alert" className="mt-2 mb-0 text-sm text-critical">
          ✕ {FEHLER_TEXTE[fehler.code]}
        </p>
      ) : null}
      <button type="submit" className={`${knopfPrimaer} mt-3`}>
        Entscheiden
      </button>
    </form>
  );
}

/** Bankangebot im Posteingang: Annehmen öffnet den Prüfschritt, Ablehnen wirkt sofort. */
function BankAngebot({ n }: { n: Nachricht }) {
  const { stand } = useSpiel();
  const [pruefen, setPruefen] = useState(false);
  const [fehler, setFehler] = useState<Fehler | null>(null);
  const dealId = String(n.params.dealId ?? '');
  const antragId = String(n.params.antragId ?? '');
  return (
    <div className="mt-4 max-w-prose border-t border-border-decor pt-3">
      <div className="flex flex-wrap gap-3">
        <button type="button" className={knopfPrimaer} onClick={() => setPruefen(true)}>
          Angebot prüfen und annehmen
        </button>
        <button
          type="button"
          className={knopfUmriss}
          onClick={() =>
            setFehler(
              spielStore.fuehreAus({ typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: 'ablehnen' }),
            )
          }
        >
          Angebot ablehnen
        </button>
      </div>
      {fehler ? (
        <p role="alert" className="mt-2 mb-0 text-sm text-critical">
          ✕ {FEHLER_TEXTE[fehler.code]}
        </p>
      ) : null}
      {pruefen && stand ? (
        <AnnahmePruefschritt
          stand={stand}
          dealId={dealId}
          antragId={antragId}
          onSchliessen={() => setPruefen(false)}
        />
      ) : null}
    </div>
  );
}
