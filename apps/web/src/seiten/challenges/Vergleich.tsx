import { challengePerId, kernChallenge } from '@immo/content';
import { challengeErgebnis } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { Check, Circle, CircleAlert, CircleDot, X } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import { meldeChallengeEnde } from '../../challenge/fortschritt.ts';
import { knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { bedingungZeilen, fristText, rasterKarte, STATUS_TEXT, vergleich } from './ansicht.ts';

const STUFE_ICON = { GUT: Check, MITTEL: CircleDot, SCHWACH: CircleAlert, OFFEN: Circle } as const;

function Stufe({ stufe, text }: { stufe: keyof typeof STUFE_ICON; text: string }) {
  const Icon = STUFE_ICON[stufe];
  return (
    <span className="inline-flex items-center gap-1.5">
      <Icon aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />
      {text}
    </span>
  );
}

const zelle = 'border-b border-border-decor py-2 pr-4 align-top';
const kopf = 'border-b border-border-control py-2 pr-4 text-left font-medium';

/**
 * Stand und Ergebnis einer Challenge (Z21 T7): während der Frist die Bedingungen; danach der Vergleich mit der
 * Musterlösung als Tabellen (Entscheidungen, Kennzahlen mit Unterschied, Raster je Kategorie). Keine Gesamtnote.
 */
export function Vergleich({ challengeId }: { challengeId: string }) {
  const c = challengePerId(challengeId);
  useSeitentitel(c ? `${c.titel}: Ergebnis` : 'Challenge');
  const { stand } = useSpiel();
  const welt = weltDerApp();
  const ergebnis = c && stand ? challengeErgebnis(stand, welt, kernChallenge(c)) : null;
  const fertig = ergebnis !== null && ergebnis.status !== 'LAEUFT';
  const v = useMemo(
    () => (c && stand && fertig ? vergleich(c, stand, welt) : null),
    [c, stand, fertig, welt],
  );
  useEffect(() => {
    if (c && ergebnis && fertig) meldeChallengeEnde(c.id, ergebnis.erreicht, rasterKarte(ergebnis));
  }, [c, ergebnis, fertig]);

  if (!c) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Challenge {challengeId}</h1>
        <p className="text-muted">Diese Challenge gibt es nicht.</p>
        <Link to="/challenges" className={textLink}>
          Zu den Challenges
        </Link>
      </div>
    );
  }
  if (!ergebnis) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">{c.titel}</h1>
        <p className="max-w-prose">
          Im laufenden Spiel läuft diese Challenge nicht. Starte sie, dann siehst du hier deinen Stand und am
          Ende den Vergleich mit der Musterlösung.
        </p>
        <Link to="/challenges/$id" params={{ id: c.id }} className={knopfPrimaer}>
          Zur Challenge
        </Link>
      </div>
    );
  }
  const bedingungen = bedingungZeilen(c, ergebnis.bedingungen);
  return (
    <div className="max-w-4xl">
      <nav aria-label="Brotkrume" className="text-sm">
        <Link
          to="/challenges"
          className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
        >
          Challenges
        </Link>
      </nav>
      <h1 className="mt-2 mb-1 text-3xl">{c.titel}</h1>
      <p className="mt-0 mb-3 max-w-prose text-lg">{c.aufgabe}</p>
      <p
        role="status"
        className="mt-2 mb-0 inline-flex items-center gap-2 font-display text-xl font-semibold"
      >
        {ergebnis.status === 'ERREICHT' ? (
          <Check aria-hidden size={20} />
        ) : ergebnis.status === 'VERFEHLT' ? (
          <X aria-hidden size={20} />
        ) : null}
        {fristText(ergebnis)}
      </p>
      {stand?.meta.challenge?.ironman ? <p className="mt-1 mb-0 text-muted">Gespielt als Ironman.</p> : null}

      <section aria-labelledby="bedingungen" className="mt-6 border-t border-border-decor pt-3">
        <h2 id="bedingungen" className="mt-0 mb-2 text-xl">
          Abschluss
        </h2>
        <ul className="m-0 list-none p-0">
          {bedingungen.map((b) => (
            <li key={b.text} className="flex items-start gap-2 border-b border-border-decor py-2">
              {b.erfuellt ? (
                <Check aria-hidden size={18} className="mt-0.5 shrink-0" />
              ) : b.verletzt ? (
                <X aria-hidden size={18} className="mt-0.5 shrink-0" />
              ) : (
                <Circle aria-hidden size={18} className="mt-0.5 shrink-0" />
              )}
              <span>
                {b.text}{' '}
                <span className="text-muted">
                  ({b.erfuellt ? 'erfüllt' : b.verletzt ? 'nicht gehalten' : 'noch offen'})
                </span>
              </span>
            </li>
          ))}
        </ul>
      </section>

      {!fertig ? (
        <div className="mt-6 flex flex-wrap gap-3">
          <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
            Weiterspielen
          </Link>
        </div>
      ) : null}

      {v ? (
        <>
          <section aria-labelledby="entscheidungen" className="mt-8">
            <h2 id="entscheidungen" className="mt-0 mb-1 text-2xl">
              Deine Entscheidungen und die Musterlösung
            </h2>
            <p className="mt-0 max-w-prose text-muted">
              {v.gleich ? 'Du bist der Musterlösung Schritt für Schritt gefolgt. ' : ''}
              {v.satz}
            </p>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="entscheidungen">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">
                  Entscheidungen in der Reihenfolge, links deine, rechts die der Musterlösung
                </caption>
                <thead>
                  <tr>
                    <th scope="col" className={kopf}>
                      Du
                    </th>
                    <th scope="col" className={kopf}>
                      Musterlösung
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {v.entscheidungen.map((e, i) => (
                    <tr key={i}>
                      <td className={zelle}>
                        {e.du ? (
                          <>
                            {e.du.text}
                            <span className="block text-sm text-muted">{e.du.monat}</span>
                          </>
                        ) : (
                          <span className="text-muted">keine weitere</span>
                        )}
                      </td>
                      <td className={zelle}>
                        {e.muster ? (
                          <>
                            {e.muster.text}
                            <span className="block text-sm text-muted">{e.muster.monat}</span>
                          </>
                        ) : (
                          <span className="text-muted">keine weitere</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="kennzahlen" className="mt-8">
            <h2 id="kennzahlen" className="mt-0 mb-2 text-2xl">
              Kennzahlen am Ende
            </h2>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="kennzahlen">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">Kennzahlen am Ende, deine und die der Musterlösung</caption>
                <thead>
                  <tr>
                    <th scope="col" className={kopf}>
                      Kennzahl
                    </th>
                    <th scope="col" className={`${kopf} text-right`}>
                      Du
                    </th>
                    <th scope="col" className={`${kopf} text-right`}>
                      Musterlösung
                    </th>
                    <th scope="col" className={`${kopf} text-right`}>
                      Unterschied
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {v.kennzahlen.map((k) => (
                    <tr key={k.titel}>
                      <th scope="row" className={`${zelle} font-[inherit] font-normal`}>
                        {k.titel}
                      </th>
                      <td className={`${zelle} tabular text-right`}>{k.du}</td>
                      <td className={`${zelle} tabular text-right`}>{k.muster}</td>
                      <td className={`${zelle} tabular text-right`}>{k.unterschied}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="raster" className="mt-8">
            <h2 id="raster" className="mt-0 mb-2 text-2xl">
              Raster der Challenge
            </h2>
            <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="raster">
              <table className="w-full border-collapse text-left">
                <caption className="sr-only">Raster je Kategorie, deines und das der Musterlösung</caption>
                <thead>
                  <tr>
                    <th scope="col" className={kopf}>
                      Kategorie
                    </th>
                    <th scope="col" className={kopf}>
                      Du
                    </th>
                    <th scope="col" className={kopf}>
                      Musterlösung
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {v.raster.map((r) => (
                    <tr key={r.id}>
                      <th scope="row" className={`${zelle} font-[inherit] font-normal`}>
                        {r.titel}
                      </th>
                      <td className={zelle}>
                        <Stufe stufe={r.du} text={r.duText} />
                      </td>
                      <td className={zelle}>
                        <Stufe stufe={r.muster} text={r.musterText} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section aria-labelledby="musterweg" className="mt-8">
            <h2 id="musterweg" className="mt-0 mb-1 text-2xl">
              Der Weg der Musterlösung
            </h2>
            <p className="mt-0 max-w-prose text-muted">{c.musterloesung.annahmen}</p>
            <ol className="m-0 pl-5">
              {c.musterloesung.schritte.map((s) => (
                <li key={s.id} className="py-1">
                  <span className="font-medium">{s.titel}.</span> {s.text}
                </li>
              ))}
            </ol>
          </section>

          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/challenges/$id" params={{ id: c.id }} className={knopfPrimaer}>
              Wiederholen
            </Link>
            <Link to="/challenges" className={knopfUmriss}>
              Andere Challenge
            </Link>
          </div>
        </>
      ) : null}
      {fertig ? null : (
        <p className="mt-4 text-sm text-muted">
          {STATUS_TEXT.LAEUFT}: der Vergleich erscheint, sobald der Ausgang feststeht.
        </p>
      )}
    </div>
  );
}
