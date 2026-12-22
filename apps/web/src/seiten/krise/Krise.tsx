import type { BefehlDaten, Glaeubiger, Spielstand } from '@immo/sim-core';
import { useMemo, useState } from 'react';
import { CheckpointListe } from '../../komponenten/CheckpointListe.tsx';
import { Kennzahl } from '../../komponenten/Kennzahl.tsx';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { zeigeCheckpoints } from '../../lernpfad/checkpoints.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { GLAEUBIGER_NAME, krisenAnsicht, lehren, type OptionKarte, zeitstrahl } from './ansicht.ts';

/** O-08 Krisen-Flow und S-43 Krisen-Analyse nach dem Lauf-Ende (03 §3.6). */
export function Krise() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Krise" laedt={ladezustand === 'laedt'} />;
  return <KriseMitSpiel stand={stand} />;
}

function KriseMitSpiel({ stand }: { stand: Spielstand }) {
  const welt = useMemo(() => weltDerApp(), []);
  const a = useMemo(() => krisenAnsicht(stand, welt), [stand, welt]);
  const fuehreAus = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  const [offen, setOffen] = useState<string | null>(null);

  const ausfuehren = (daten: BefehlDaten) => {
    const r = fuehreAus(daten);
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
    if (r.ok) setOffen(null);
  };

  if (a.lauflende) return <Analyse stand={stand} />;

  const waehle = (o: OptionKarte) => {
    if (o.art === 'STUNDUNG') {
      const d = Object.values(stand.darlehen).find((x) => x.status === 'AUSGEZAHLT');
      if (!d) return setFehler('Du hast kein laufendes Darlehen, das die Bank stunden könnte.');
      return ausfuehren({ typ: 'stundungBeantragen', darlehenId: d.id });
    }
    if (o.art === 'VERKAUF' && o.objektId)
      return ausfuehren({ typ: 'freihandverkauf', objektId: o.objektId });
    return ausfuehren({ typ: 'optionWaehlen', optionId: o.id, annehmen: true });
  };

  const verschiebe = (i: number, d: -1 | 1) => {
    const r = [...a.prioritaet];
    const j = i + d;
    if (j < 0 || j >= r.length) return;
    [r[i], r[j]] = [r[j] as Glaeubiger, r[i] as Glaeubiger];
    ausfuehren({ typ: 'prioritaetSetzen', reihenfolge: r });
  };

  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 mb-1 text-3xl">Krise</h1>
      <p className="mt-0 mb-5 max-w-prose text-muted">
        {a.ruhig
          ? 'Im Moment ist nichts zu tun. Diese Seite füllt sich, wenn dein Geld knapp wird.'
          : 'Hier siehst du, wo du stehst, was die Bank als Nächstes tut und welche Wege du hast. Jeder Weg zeigt vorher, was er bringt.'}
      </p>

      <section aria-labelledby="krise-lage" className="mb-8">
        <h2 id="krise-lage" className="mt-0 mb-2 text-xl">
          Deine Lage: Stufe {a.stufeNr} von 4, {a.name}
        </h2>
        <p className="mt-0 mb-3 max-w-prose">{a.erklaerung}</p>
        <dl className="tabular m-0 grid max-w-xl grid-cols-1 gap-3 sm:grid-cols-2">
          <Kennzahl titel="Reichweite deiner Reserve" wert={a.reichweite} status="ABGELEITET" />
          <Kennzahl titel="Überziehungsrahmen" wert={a.dispoText} status="GESCHÄTZT" />
        </dl>
        {a.dispoAnteilProzent > 0 ? (
          <div
            className="mt-3 max-w-xl"
            role="img"
            aria-label={`Rahmen zu ${a.dispoAnteilProzent} Prozent genutzt`}
          >
            <div className="h-2 rounded-bedien bg-surface">
              <div className="h-2 rounded-bedien bg-critical" style={{ width: `${a.dispoAnteilProzent}%` }} />
            </div>
          </div>
        ) : null}
        {a.rueckstaende.length > 0 ? (
          <table className="tabular mt-4 w-full max-w-md border-collapse">
            <caption className="mb-1 text-left font-medium">Offene Zahlungen</caption>
            <tbody>
              {a.rueckstaende.map((r) => (
                <tr key={`${r.name}-${r.seit}`} className="border-b border-border">
                  <th scope="row" className="py-2 pr-4 text-left font-normal">
                    {r.name}, seit {r.seit}
                  </th>
                  <td className="py-2 text-right">{r.betrag}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </section>

      <section aria-labelledby="krise-bank" className="mb-8">
        <h2 id="krise-bank" className="mt-0 mb-2 text-xl">
          Was die Bank tut
        </h2>
        {a.ruhig ? null : (
          <ol className="m-0 flex max-w-xl list-none flex-col gap-1 p-0">
            {a.bank.map((s, i) => (
              <li
                key={s.name}
                aria-current={s.stand === 'aktuell' ? 'step' : undefined}
                className={`flex min-h-11 items-center gap-3 border-l-4 px-3 ${s.stand !== 'aktuell' ? 'border-border' : i === 0 ? 'border-primary bg-surface font-medium' : 'border-critical bg-surface font-medium'}`}
              >
                <span>{s.name}</span>
                <span className="text-muted">
                  {s.stand === 'erledigt'
                    ? 'erreicht'
                    : s.stand === 'aktuell'
                      ? `jetzt${s.monat !== undefined ? ` seit ${monatLang(s.monat)}` : ''}`
                      : 'noch offen'}
                </span>
              </li>
            ))}
          </ol>
        )}
        <p className={`${a.ruhig ? 'mt-0' : 'mt-3'} mb-0 max-w-prose`}>{a.nichtsTun}</p>
      </section>

      <section aria-labelledby="krise-optionen" className="mb-8">
        <h2 id="krise-optionen" className="mt-0 mb-1 text-xl">
          Deine Optionen
        </h2>
        {a.ruhig ? (
          <Ruhig optionen={a.optionen} />
        ) : (
          <>
            <p className="mt-0 mb-3 max-w-prose text-muted">
              Die Bank kündigt erst, wenn du über jede Option entschieden hast. Nichts zu tun ist auch eine
              Entscheidung, und die Folgen stehen weiter unten.
            </p>
            {fehler ? (
              <p role="alert" className="mb-3 max-w-prose text-critical">
                {fehler}
              </p>
            ) : null}
            <ul className="m-0 grid list-none grid-cols-1 gap-4 p-0 md:grid-cols-2">
              {a.optionen.map((o) => (
                <li key={o.key} className="flex flex-col rounded-blatt border border-border bg-raised p-4">
                  <h3 className="mt-0 mb-1 text-lg">{o.titel}</h3>
                  <p className="mt-0 mb-3">{o.beschreibung}</p>
                  <dl className="tabular m-0 mb-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-1">
                    {o.folgen.map((f) => (
                      <div key={f.label} className="contents">
                        <dt className="text-muted">{f.label}</dt>
                        <dd className="m-0 text-right">{f.wert}</dd>
                      </div>
                    ))}
                  </dl>
                  <div className="mt-auto flex flex-wrap gap-2">
                    {o.status === 'VERFUEGBAR' ? (
                      <>
                        {offen === o.key ? (
                          <button type="button" className={knopfPrimaer} onClick={() => waehle(o)}>
                            Ja, jetzt so entscheiden
                          </button>
                        ) : (
                          <button type="button" className={knopfPrimaer} onClick={() => setOffen(o.key)}>
                            Das prüfen und wählen
                          </button>
                        )}
                        <button
                          type="button"
                          className={knopfUmriss}
                          onClick={() =>
                            ausfuehren({ typ: 'optionWaehlen', optionId: o.id, annehmen: false })
                          }
                        >
                          {o.art === 'VERKAUF' && a.optionen.filter((x) => x.art === 'VERKAUF').length > 1
                            ? 'Ablehnen für alle Objekte'
                            : 'Ablehnen'}
                        </button>
                      </>
                    ) : (
                      <p className="m-0 font-medium">{o.status === 'GEWAEHLT' ? 'Gewählt' : 'Abgelehnt'}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {a.alleEntschieden ? null : (
              <p className="mt-3 max-w-prose">
                Noch nicht entschieden. Nimmst du nichts an, gilt: {a.nichtsTun}
              </p>
            )}
          </>
        )}
      </section>

      <section aria-labelledby="krise-prio" className="mb-8">
        <h2 id="krise-prio" className="mt-0 mb-1 text-xl">
          Zahlungsreihenfolge
        </h2>
        <p className="mt-0 mb-3 max-w-prose text-muted">
          Reicht das Geld nicht für alles, wird von oben nach unten gezahlt. Wer ganz unten steht, bleibt
          zuerst offen.
        </p>
        <ol className="m-0 max-w-md list-decimal pl-6">
          {a.prioritaet.map((g, i) => (
            <li key={g} className="py-1">
              <div className="flex items-center justify-between gap-3">
                <span>{GLAEUBIGER_NAME[g]}</span>
                <span className="flex gap-1">
                  <button
                    type="button"
                    className={knopfUmriss}
                    aria-label={`${GLAEUBIGER_NAME[g]} hoch`}
                    disabled={i === 0}
                    onClick={() => verschiebe(i, -1)}
                  >
                    Hoch
                  </button>
                  <button
                    type="button"
                    className={knopfUmriss}
                    aria-label={`${GLAEUBIGER_NAME[g]} runter`}
                    disabled={i === a.prioritaet.length - 1}
                    onClick={() => verschiebe(i, 1)}
                  >
                    Runter
                  </button>
                </span>
              </div>
            </li>
          ))}
        </ol>
      </section>

      {zeigeCheckpoints(stand) ? (
        <CheckpointListe max={3} ueberschriftId="krise-zurueck" />
      ) : (
        <section aria-labelledby="krise-zurueck" className="mb-4">
          <h2 id="krise-zurueck" className="mt-0 mb-1 text-xl">
            Zurück zum Entscheidungspunkt
          </h2>
          <p className="mt-0 max-w-prose text-muted">
            Checkpoints gibt es nur im Lernmodus (Hilfestufe 1). In dieser Hilfestufe hilft dir die
            Rückgängig-Funktion für den letzten Schritt.
          </p>
        </section>
      )}
    </div>
  );
}

/** Stufe 0: Notwege sind hier kein Angebot, nur benannt. Was du schon gewählt hast, bleibt stehen. */
function Ruhig({ optionen }: { optionen: readonly OptionKarte[] }) {
  const gewaehlt = optionen.filter((o) => o.status === 'GEWAEHLT');
  return (
    <>
      <p className="mt-0 mb-0 max-w-prose">
        Sinkt deine Reserve unter sechs Monate, stehen hier Wege heraus: Rate stunden, ein Objekt verkaufen,
        Nebenjob, Familiendarlehen. Bis dahin brauchst du keinen davon.
      </p>
      {gewaehlt.length > 0 ? (
        <p className="mt-2 mb-0 max-w-prose">Schon gewählt: {gewaehlt.map((o) => o.titel).join(', ')}.</p>
      ) : null}
    </>
  );
}

function Analyse({ stand }: { stand: Spielstand }) {
  const strahl = useMemo(() => zeitstrahl(stand), [stand]);
  const l = useMemo(() => lehren(stand), [stand]);
  return (
    <div className="max-w-3xl">
      <h1 className="mt-0 mb-1 text-3xl">Krisenanalyse</h1>
      <p className="mt-0 mb-5 max-w-prose text-muted">
        Dein Lauf endete in einer Privatinsolvenz. Hier siehst du, wie es dazu kam und was du mitnehmen
        kannst.
      </p>
      <section aria-labelledby="analyse-strahl" className="mb-8">
        <h2 id="analyse-strahl" className="mt-0 mb-2 text-xl">
          Verlauf
        </h2>
        {strahl.length === 0 ? (
          <p className="text-muted">Zu diesem Lauf gibt es keinen Verlauf.</p>
        ) : (
          <ol className="m-0 list-none p-0">
            {strahl.map((e, i) => (
              <li key={`${e.monat}-${e.text}-${i}`} className="flex gap-4 border-b border-border py-2">
                <span className="tabular w-32 shrink-0 text-muted">{monatLang(e.monat)}</span>
                <span>
                  <span className="font-medium">
                    {e.art === 'ENTSCHEIDUNG' ? 'Deine Entscheidung: ' : 'Folge: '}
                  </span>
                  {e.text}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>
      <section aria-labelledby="analyse-lehren">
        <h2 id="analyse-lehren" className="mt-0 mb-2 text-xl">
          Drei Dinge zum Mitnehmen
        </h2>
        <ol className="m-0 max-w-prose pl-6">
          {l.map((x) => (
            <li key={x.titel} className="mb-3">
              <p className="m-0 font-medium">{x.titel}</p>
              <p className="m-0">{x.text}</p>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
