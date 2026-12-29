import { type Nachricht, type Spielstand, type Suchkriterien, spielerSicht } from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { ChevronLeft } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { KontoZeile } from '../../komponenten/KontoZeile.tsx';
import { textLink } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { spielStore } from '../../spiel/app.ts';
import type { PostFilter } from '../../spiel/auswertung.ts';
import { einheitName, objektName } from '../../spiel/namen.ts';
import { euro, euroMitVorzeichen, monatLang, NACHRICHT_TEXTE, statusText } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { Schlusspunkt } from '../cockpit/Schlusspunkt.tsx';
import { angebotTitel } from '../markt/ansicht.ts';
import { RundgangLink } from '../rundgang/BesichtigungsBereich.tsx';
import { sucheAusKriterien } from '../suchauftraege/ansicht.ts';
import { UnterlagenLink } from '../unterlagen/UnterlagenLink.tsx';
import { ereignisZusatz } from './ansicht.ts';
import { EntscheidungsOptionen } from './EntscheidungsOptionen.tsx';
import { statusIcon } from './statusIcon.ts';
import { Uebergabeprotokoll } from './Uebergabeprotokoll.tsx';

export function NachrichtDetail({
  stand,
  id,
  filter,
}: {
  stand: Spielstand;
  id: string;
  filter: PostFilter;
}) {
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
  const zusatz = ereignisZusatz(weltDerApp(), n);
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
      {zusatz?.lerntext ? (
        <aside
          aria-label="Gut zu wissen"
          className="mt-0 mb-4 max-w-prose border-l-2 border-border-decor pl-4 text-sm text-muted"
        >
          <p className="m-0 font-semibold text-fg">Gut zu wissen</p>
          <p className="m-0 mt-1">{zusatz.lerntext}</p>
        </aside>
      ) : null}
      {n.code === 'MONATSABSCHLUSS' ? <Abschluss n={n} /> : null}
      <NachrichtZiel n={n} stand={stand} />
      {n.code === 'UEBERGABE' && n.monat === stand.uhr.monat ? (
        <>
          <Uebergabeprotokoll stand={stand} objektId={String(n.params.objektId ?? '')} />
          <Schlusspunkt stand={stand} />
        </>
      ) : null}
      {zusatz?.standard ? (
        <p className="mt-4 mb-0 max-w-prose text-sm text-muted">{zusatz.standard}</p>
      ) : null}
      {n.optionen && n.optionen.length > 0 ? <EntscheidungsOptionen n={n} stand={stand} /> : null}
    </article>
  );
}

