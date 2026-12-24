import { objektDetail } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Link, useNavigate, useParams } from '@tanstack/react-router';
import { TriangleAlert } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { knopfPrimaer, textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { objektBeschreibung, objektName } from '../../spiel/namen.ts';
import { euro, euroMitVorzeichen, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { Chronik } from '../chronik/Chronik.tsx';
import { Delegation } from '../delegation/Delegation.tsx';
import { zeilen } from '../einheiten/ansicht.ts';
import { EinheitenTabelle } from '../einheiten/EinheitenTabelle.tsx';
import { WegBereich } from '../weg/Weg.tsx';
import { CASHFLOW_OFFEN, ERSTER_MONAT, kopfZeile } from './ansicht.ts';
import { FinanzierungReiter } from './FinanzierungReiter.tsx';
import { HausKosten } from './HausKosten.tsx';
import { ObjektPlan } from './ObjektPlan.tsx';
import { type BestandSuche, letzterReiter, merkeReiter, REITER, type ReiterId } from './reiter.ts';
import { SteuernReiter } from './SteuernReiter.tsx';
import { Ueberblick } from './Ueberblick.tsx';

/** S-21 Objekt-Detail (Grundgerüst Z8): Kopf mit Kennzahlen, Statuszeilen und acht Reiter nach APG. */
export function ObjektDetail({ suche }: { suche: BestandSuche }) {
  const { objektId } = useParams({ strict: false }) as { objektId: string };
  const { stand, ladezustand } = useSpiel();
  const navigate = useNavigate();
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const reiter: ReiterId = suche.reiter ?? letzterReiter(objektId);
  const welt = weltDerApp();
  const d = stand && Object.hasOwn(stand.objekte, objektId) ? objektDetail(stand, welt, objektId) : null;

  // Reiter gehört dem Objekt: beim Öffnen ohne Angabe den letzten wiederherstellen (AK-S21-4).
  useEffect(() => {
    if (suche.reiter) merkeReiter(objektId, suche.reiter);
  }, [objektId, suche.reiter]);

  if (!stand || !d) {
    return (
      <div className="max-w-5xl">
        <h1 className="mt-0 text-3xl">Objekt</h1>
        {ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Dieses Objekt gibt es nicht</p>
            <p className="mt-1 text-muted">Prüfe den Link oder öffne deinen Bestand.</p>
            <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
              Zum Bestand
            </Link>
          </div>
        )}
      </div>
    );
  }

  const waehle = (r: ReiterId) => {
    merkeReiter(objektId, r);
    void navigate({
      to: '/spiel/$spielId/bestand/$objektId',
      params: { spielId: SPIEL_ID, objektId } as { spielId: string },
      search: { reiter: r } as never,
      replace: true,
    });
  };
  const taste = (e: React.KeyboardEvent, i: number) => {
    const n = REITER.length;
    const ziel =
      e.key === 'ArrowRight'
        ? (i + 1) % n
        : e.key === 'ArrowLeft'
          ? (i + n - 1) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null;
    if (ziel === null) return;
    e.preventDefault();
    tabs.current[ziel]?.focus();
    waehle((REITER[ziel] as (typeof REITER)[number]).id);
  };
  const aktiv = REITER.find((r) => r.id === reiter) ?? REITER[0];
  const leerEinheit = d.einheiten.find((e) => e.status === 'LEER_HERRICHTUNG');

  return (
    <div className="max-w-5xl">
      <p className="mt-0 mb-1 text-sm">
        <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
          Bestand
        </Link>
      </p>
      <h1 className="mt-0 mb-1 text-3xl">{objektName(stand, objektId)}</h1>
      <p className="mt-0 mb-4 text-lg">
        {objektBeschreibung(stand, objektId)}. {kopfZeile(d)}.
      </p>

      <dl className="m-0 mb-4 grid gap-x-8 gap-y-2 sm:grid-cols-2 erweitert:grid-cols-3">
        <Kpi titel="Marktwert">
          {euro(d.marktwert.vonCent, true)} bis {euro(d.marktwert.bisCent, true)}
          <span className="block text-sm font-normal text-muted">
            {d.marktwert.quelle === 'MODELL'
              ? `Modellwert, Stand ${monatLang(d.marktwert.stand)}`
              : `Kaufpreis, Stand ${monatLang(d.marktwert.stand)}`}
          </span>
        </Kpi>
        <Kpi titel="Restschuld">{euro(d.restschuldCent, true)}</Kpi>
        <Kpi titel="Beleihung">
          {d.beleihungBp !== null ? formatProzentAusBp(d.beleihungBp, 0) : 'ohne Darlehen'}
          <span className="block text-sm font-normal text-muted">Restschuld zur Mitte des Marktwerts</span>
        </Kpi>
        <Kpi titel="Cashflow nach Finanzierung">
          {d.cashflowIst.offen
            ? CASHFLOW_OFFEN
            : `${euroMitVorzeichen(d.cashflowIst.nachFinanzierungCent, true)} im Monat`}
          <span className="block text-sm font-normal text-muted">
            {d.cashflowIst.offen ? ERSTER_MONAT : `Ist, ${monatLang(d.cashflowIst.monat)}`}
          </span>
        </Kpi>
        <Kpi titel="Bruttomietrendite">
          {formatProzentAusBp(d.bruttorenditeBp)}
          <span className="block text-sm font-normal text-muted">
            Mieten laut Verträgen auf {d.erbe ? 'den Wert bei der Erbschaft' : 'den Kaufpreis'}
          </span>
        </Kpi>
      </dl>

      {d.leerstand && leerEinheit ? (
        <p className="mb-4 flex max-w-prose items-start gap-2 border-l-3 border-info bg-info-tint p-3">
          <TriangleAlert aria-hidden size={18} className="mt-0.5 shrink-0 text-info" />
          <span>
            {d.leerstand.einheiten === 1 ? 'Eine Einheit steht' : `${d.leerstand.einheiten} Einheiten stehen`}{' '}
            leer. Das kostet dich etwa {euro(d.leerstand.kostenJeMonatCent, true)} im Monat (
            {d.art === 'MFH' ? 'Betriebskosten des Hauses' : 'Hausgeld'}{' '}
            {euro(d.leerstand.laufendeKostenCent, true)}, entgangene Miete{' '}
            {euro(d.leerstand.entgangeneMieteCent, true)}).{' '}
            <ObjektLink objektId={objektId} einheitId={leerEinheit.id} className={textLink}>
              Leere Einheit vermieten
            </ObjektLink>
          </span>
        </p>
      ) : null}

      <div
        role="tablist"
        aria-label="Bereiche des Objekts"
        className="flex flex-wrap gap-x-1 border-b border-border-decor"
      >
        {REITER.map((r, i) => (
          <button
            key={r.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`reiter-${r.id}`}
            aria-selected={r.id === reiter}
            aria-controls="reiter-panel"
            tabIndex={r.id === reiter ? 0 : -1}
            onClick={() => waehle(r.id)}
            onKeyDown={(e) => taste(e, i)}
            className="min-h-11 shrink-0 whitespace-nowrap border-b-2 border-transparent px-3 aria-selected:border-primary aria-selected:font-semibold hover:bg-surface"
          >
            {r.titel}
          </button>
        ))}
      </div>
      <div role="tabpanel" id="reiter-panel" aria-labelledby={`reiter-${reiter}`} className="pt-6">
        {reiter === 'ueberblick' ? <Ueberblick stand={stand} d={d} /> : null}
        {reiter === 'einheiten' ? (
          <>
            {d.art === 'MFH' ? (
              <p className="mt-0 mb-3 max-w-prose text-muted">
                Das Haus gehört dir allein. Jede Einheit hat ihren Mieter, ihre Miete und ihren Zahlungsstand;
                die Betriebskosten des Hauses verteilen sich nach Wohnfläche.
              </p>
            ) : null}
            <EinheitenTabelle zeilen={zeilen(stand, welt, d.objektId)} />
            <ObjektPlan key={d.objektId} stand={stand} d={d} />
          </>
        ) : null}
        {reiter === 'finanzierung' ? <FinanzierungReiter d={d} /> : null}
        {reiter === 'kosten' ? (
          <>
            <Delegation stand={stand} objektId={objektId} />
            {d.art === 'MFH' ? (
              <HausKosten stand={stand} objektId={objektId} />
            ) : (
              <WegBereich stand={stand} objektId={objektId} />
            )}
          </>
        ) : null}
        {reiter === 'steuern' ? <SteuernReiter stand={stand} objektId={objektId} /> : null}
        {reiter === 'chronik' ? <Chronik suche={{}} objektFest={objektId} /> : null}
        {aktiv && 'leer' in aktiv ? (
          <div className="rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">{aktiv.titel}: noch leer</p>
            {reiter === 'wert' ? (
              <p className="mt-1 mb-0 max-w-prose text-muted">
                Einen Verlauf je Objekt gibt es noch nicht. Den heutigen Marktwert siehst du oben im Kopf, den
                Vergleich mit deinen anderen Objekten im{' '}
                <Link to="/spiel/$spielId/portfolio" params={{ spielId: SPIEL_ID }} className={textLink}>
                  Portfolio
                </Link>
                .
              </p>
            ) : (
              <p className="mt-1 mb-0 max-w-prose text-muted">
                Unterlagen zu diesem Objekt sammelt das Spiel hier noch nicht. Was seit dem Kauf passiert ist,
                steht im Reiter Chronik.
              </p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Kpi({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-border-decor pt-2">
      <dt className="text-sm font-medium text-muted">{titel}</dt>
      <dd className="tabular m-0 font-display text-xl font-semibold">{children}</dd>
    </div>
  );
}
