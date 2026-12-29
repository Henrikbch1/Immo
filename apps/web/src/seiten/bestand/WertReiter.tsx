import { ertragZerlegen, type ObjektDetail, type Spielstand, type Welt, wertVerlauf } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Linien } from '../../komponenten/diagramme/Linien.tsx';
import { kurzEuro } from '../../komponenten/diagramme/skalen.ts';
import { Wasserfall } from '../../komponenten/diagramme/Wasserfall.tsx';
import { knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { euro, euroMitVorzeichen, monatKurz } from '../../spiel/texte.ts';
import { ertragText, sichtbareTeile, TEIL_TEXT, treiberText } from './wert.ts';

/** Reiter „Wertentwicklung“ (S-21, Z26 T5): woraus dein Ertrag besteht, und Marktwert gegen Restschuld seit der Übergabe. */
export function WertReiter({ stand, welt, d }: { stand: Spielstand; welt: Welt; d: ObjektDetail }) {
  const [tabelle, setTabelle] = useState(false);
  const z = useMemo(() => ertragZerlegen(stand, welt, d.objektId), [stand, welt, d.objektId]);
  const verlauf = useMemo(() => wertVerlauf(stand, welt, d.objektId), [stand, welt, d.objektId]);

  if (!z || verlauf.length < 2)
    return (
      <p className="m-0 max-w-prose text-muted">
        Der erste Monat mit diesem Objekt läuft noch. Nach „Weiter“ siehst du hier, woraus dein Ertrag besteht
        und wie sich der Wert entwickelt.
      </p>
    );

  const teile = sichtbareTeile(z);
  const heute = verlauf.at(-1) as (typeof verlauf)[number];
  const verschuldet = verlauf.some((p) => p.restschuldCent > 0);
  const text = ertragText(z, d.art);
  return (
    <div className="grid gap-10">
      <section aria-labelledby="ertrag-titel">
        <div className="mb-2 flex flex-wrap items-start justify-between gap-3">
          <h3 id="ertrag-titel" className="m-0 text-lg">
            Woraus dein Ertrag besteht
          </h3>
          <button
            type="button"
            className={knopfUmriss}
            aria-pressed={tabelle}
            onClick={() => setTabelle(!tabelle)}
          >
            {tabelle ? 'Als Diagramm anzeigen' : 'Als Tabelle anzeigen'}
          </button>
        </div>
        <p className="mt-0 mb-1 max-w-prose">{text}</p>
        <p className="mt-0 mb-3 max-w-prose text-muted">{treiberText(z)}</p>
        {tabelle ? (
          <table className="w-full max-w-3xl border-collapse text-left">
            <caption className="sr-only">Teile des Ertrags seit der Übergabe</caption>
            <thead>
              <tr className="border-b border-border-control text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Teil
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Betrag
                </th>
              </tr>
            </thead>
            <tbody>
              {teile.map((t) => (
                <tr key={t.teil} className="border-b border-border-decor align-top">
                  <th scope="row" className="py-2 pr-4 font-normal">
                    {TEIL_TEXT[t.teil].titel}
                    <span className="block text-sm text-muted">{TEIL_TEXT[t.teil].was}</span>
                  </th>
                  <td className="tabular py-2 text-right">{euroMitVorzeichen(t.cent, true)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-fg font-semibold">
                <th scope="row" className="py-2 pr-4">
                  Ertrag vor Steuern
                </th>
                <td className="tabular py-2 text-right">{euroMitVorzeichen(z.ertragCent, true)}</td>
              </tr>
            </tfoot>
          </table>
        ) : (
          <Wasserfall
            zeilen={[
              ...teile.map((t) => ({
                schluessel: t.teil,
                label: TEIL_TEXT[t.teil].titel,
                art: 'delta' as const,
                wertCent: t.cent,
              })),
              { schluessel: 'ERTRAG', label: 'Ertrag', art: 'summe' as const, wertCent: z.ertragCent },
            ]}
            beschreibung={text}
          />
        )}
        <p className="mt-3 mb-0 max-w-prose text-sm text-muted">
          {z.getilgtCent > 0
            ? `Getilgt hast du bisher ${euro(z.getilgtCent, true)}. Das zählt hier nicht mit: Das Geld ist nicht weg, es steckt jetzt im Objekt. `
            : ''}
          Der Wert ist geschätzt. Beim Verkauf gehen noch Kosten und vielleicht Steuern ab,{' '}
          <Link
            to="/spiel/$spielId/bestand/$objektId/verkauf"
            params={{ spielId: SPIEL_ID, objektId: d.objektId } as never}
            className={textLink}
          >
            das rechnet der Verkauf vor
          </Link>
          .
        </p>
      </section>

      <section aria-labelledby="verlauf-titel">
        <h3 id="verlauf-titel" className="mt-0 mb-1 text-lg">
          {verschuldet ? 'Marktwert und Restschuld' : 'Marktwert'}
        </h3>
        <p className="mt-0 mb-3 max-w-prose">
          {verschuldet
            ? `Der Abstand zwischen beiden Linien gehört dir: heute rund ${euro(heute.wertCent - heute.restschuldCent, true)}.`
            : `Heute rund ${euro(heute.wertCent, true)}, ohne Schulden darauf.`}
        </p>
        {tabelle ? (
          <table className="tabular w-full max-w-2xl border-collapse text-right">
            <caption className="sr-only">Marktwert und Restschuld je Quartal</caption>
            <thead>
              <tr className="border-b border-border-control text-sm text-muted">
                <th scope="col" className="py-2 pr-2 text-left font-medium">
                  Monat
                </th>
                <th scope="col" className="py-2 pr-2 font-medium">
                  Marktwert
                </th>
                <th scope="col" className="py-2 font-medium">
                  Restschuld
                </th>
              </tr>
            </thead>
            <tbody>
              {verlauf.map((p) => (
                <tr key={p.monat} className="border-b border-border-decor">
                  <th scope="row" className="py-2 pr-2 text-left font-normal">
                    {monatKurz(p.monat)}
                  </th>
                  <td className="py-2 pr-2">{euro(p.wertCent, true)}</td>
                  <td className="py-2">{euro(p.restschuldCent, true)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <Linien
            punkte={verlauf.map((p) => ({
              monat: p.monat,
              werte: verschuldet ? [p.wertCent, p.restschuldCent] : [p.wertCent],
            }))}
            reihen={verschuldet ? ['Marktwert', 'Restschuld'] : ['Marktwert']}
            format={(w) => euro(w, true)}
            achse={kurzEuro}
            beschreibung={`Marktwert${verschuldet ? ' und Restschuld' : ''} seit der Übergabe. Die Beträge stehen in der Tabelle.`}
          />
        )}
      </section>
    </div>
  );
}