/** Link von einer Nachricht zum Kauf oder zur Bankentscheidung, wenn sie einen Kauf betrifft. */
function NachrichtZiel({ n, stand }: { n: Nachricht; stand: Spielstand }) {
  const abrechnungId = typeof n.params.abrechnungId === 'string' ? n.params.abrechnungId : null;
  if (abrechnungId && n.code.startsWith('NKA_')) {
    const jahr = Number(n.params.jahr);
    const objektId = typeof n.params.objektId === 'string' ? n.params.objektId : null;
    if (objektId && Number.isInteger(jahr)) {
      return (
        <p className="mt-0 mb-4">
          <Link
            to="/spiel/$spielId/bestand/$objektId/abrechnung/$jahr"
            params={{ spielId: SPIEL_ID, objektId, jahr: String(jahr) } as never}
            className={textLink}
          >
            Zur Abrechnung {jahr}
          </Link>
        </p>
      );
    }
  }
  if (
    n.code === 'JAHRESABSCHLUSS_BEREIT' ||
    n.code === 'JAHRESABSCHLUSS_VORAUS' ||
    n.code === 'STEUERERKLAERUNG_FAELLIG' ||
    n.code === 'STEUERSCHAETZUNG' ||
    n.code === 'STEUERBESCHEID' ||
    n.code === 'STEUERAENDERUNG'
  ) {
    const jahr = Number(n.params.jahr);
    if (!Number.isInteger(jahr)) return null;
    return (
      <p className="mt-0 mb-4">
        <Link
          to="/spiel/$spielId/jahresabschluss"
          params={{ spielId: SPIEL_ID }}
          search={{ jahr: n.code === 'JAHRESABSCHLUSS_VORAUS' ? undefined : jahr } as never}
          className={textLink}
        >
          {n.code === 'JAHRESABSCHLUSS_VORAUS' ? 'Zum Kalender' : `Zum Jahresabschluss ${jahr}`}
        </Link>
      </p>
    );
  }
  if (
    (n.code === 'ANSCHLUSS_FENSTER' ||
      n.code === 'ANSCHLUSS_STANDARDFOLGE' ||
      n.code === 'ANSCHLUSS_WIRKT') &&
    typeof n.params.darlehenId === 'string'
  ) {
    return (
      <p className="mt-0 mb-4">
        <Link
          to="/spiel/$spielId/finanzen/kredit/$darlehenId/anschluss"
          params={{ spielId: SPIEL_ID, darlehenId: n.params.darlehenId } as never}
          className={textLink}
        >
          Zum Anschluss-Assistenten
        </Link>
      </p>
    );
  }
  if (n.code === 'NETZWERK_HINWEIS' && typeof n.params.angebotId === 'string') {
    return (
      <p className="mt-0 mb-4">
        <Link
          to="/spiel/$spielId/markt/$angebotId"
          params={{ spielId: SPIEL_ID, angebotId: n.params.angebotId } as never}
          className={textLink}
        >
          Zum Angebot
        </Link>
      </p>
    );
  }
  if (n.code === 'ERBE_ETW' && typeof n.params.objektId === 'string')
    return (
      <p className="mt-0 mb-4">
        <ObjektLink objektId={n.params.objektId} className={textLink}>
          Zur geerbten Wohnung
        </ObjektLink>
      </p>
    );
  if ((n.code === 'MANGEL_ENTDECKT' || n.code === 'MANGEL_BEHOBEN') && typeof n.params.objektId === 'string')
    return (
      <p className="mt-0 mb-4">
        <ObjektLink objektId={n.params.objektId} className={textLink}>
          Zum Objekt
        </ObjektLink>
      </p>
    );
  if (
    (n.code === 'BESICHTIGUNG_TERMIN' || n.code === 'BESICHTIGUNG_ERGEBNIS') &&
    typeof n.params.angebotId === 'string' &&
    stand.wissen[n.params.angebotId]?.rundgang
  )
    return (
      <p className="mt-0 mb-4">
        <RundgangLink id={n.params.angebotId} text="Zur Besichtigung" className={textLink} />
      </p>
    );
  if (n.code === 'VERKAUF_VOLLZOGEN' && typeof n.params.objektId === 'string')
    return (
      <p className="mt-0 mb-4">
        <ObjektLink objektId={n.params.objektId} className={textLink}>
          Zur geschlossenen Akte
        </ObjektLink>
      </p>
    );
  if (n.code.startsWith('VERKAUF_') && typeof n.params.objektId === 'string')
    return (
      <p className="mt-0 mb-4">
        <Link
          to="/spiel/$spielId/bestand/$objektId/verkauf"
          params={{ spielId: SPIEL_ID, objektId: n.params.objektId } as never}
          className={textLink}
        >
          Zum Verkauf
        </Link>
      </p>
    );
  if (
    n.code === 'UNTERLAGEN_DA' &&
    typeof n.params.angebotId === 'string' &&
    stand.wissen[n.params.angebotId]?.dokumente
  )
    return (
      <p className="mt-0 mb-4">
        <UnterlagenLink id={n.params.angebotId} text="Zu den Unterlagen" className={textLink} />
      </p>
    );
  if (n.code === 'SUCHAUFTRAG_TREFFER') return <SuchTreffer n={n} stand={stand} />;
  if (n.code === 'GUTACHTER_ERGEBNIS' && typeof n.params.angebotId === 'string')
    return (
      <p className="mt-0 mb-4">
        <Link
          to="/spiel/$spielId/markt/$angebotId"
          params={{ spielId: SPIEL_ID, angebotId: n.params.angebotId } as never}
          className={textLink}
        >
          Zum Angebot
        </Link>
      </p>
    );
  const dealId = typeof n.params.dealId === 'string' ? n.params.dealId : null;
  if (!dealId) return <ZumObjekt n={n} stand={stand} />;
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
      <p className="mt-0 mb-4 flex flex-wrap gap-x-5">
        {n.code === 'NOTARENTWURF' ? (
          <Link to="/spiel/$spielId/markt/kaeufe/$dealId/notar" params={params} className={textLink}>
            Zum Notartermin
          </Link>
        ) : null}
        <Link to="/spiel/$spielId/markt/kaeufe/$dealId" params={params} className={textLink}>
          Zum Kauf
        </Link>
      </p>
    );
  }
  return null;
}

