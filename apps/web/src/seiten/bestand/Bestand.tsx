import {
  geschlosseneAkte,
  type ObjektDetail,
  objektDetail,
  objektIds,
  type Spielstand,
} from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';
import { knopfPrimaer, textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { PortionsEnde, usePortion } from '../../komponenten/Portion.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { nachNummer, objektBeschreibung, objektName } from '../../spiel/namen.ts';
import { euro, euroMitVorzeichen, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { bestandSumme, CASHFLOW_OFFEN, ERSTER_MONAT, statusZeilen } from './ansicht.ts';

/** S-20 Bestand: Summe über alle Objekte mit den Einstiegen, darunter deine Objekte mit Wert, Cashflow und Status. */
export function Bestand() {
  const { stand, ladezustand } = useSpiel();
  const ids = stand ? objektIds(stand).sort(nachNummer) : [];
  const verkauft = stand !== null && Object.keys(stand.verkauf.vollzogen).length > 0;

  return (
    <div className="max-w-5xl">
      <h1 className="mt-0 text-3xl">Bestand</h1>
      {stand && ids.length > 0 ? (
        <BestandMitObjekten stand={stand} ids={ids} />
      ) : ladezustand === 'laedt' ? (
        <p className="text-muted">Dein Spielstand wird geladen.</p>
      ) : (
        <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">{verkauft ? 'Gerade kein Objekt' : 'Noch kein Objekt'}</p>
          <p className="mt-1 text-muted">
            Nach dem {verkauft ? 'nächsten' : 'ersten'} Kauf erscheinen hier deine Objekte mit Einheiten,
            Mietern und Finanzierung.
          </p>
          <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
            Zum Markt
          </Link>
        </div>
      )}
      {stand ? <GeschlosseneAkten stand={stand} /> : null}
    </div>
  );
}

/** Verkaufte Objekte, das letzte zuerst, mit dem, was der Kauf gebracht hat (Z27 T5). */
function GeschlosseneAkten({ stand }: { stand: Spielstand }) {
  const akten = Object.keys(stand.verkauf.vollzogen)
    .map((id) => geschlosseneAkte(stand, id))
    .filter((a) => a !== null)
    .sort((x, y) => y.bis - x.bis || nachNummer(y.objektId, x.objektId));
  const { sichtbar, mehr } = usePortion(akten.length);
  if (akten.length === 0) return null;
  return (
    <section aria-labelledby="akten-titel" className="mt-10">
      <h2 id="akten-titel" className="mt-0 mb-2 text-xl">
        Geschlossene Akten
      </h2>
      <ul className="m-0 list-none border-t border-border-decor p-0">
        {akten.slice(0, sichtbar).map((a) => (
          <li
            key={a.objektId}
            className="flex flex-wrap items-baseline justify-between gap-x-8 border-b border-border-decor py-3"
          >
            <span>
              <ObjektLink objektId={a.objektId} className={`${textLinkZiel} font-medium`}>
                {objektName(stand, a.objektId)}
              </ObjektLink>
              <span className="block text-sm text-muted">
                {monatLang(a.ab)} bis {monatLang(a.bis)}
              </span>
            </span>
            <span className="tabular">
              {euro(Math.abs(a.gewinnCent), true)} {a.gewinnCent >= 0 ? 'Gewinn' : 'Verlust'}
            </span>
          </li>
        ))}
      </ul>
      <PortionsEnde sichtbar={sichtbar} gesamt={akten.length} was="Akten" onMehr={mehr} />
    </section>
  );
}

function BestandMitObjekten({ stand, ids }: { stand: Spielstand; ids: readonly string[] }) {
  const welt = weltDerApp();
  const details = ids.map((id) => objektDetail(stand, welt, id));
  const { sichtbar, mehr } = usePortion(details.length);
  return (
    <>
      <Summe details={details} />
      <h2 className="mt-8 mb-2 text-xl">{ids.length === 1 ? 'Dein Objekt' : 'Deine Objekte'}</h2>
      <ul className="m-0 list-none border-t border-border-decor p-0">
        {details.slice(0, sichtbar).map((d) => (
          <li
            key={d.objektId}
            className="grid gap-x-8 gap-y-2 border-b border-border-decor py-4 erweitert:grid-cols-[minmax(0,1fr)_22rem]"
          >
            <div>
              <ObjektLink objektId={d.objektId} className={`${textLinkZiel} text-lg font-medium`}>
                {objektName(stand, d.objektId)}
              </ObjektLink>
              <p className="mt-0.5 mb-0 text-sm text-muted">{objektBeschreibung(stand, d.objektId)}</p>
              <p className="mt-1 mb-0">{statusZeilen(d).join(', ') || 'Keine Einheiten'}</p>
            </div>
            <dl className="m-0 grid content-start gap-y-0.5 text-sm">
              <Zeile titel="Marktwert">
                {euro(d.marktwert.vonCent, true)} bis {euro(d.marktwert.bisCent, true)}
              </Zeile>
              <Zeile titel="Restschuld">{euro(d.restschuldCent, true)}</Zeile>
              <Zeile titel="Cashflow im Monat">
                {d.cashflowIst.offen
                  ? CASHFLOW_OFFEN
                  : euroMitVorzeichen(d.cashflowIst.nachFinanzierungCent, true)}
              </Zeile>
            </dl>
          </li>
        ))}
      </ul>
      <PortionsEnde sichtbar={sichtbar} gesamt={details.length} was="Objekten" onMehr={mehr} />
    </>
  );
}

function Zeile({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <dt className="text-muted">{titel}</dt>
      <dd className="tabular m-0 text-right">{children}</dd>
    </div>
  );
}

/** Summenzeile wie am Fuß eines Kontoauszugs: vier Werte, darunter die Wege in die Einzelheiten (U-09). */
function Summe({ details }: { details: readonly ObjektDetail[] }) {
  const s = bestandSumme(details);
  const p = { spielId: SPIEL_ID };
  return (
    <section aria-label="Summe deines Bestands">
      <dl className="m-0 grid gap-x-8 border-t border-border-decor erweitert:grid-cols-4 erweitert:border-b">
        <SummenWert titel="Marktwert" zusatz="Mitte der Spanne">
          {euro(s.marktwertCent, true)}
        </SummenWert>
        <SummenWert titel="Restschuld" zusatz={s.beleihungText}>
          {euro(s.restschuldCent, true)}
        </SummenWert>
        <SummenWert
          titel="Cashflow im Monat"
          zusatz={s.cashflowOffen ? ERSTER_MONAT : `nach Finanzierung, ${monatLang(s.monat)}`}
          minus={s.cashflowCent < 0}
        >
          {s.cashflowOffen ? CASHFLOW_OFFEN : euroMitVorzeichen(s.cashflowCent, true)}
        </SummenWert>
        <SummenWert
          titel="Vermietet"
          zusatz={
            s.leer === 0
              ? 'nichts steht leer'
              : `${formatZahl(s.leer)} ${s.leer === 1 ? 'Einheit' : 'Einheiten'} ohne Miete`
          }
        >
          {formatZahl(s.vermietet)} von {formatZahl(s.einheiten)}
        </SummenWert>
      </dl>
      <p className="mt-3 mb-0 flex flex-wrap gap-x-6 gap-y-1">
        <Link to="/spiel/$spielId/bestand/einheiten" params={p} className={textLinkZiel}>
          Einheiten und Mieter
        </Link>
        <Link to="/spiel/$spielId/portfolio" params={p} className={textLinkZiel}>
          Portfolio vergleichen
        </Link>
        <Link to="/spiel/$spielId/kalender" params={p} className={textLinkZiel}>
          Fristen im Kalender
        </Link>
      </p>
    </section>
  );
}

function SummenWert({
  titel,
  zusatz,
  minus = false,
  children,
}: {
  titel: string;
  zusatz: string;
  minus?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-4 border-b border-border-decor py-2 erweitert:block erweitert:border-b-0 erweitert:py-3">
      <dt className="font-medium">
        {titel}
        <span className="block text-sm font-normal text-muted erweitert:hidden">{zusatz}</span>
      </dt>
      <dd
        className={`tabular m-0 text-right font-display text-2xl font-semibold erweitert:text-left ${minus ? 'text-critical' : ''}`}
      >
        {children}
        <span className="hidden font-sans text-sm font-normal text-muted erweitert:block">{zusatz}</span>
      </dd>
    </div>
  );
}
