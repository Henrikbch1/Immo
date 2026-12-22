import {
  pw,
  type Spielstand,
  type StressAnnahme,
  type StressErgebnis,
  stressLaeufe,
  stresstestInAbschnitten,
  stressVoreinstellungen,
} from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Bandverlauf } from '../../komponenten/diagramme/Bandverlauf.tsx';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { objektName } from '../../spiel/namen.ts';
import { zeitscheiben } from '../../spiel/takt.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { auswertung, bandPunkte, tabellenZeilen, treiberZeilen } from './ansicht.ts';

/** S-32 Szenario-Labor: Annahmen wählen, den Stresstest auf einer Kopie deines Spielstands laufen lassen, Ergebnis lesen. */
export function Labor() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Szenario-Labor" laedt={ladezustand === 'laedt'} />;
  return <LaborMitSpiel stand={stand} />;
}

function LaborMitSpiel({ stand }: { stand: Spielstand }) {
  const welt = useMemo(() => weltDerApp(), []);
  const annahmen = useMemo<StressAnnahme[]>(() => stressVoreinstellungen(stand), [stand]);
  const [gewaehlt, setGewaehlt] = useState<ReadonlySet<string>>(new Set(['ZINS']));
  const [laeuft, setLaeuft] = useState<{ fertig: number; gesamt: number } | null>(null);
  const [ergebnis, setErgebnis] = useState<StressErgebnis | null>(null);
  const [fehler, setFehler] = useState(false);
  const [tabelle, setTabelle] = useState(false);
  /** Laufende Rechnung; ein Abbruch beendet sie wirklich, statt nur ihr Ergebnis zu verwerfen. */
  const lauf = useRef<AbortController | null>(null);
  const ergebnisRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (ergebnis) ergebnisRef.current?.focus();
  }, [ergebnis]);
  // Verlassen der Seite bricht ab; nach „Weiter“ gehören Rechnung und Ergebnis zu einem alten Stand.
  useEffect(
    () => () => {
      lauf.current?.abort();
      setLaeuft(null);
      setErgebnis(null);
    },
    [stand],
  );

  const aktive = annahmen.filter((a) => gewaehlt.has(a.id));
  const wechsle = (id: string) => {
    const n = new Set(gewaehlt);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    setGewaehlt(n);
    // Ein laufender Test gehört zur alten Auswahl: abbrechen, damit kein fremdes Ergebnis unter der neuen Auswahl steht.
    lauf.current?.abort();
    setLaeuft(null);
    setErgebnis(null);
    setFehler(false);
  };
  const starte = async () => {
    lauf.current?.abort();
    const mein = new AbortController();
    lauf.current = mein;
    setErgebnis(null);
    setFehler(false);
    setLaeuft({ fertig: 0, gesamt: stressLaeufe(aktive, pw('stress.pfade')) });
    try {
      const r = await stresstestInAbschnitten(stand, welt, aktive, {
        pause: zeitscheiben(),
        abbruch: mein.signal,
        fortschritt: (fertig, gesamt) => setLaeuft({ fertig, gesamt }),
      });
      if (r) setErgebnis(r);
    } catch (e) {
      console.error('Simulation abgebrochen', e);
      if (!mein.signal.aborted) setFehler(true);
    } finally {
      if (!mein.signal.aborted) setLaeuft(null);
    }
  };

  const punkte = ergebnis ? bandPunkte(ergebnis) : [];
  const a = ergebnis ? auswertung(ergebnis) : null;
  const reserve = stand.einstellungen.reserveSchwelleCent;

  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 mb-1 text-3xl">Szenario-Labor</h1>
      <p role="note" className="mt-0 mb-4 max-w-prose border-l-4 border-border-control bg-surface px-3 py-2">
        Simulation außerhalb deines Spielstands. Nichts, was du hier probierst, verändert dein Spiel.
      </p>

      <section aria-labelledby="lab-annahmen" className="mb-6">
        <h2 id="lab-annahmen" className="mt-0 mb-2 text-xl">
          Annahmen
        </h2>
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-1 text-muted">
            Wähle, was du durchspielen willst. Mehrere gelten zusammen.
          </legend>
          {annahmen.map((x) => (
            <label
              key={x.id}
              className="flex min-h-11 cursor-pointer items-center gap-3 rounded-bedien p-2 hover:bg-surface"
            >
              <input
                type="checkbox"
                checked={gewaehlt.has(x.id)}
                onChange={() => wechsle(x.id)}
                className="size-5 shrink-0"
              />
              <span>{x.titel}</span>
            </label>
          ))}
        </fieldset>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <button
            type="button"
            className={knopfPrimaer}
            onClick={() => {
              if (laeuft === null) void starte();
            }}
            aria-disabled={laeuft !== null}
          >
            {ergebnis ? 'Noch einmal rechnen' : 'Simulation starten'}
          </button>
          {laeuft ? (
            <p role="status" className="m-0">
              <progress
                value={laeuft.fertig}
                max={laeuft.gesamt}
                className="mr-2 align-middle accent-primary"
              />
              Rechne {laeuft.fertig} von {laeuft.gesamt} Läufen.
            </p>
          ) : null}
        </div>
        {fehler ? (
          <p role="alert" className="mt-3 mb-0 max-w-prose">
            Die Simulation ließ sich für diesen Spielstand nicht rechnen. Dein Spiel ist davon nicht
            betroffen.
          </p>
        ) : null}
        {aktive.length === 0 ? (
          <p className="mt-2 mb-0 text-muted">
            Ohne Annahme zeigt die Rechnung nur den normalen Verlauf deiner Zahlen.
          </p>
        ) : null}
      </section>

      {ergebnis && a ? (
        <section aria-labelledby="lab-ergebnis">
          <h2 id="lab-ergebnis" ref={ergebnisRef} tabIndex={-1} className="mt-0 mb-2 text-xl">
            Ergebnis
          </h2>
          <ul className="m-0 mb-4 max-w-prose list-none p-0">
            <li className="py-1" aria-live="polite">
              {a.reichweite}
            </li>
            <li className="py-1">{a.unterschreitung}</li>
            <li className="py-1">{a.reserve}</li>
          </ul>
          <h3 className="mt-0 mb-1 text-lg">Girokonto über {ergebnis.horizontMonate} Monate</h3>
          <p className="mt-0 mb-2 text-muted">
            Das Band zeigt den ungünstigen und den günstigen Fall von {ergebnis.pfade} Marktverläufen, die
            Linie die Mitte.
          </p>
          <button
            type="button"
            className={`${knopfUmriss} mb-2`}
            aria-pressed={tabelle}
            onClick={() => setTabelle(!tabelle)}
          >
            {tabelle ? 'Diagramm zeigen' : 'Konto als Tabelle zeigen'}
          </button>
          {tabelle ? (
            <div className="max-h-96 overflow-auto">
              <table className="tabular w-full border-collapse">
                <caption className="sr-only">
                  Girokonto im Verlauf, pessimistisch, Mitte und optimistisch
                </caption>
                <thead>
                  <tr className="text-left">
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
                  {tabellenZeilen(punkte).map((z) => (
                    <tr key={z.monat} className="border-t border-border">
                      <th scope="row" className="py-1 text-left font-normal">
                        {z.monat}
                      </th>
                      <td className="py-1 text-right">{z.pessimistisch}</td>
                      <td className="py-1 text-right">{z.mitte}</td>
                      <td className="py-1 text-right">{z.optimistisch}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Bandverlauf
              punkte={punkte}
              referenzCent={reserve}
              referenzName="Reserve-Schwelle"
              beschreibung={`Girokonto über ${ergebnis.horizontMonate} Monate als Band. ${a.unterschreitung} ${a.reserve}`}
            />
          )}

          {ergebnis.betroffen.length > 0 ? (
            <div className="mt-6">
              <h3 className="mt-0 mb-1 text-lg">Betroffene Objekte</h3>
              <ul className="m-0 list-none p-0">
                {ergebnis.betroffen.map((o) => (
                  <li key={o.objektId} className="border-t border-border py-2">
                    <Link
                      to="/spiel/$spielId/bestand/$objektId"
                      params={{ spielId: SPIEL_ID, objektId: o.objektId } as never}
                      className="text-primary underline hover:no-underline"
                    >
                      {objektName(stand, o.objektId)}
                    </Link>
                    : {o.gruende.includes('ZINSBINDUNG') ? 'Zinsbindung endet im Horizont. ' : ''}
                    {o.gruende.includes('NEGATIV')
                      ? `Monatscashflow danach ${euro(o.cashflowMonatCent, true)}.`
                      : ''}
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {ergebnis.treiber.length > 0 ? (
            <div className="mt-6">
              <h3 className="mt-0 mb-1 text-lg">Was am stärksten wirkt</h3>
              <ul className="m-0 list-none p-0">
                {treiberZeilen(ergebnis.treiber).map((t) => (
                  <li key={t.id} className="border-t border-border py-2">
                    <p className="m-0">{t.titel}</p>
                    <div className="my-1 h-2 max-w-md rounded-bedien bg-surface" aria-hidden>
                      <div className="h-2 rounded-bedien bg-critical" style={{ width: `${t.anteil}%` }} />
                    </div>
                    <p className="tabular m-0 text-muted">{t.text}</p>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
          <p className="mt-6 max-w-prose text-muted">
            Die Rechnung nimmt deinen Stand im {monatLang(stand.uhr.monat)} und rechnet ihn mit anderen
            Marktverläufen weiter. Sie ist eine Spannweite, keine Vorhersage.
          </p>
        </section>
      ) : null}
    </div>
  );
}