/** Betrifft die Nachricht ein Objekt oder eine Wohnung von dir, führt sie dorthin und nennt sie beim Namen. */
function ZumObjekt({ n, stand }: { n: Nachricht; stand: Spielstand }) {
  const { einheitId } = n.params;
  const objektId =
    typeof n.params.objektId === 'string'
      ? n.params.objektId
      : typeof einheitId === 'string'
        ? stand.einheiten[einheitId]?.objektId
        : undefined;
  if (!objektId || !Object.hasOwn(stand.objekte, objektId)) return null;
  return (
    <p className="mt-0 mb-4">
      Betrifft:{' '}
      <ObjektLink objektId={objektId} className={textLink}>
        {typeof einheitId === 'string' ? einheitName(stand, einheitId) : objektName(stand, objektId)}
      </ObjektLink>
    </p>
  );
}

/** Die besten Treffer eines Suchauftrags, soweit noch zu haben, und der Weg zu allen (ZP). */
function SuchTreffer({ n, stand }: { n: Nachricht; stand: Spielstand }) {
  const ids = String(n.params.angebotIds ?? '').split(',');
  const da = ids.filter((id) => stand.angebote[id]?.status === 'AKTIV');
  const alle = Number(n.params.neu ?? 0) + Number(n.params.gesenkt ?? 0);
  const orte = new Map(weltDerApp().regionen.map((r) => [r.id, r.name]));
  return (
    <>
      {da.length > 0 ? (
        <ul className="mt-0 mb-3 list-none border-t border-border-decor p-0" aria-label="Treffer">
          {da.map((id) => {
            const a = spielerSicht(stand, id);
            return (
              <li
                key={id}
                className="flex flex-wrap items-center justify-between gap-x-4 border-b border-border-decor"
              >
                <Link
                  to="/spiel/$spielId/markt/$angebotId"
                  params={{ spielId: SPIEL_ID, angebotId: id } as never}
                  className={`${textLink} inline-flex min-h-11 items-center`}
                >
                  {angebotTitel(a)}
                  {n.params.regionId === undefined && orte.get(a.regionId) ? `, ${orte.get(a.regionId)}` : ''}
                </Link>
                <span className="tabular">
                  {euro(a.preisCent, true)}
                  {a.expose.istMieteCent > 0
                    ? `, ${formatProzentAusBp(Math.round((a.expose.istMieteCent * 120_000) / a.preisCent), 1)} Rendite`
                    : ''}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-0 mb-3 text-muted">
          {alle === 1 ? 'Das Angebot ist' : 'Diese Angebote sind'} nicht mehr zu haben.
        </p>
      )}
      <p className="mt-0 mb-4 flex flex-wrap gap-x-5">
        <Link
          to="/spiel/$spielId/markt"
          params={{ spielId: SPIEL_ID }}
          search={sucheAusKriterien(n.params as unknown as Suchkriterien) as never}
          className={`${textLink} inline-flex min-h-11 items-center`}
        >
          Alles Passende im Markt ansehen
        </Link>
        <Link
          to="/spiel/$spielId/markt/suchauftraege"
          params={{ spielId: SPIEL_ID }}
          className={`${textLink} inline-flex min-h-11 items-center`}
        >
          Suchaufträge verwalten
        </Link>
      </p>
    </>
  );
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
