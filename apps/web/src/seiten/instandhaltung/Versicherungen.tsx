import { useState } from 'react';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { useBefehl } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE } from '../../spiel/texte.ts';
import type { InstandhaltungAnsicht } from './ansicht.ts';

const EINS = 10_000;

/** Abschnitt Versicherungen: Policen mit Deckungsumfang, Leerstand melden, Schadenfälle mit Deckungsergebnis. */
export function Versicherungen({ a, onFertig }: { a: InstandhaltungAnsicht; onFertig: (t: string) => void }) {
  const befehl = useBefehl();
  const [fehler, setFehler] = useState('');
  const los = (daten: Parameters<typeof befehl>[0], ok: string) => {
    const r = befehl(daten);
    if (r.ok) {
      setFehler('');
      onFertig(ok);
    } else setFehler(FEHLER_TEXTE[r.fehler.code]);
  };
  return (
    <section aria-labelledby="versicherung-titel" className="mt-10">
      <h2 id="versicherung-titel" className="mt-0 mb-1 text-xl">
        Versicherungen
      </h2>
      {fehler ? (
        <p role="alert" className="mt-0 mb-2 text-critical">
          ✕ {fehler}
        </p>
      ) : null}

      {a.policen.length === 0 ? (
        <p className="m-0 max-w-prose text-muted">
          Du hast keine eigene Police. Ohne Versicherung trägst du jeden Schaden selbst.
        </p>
      ) : (
        <Scrollbereich name="Deine Versicherungen">
          <table className="w-full min-w-[40rem] border-collapse text-left">
            <caption className="sr-only">Versicherungen mit Deckung, Prämie und Selbstbehalt</caption>
            <thead>
              <tr className="border-b border-border-decor text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Versicherung
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Prämie im Jahr
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Selbstbehalt
                </th>
                <th scope="col" className="py-2 font-medium">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {a.policen.map((p) => (
                <tr key={p.id} className="border-b border-border-decor align-top">
                  <th scope="row" className="py-2 pr-4 text-left font-[inherit]">
                    {p.name}
                    <span className="block max-w-xs text-sm font-normal text-muted">{p.deckung}</span>
                  </th>
                  <td className="tabular py-2 pr-4 text-right">{euro(p.praemieJahrCent, true)}</td>
                  <td className="tabular py-2 pr-4 text-right">{euro(p.selbstbehaltCent, true)}</td>
                  <td className="py-2">
                    {p.statusText}
                    {p.umlagefaehig ? (
                      <span className="block text-sm text-muted">Umlagefähig als Betriebskosten Nr. 13</span>
                    ) : null}
                    {p.kuendbar ? (
                      <button
                        type="button"
                        className={`${knopfUmriss} mt-1`}
                        onClick={() =>
                          los({ typ: 'policeKuendigen', policeId: p.id }, `${p.name} gekündigt.`)
                        }
                      >
                        {p.name} kündigen
                      </button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Scrollbereich>
      )}

      {a.policenAngebot.length > 0 ? (
        <>
          <h3 className="mt-6 mb-2 text-lg">Abschließen</h3>
          <ul className="m-0 grid max-w-prose list-none gap-3 p-0">
            {a.policenAngebot.map((p) => (
              <li key={p.art} className="border-t border-border-decor pt-2">
                <p className="m-0 font-medium">{p.name}</p>
                <p className="m-0 text-sm text-muted">{p.deckung}</p>
                <p className="mt-1 mb-2 text-sm">
                  Prämie {euro(p.praemieJahrCent, true)} im Jahr, Selbstbehalt{' '}
                  {euro(p.selbstbehaltCent, true)}, volle Versicherungssumme.
                </p>
                <button
                  type="button"
                  className={knopfUmriss}
                  onClick={() =>
                    los(
                      { typ: 'policeAbschliessen', objektId: a.objektId, art: p.art, summeAnteilBp: EINS },
                      `${p.name} abgeschlossen.`,
                    )
                  }
                >
                  {p.name} für {euro(p.praemieJahrCent, true)} im Jahr abschließen
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}

      <h3 className="mt-6 mb-2 text-lg">Leerstand</h3>
      {a.leerstandMelden ? (
        <div className="max-w-prose">
          <p className="mt-0 mb-2">
            Die Wohnung steht seit{' '}
            {a.leerstandMelden.monate === 1 ? '1 Monat' : `${a.leerstandMelden.monate} Monaten`} leer. Viele
            Versicherer verlangen die Meldung längerer Leerstände. Wer nicht meldet, bekommt bei einem Schaden
            weniger.
          </p>
          <button
            type="button"
            className={knopfPrimaer}
            onClick={() => los({ typ: 'leerstandMelden', objektId: a.objektId }, 'Leerstand gemeldet.')}
          >
            Leerstand melden
          </button>
        </div>
      ) : (
        <p className="m-0 max-w-prose text-muted">
          {a.leerstandGemeldet
            ? 'Der Leerstand ist gemeldet. Die Meldung gilt, bis du wieder vermietest.'
            : 'Die Wohnung ist vermietet. Eine Meldung ist nicht nötig.'}
        </p>
      )}

      <h3 className="mt-6 mb-2 text-lg">Schadenfälle</h3>
      {a.schaeden.length === 0 ? (
        <p className="m-0 max-w-prose text-muted">Bisher gab es keinen Schaden.</p>
      ) : (
        <ul className="m-0 grid max-w-prose list-none gap-4 p-0">
          {a.schaeden.map((x) => (
            <li key={x.id} className="border-t border-border-decor pt-2">
              <p className="m-0 font-medium">{x.titel}</p>
              <p className="m-0 text-sm">
                Schaden {euro(x.betragCent, true)}. {x.statusText}.{x.offen ? ` ${x.frist}.` : ''}
              </p>
              {x.deckungText ? <p className="mt-1 mb-0 text-sm text-muted">{x.deckungText}</p> : null}
              {x.leistungCent !== null && x.leistungCent > 0 ? (
                <p className="mt-0 mb-0 text-sm">Der Versicherer zahlt {euro(x.leistungCent, true)}.</p>
              ) : null}
              {x.offen ? (
                <div className="mt-2 flex flex-wrap gap-3">
                  <button
                    type="button"
                    className={knopfPrimaer}
                    onClick={() => los({ typ: 'schadenMelden', schadenId: x.id }, 'Schaden gemeldet.')}
                  >
                    Beim Versicherer melden
                  </button>
                  <button
                    type="button"
                    className={knopfUmriss}
                    onClick={() =>
                      los({ typ: 'schadenSelbstTragen', schadenId: x.id }, 'Schaden selbst getragen.')
                    }
                  >
                    Selbst tragen
                  </button>
                </div>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
