import {
  type Liquiditaetsprognose,
  liquiditaetsprognoseInAbschnitten,
  type Spielstand,
} from '@immo/sim-core';
import { useEffect, useMemo, useState } from 'react';
import { Bandverlauf } from '../../komponenten/diagramme/Bandverlauf.tsx';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { zeitscheiben } from '../../spiel/takt.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';

/**
 * Prognose als Band (S-27): die nächsten zwölf Monate über mehrere Marktverläufe, mit der Reserve-Schwelle als Linie.
 * Die Rechnung läuft nach dem ersten Zeichnen in kurzen Zeitscheiben, damit die Seite bedienbar bleibt. Ein neuer Stand oder
 * das Verlassen der Seite bricht sie ab.
 */

export function Prognose({ stand }: { stand: Spielstand }) {
  const welt = useMemo(() => weltDerApp(), []);
  const [p, setP] = useState<Liquiditaetsprognose | null>(null);
  const [fehler, setFehler] = useState(false);
  const [tabelle, setTabelle] = useState(false);
  useEffect(() => {
    const abbruch = new AbortController();
    setP(null);
    setFehler(false);
    // Erst zeichnen lassen, dann rechnen: sonst liegt der erste Monatsschritt noch vor dem ersten Bild.
    const start = setTimeout(() => {
      liquiditaetsprognoseInAbschnitten(stand, welt, { pause: zeitscheiben(), abbruch: abbruch.signal })
        .then((x) => {
          if (x && !abbruch.signal.aborted) setP(x);
        })
        .catch((e: unknown) => {
          console.error('Prognose abgebrochen', e);
          if (!abbruch.signal.aborted) setFehler(true);
        });
    }, 0);
    return () => {
      clearTimeout(start);
      abbruch.abort();
    };
  }, [stand, welt]);

  if (!p) {
    return (
      <section aria-labelledby="prognose-titel" className="mt-8">
        <h3 id="prognose-titel" className="mt-0 mb-2 text-lg">
          Prognose für die nächsten zwölf Monate
        </h3>
        {fehler ? (
          <p role="alert" className="m-0 max-w-prose">
            Die Prognose ließ sich für diesen Spielstand nicht rechnen. Dein Spiel ist davon nicht betroffen,
            alle anderen Zahlen auf dieser Seite stimmen weiter.
          </p>
        ) : (
          <p role="status" className="m-0 text-muted">
            Die Prognose wird gerechnet.
          </p>
        )}
      </section>
    );
  }
  const punkte = p.monate.map((m, i) => ({
    monat: m as number,
    p10Cent: p.pessimistischCent[i] ?? 0,
    p50Cent: p.realistischCent[i] ?? 0,
    p90Cent: p.optimistischCent[i] ?? 0,
  }));
  const letzte = punkte.at(-1);
  const text =
    stand.konten.giroCent < p.reserveCent
      ? 'Dein Konto liegt schon jetzt unter deiner Reserve-Schwelle.'
      : p.reserveUnterschrittenAb !== undefined
        ? `Im ungünstigen Fall liegt dein Konto ab ${monatLang(p.reserveUnterschrittenAb)} unter deiner Reserve-Schwelle.`
        : 'Im ungünstigen Fall bleibt dein Konto über deiner Reserve-Schwelle.';
  return (
    <section aria-labelledby="prognose-titel" className="mt-8">
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h3 id="prognose-titel" className="m-0 text-lg">
          Prognose für die nächsten zwölf Monate
        </h3>
        <button
          type="button"
          className={knopfUmriss}
          aria-pressed={tabelle}
          onClick={() => setTabelle(!tabelle)}
        >
          {tabelle ? 'Prognose als Diagramm anzeigen' : 'Prognose als Tabelle anzeigen'}
        </button>
      </div>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        {text} Das Band zeigt den ungünstigen und den günstigen Fall, die Linie die Mitte. Es ist eine
        Spannweite, keine Vorhersage.
      </p>
      {tabelle ? (
        <table className="tabular w-full max-w-2xl border-collapse text-left">
          <caption className="sr-only">Prognose des Girokontos je Monat</caption>
          <thead>
            <tr>
              <th scope="col" className="py-1">
                Monat
              </th>
              <th scope="col" className="py-1 text-right">
                Pessimistisch
              </th>
              <th scope="col" className="py-1 text-right">
                Mitte
              </th>
              <th scope="col" className="py-1 text-right">
                Optimistisch
              </th>
            </tr>
          </thead>
          <tbody>
            {punkte.map((x) => (
              <tr key={x.monat} className="border-t border-border">
                <th scope="row" className="py-1 font-normal">
                  {monatLang(x.monat as never)}
                </th>
                <td className="py-1 text-right">{euro(x.p10Cent, true)}</td>
                <td className="py-1 text-right">{euro(x.p50Cent, true)}</td>
                <td className="py-1 text-right">{euro(x.p90Cent, true)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <Bandverlauf
          punkte={punkte}
          referenzCent={p.reserveCent}
          referenzName="Reserve-Schwelle"
          beschreibung={`Prognose des Girokontos über zwölf Monate. ${text}${letzte ? ` Am Ende liegt die Mitte bei ${euro(letzte.p50Cent, true)}.` : ''}`}
        />
      )}
    </section>
  );
}
