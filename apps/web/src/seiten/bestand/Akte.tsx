import type { GeschlosseneAkte, Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useState } from 'react';
import { Wasserfall } from '../../komponenten/diagramme/Wasserfall.tsx';
import { knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { mangelName } from '../../spiel/gewerk.ts';
import { objektName, ortsname } from '../../spiel/namen.ts';
import { euro, euroMitVorzeichen, monatLang } from '../../spiel/texte.ts';
import { AKTE_TEXT, akteText, marktSeither } from './akte.ts';

/** Geschlossene Akte eines verkauften Objekts (Z27 T5): gekauft, gezahlt, verdient, übersehen. */
export function Akte({ stand, akte: a }: { stand: Spielstand; akte: GeschlosseneAkte }) {
  const [tabelle, setTabelle] = useState(false);
  const v = stand.verkauf.vollzogen[a.objektId] as Spielstand['verkauf']['vollzogen'][string];
  const teile = a.teile.filter((t) => t.cent !== 0);
  const text = akteText(a);
  const markt = marktSeither(a, ortsname(v.objekt.regionId));
  const spiel = { spielId: SPIEL_ID };
  return (
    <div className="max-w-5xl">
      <p className="mt-0 mb-1 text-sm">
        <Link to="/spiel/$spielId/bestand" params={spiel} className={textLinkZiel}>
          Bestand
        </Link>
      </p>
      <h1 className="mt-0 mb-1 text-3xl">Geschlossene Akte: {objektName(stand, a.objektId)}</h1>
      <p className="mt-0 mb-4 max-w-prose text-muted">
        {v.objekt.erbe ? 'Geerbt' : 'Gekauft'} im {monatLang(a.ab)}{' '}
        {v.objekt.erbe ? 'mit einem Wert von' : 'für'} {euro(a.einstandCent, true)}, verkauft im{' '}
        {monatLang(a.bis)} für {euro(a.verkaufspreisCent, true)}. Das Objekt gehört dir nicht mehr.
      </p>
      <p className="mt-0 mb-8 max-w-prose text-xl">{text}</p>

      <section aria-labelledby="akte-gewinn" className="mb-10">
        <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
          <h2 id="akte-gewinn" className="m-0 text-xl">
            Woraus der {a.gewinnCent >= 0 ? 'Gewinn' : 'Verlust'} besteht
          </h2>
          <button
            type="button"
            className={knopfUmriss}
            aria-pressed={tabelle}
            onClick={() => setTabelle(!tabelle)}
          >
            {tabelle ? 'Als Diagramm anzeigen' : 'Als Tabelle anzeigen'}
          </button>
        </div>
        {tabelle ? (
          <Betraege
            titel="Teile des Ergebnisses"
            zeilen={teile.map((t) => [AKTE_TEXT[t.teil].titel, t.cent, AKTE_TEXT[t.teil].was])}
            summe={['Ergebnis', a.gewinnCent]}
          />
        ) : (
          <Wasserfall
            zeilen={[
              ...teile.map((t) => ({
                schluessel: t.teil,
                label: AKTE_TEXT[t.teil].titel,
                art: 'delta' as const,
                wertCent: t.cent,
              })),
              { schluessel: 'GEWINN', label: 'Ergebnis', art: 'summe' as const, wertCent: a.gewinnCent },
            ]}
            beschreibung={text}
          />
        )}
        <p className="mt-3 mb-0 max-w-prose text-sm text-muted">
          Tilgung zählt nicht als Kosten: Das Geld kam mit dem Verkaufspreis zurück. Die Einkommensteuer auf
          die Mieten fehlt hier, weil das Finanzamt sie für alle Objekte zusammen rechnet.
        </p>
      </section>

      <div className="grid gap-x-12 gap-y-8 erweitert:grid-cols-2">
        <Abschnitt id="akte-erloes" titel="Was beim Verkauf aufs Konto kam">
          <Erloes v={v} />
        </Abschnitt>
        <div className="grid content-start gap-y-8">
          <Abschnitt id="akte-uebersehen" titel="Was du nie bemerkt hast">
            {a.uebersehen.length === 0 ? (
              <p className="m-0 max-w-prose">Nichts. Du kanntest jeden Mangel, der im Objekt steckte.</p>
            ) : (
              <>
                <ul className="m-0 list-none border-t border-border-decor p-0">
                  {a.uebersehen.map((m) => (
                    <li
                      key={`${m.code}-${m.bauteil ?? ''}`}
                      className="flex items-baseline justify-between gap-4 border-b border-border-decor py-2"
                    >
                      <span>{mangelName(m.code, m.bauteil)}</span>
                      <span className="tabular shrink-0">rund {euro(m.kostenCent, true)}</span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
                  Das steckte bis zum Verkauf im Objekt. Käufer finden so etwas bei ihrer Prüfung und bieten
                  entsprechend weniger.
                </p>
              </>
            )}
          </Abschnitt>
          {a.erwartung ? (
            <Abschnitt id="akte-erwartung" titel="Was du beim Kauf erwartet hast">
              <blockquote className="m-0 max-w-prose border-l-2 border-border-control pl-4">
                {a.erwartung}
              </blockquote>
            </Abschnitt>
          ) : null}
          {markt ? (
            <Abschnitt id="akte-markt" titel="Seit dem Verkauf">
              <p className="m-0 max-w-prose">{markt}</p>
            </Abschnitt>
          ) : null}
        </div>
      </div>

      <p className="mt-8 mb-0 flex flex-wrap gap-x-6 gap-y-1">
        <Link
          to="/spiel/$spielId/chronik"
          params={spiel}
          search={{ objekt: a.objektId } as never}
          className={textLinkZiel}
        >
          Alles, was mit dem Objekt passiert ist
        </Link>
        {v.objekt.erbe ? null : (
          <Link
            to="/spiel/$spielId/markt/$angebotId"
            params={{ ...spiel, angebotId: v.objekt.angebotId } as never}
            className={textLinkZiel}
          >
            Exposé von damals
          </Link>
        )}
      </p>
    </div>
  );
}

function Abschnitt({ id, titel, children }: { id: string; titel: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="mt-0 mb-2 text-xl">
        {titel}
      </h2>
      {children}
    </section>
  );
}

function Erloes({ v }: { v: Spielstand['verkauf']['vollzogen'][string] }) {
  const w = v.wasserfall;
  const zeilen: Array<[string, number]> = [
    ['Verkaufspreis', w.preisCent],
    ['Makler', -w.maklerCent],
    ['Inserat', -w.inseratCent],
    ['Notar und Löschung', -w.notarLoeschungCent],
    ['Restschuld der Bank', -w.restschuldCent],
    ['Vorfälligkeitsentschädigung', -w.vfeCent],
    ['Steuer auf den Gewinn', -w.steuerCent],
  ];
  return (
    <>
      <Betraege
        titel="Erlös des Verkaufs"
        zeilen={zeilen.filter(([, cent]) => cent !== 0)}
        summe={['Netto auf deinem Konto', w.nettoCent]}
      />
      {v.restschuldBleibtCent ? (
        <p className="mt-3 mb-0 max-w-prose text-critical">
          Der Erlös reichte nicht für die Restschuld. {euro(v.restschuldBleibtCent, true)} bleiben bei der
          Bank offen.
        </p>
      ) : null}
      <p className="mt-3 mb-0 max-w-prose text-sm text-muted">
        Die Steuer wird beim Vollzug als Schätzung gebucht und fließt in deine Steuererklärung ein.
      </p>
    </>
  );
}

/** Beträge wie auf einem Kontoauszug, mit Summe am Fuß. */
function Betraege({
  titel,
  zeilen,
  summe,
}: {
  titel: string;
  zeilen: ReadonlyArray<readonly [string, number, string?]>;
  summe: readonly [string, number];
}) {
  return (
    <table className="w-full max-w-3xl border-collapse text-left">
      <caption className="sr-only">{titel}</caption>
      <tbody>
        {zeilen.map(([name, cent, was]) => (
          <tr key={name} className="border-b border-border-decor align-top">
            <th scope="row" className="py-2 pr-4 font-normal">
              {name}
              {was ? <span className="block text-sm text-muted">{was}</span> : null}
            </th>
            <td className="tabular py-2 text-right whitespace-nowrap">{euroMitVorzeichen(cent, true)}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="border-t-2 border-fg font-semibold">
          <th scope="row" className="py-2 pr-4">
            {summe[0]}
          </th>
          <td className="tabular py-2 text-right whitespace-nowrap">{euroMitVorzeichen(summe[1], true)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
