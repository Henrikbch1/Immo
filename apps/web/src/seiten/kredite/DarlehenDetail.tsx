import { type Darlehen, type Spielstand, stFrei, stRecht } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Link, useParams } from '@tanstack/react-router';
import { Fragment, useMemo, useState } from 'react';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { RestschuldDiagramm } from '../../komponenten/RestschuldDiagramm.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { objektName } from '../../spiel/namen.ts';
import { ANSCHLUSS_OPTION_IM_SATZ, euro, monatLang } from '../../spiel/texte.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { restschuldKurve, tilgungsplan } from './ansicht.ts';
import { SondertilgungAssistent } from './SondertilgungAssistent.tsx';
import { bindungHinweis } from './texte.ts';

/** S-28 Darlehen im Detail: Eckdaten, Restschuld bis zum Bindungsende, Tilgungsplan in Jahren, Sondertilgung. */
export function DarlehenDetail() {
  const { stand, ladezustand } = useSpiel();
  const { darlehenId } = useParams({ strict: false }) as { darlehenId?: string };
  if (!stand) return <OhneSpiel titel="Darlehen" laedt={ladezustand === 'laedt'} />;
  return <DetailMitSpiel stand={stand} darlehenId={darlehenId ?? ''} />;
}

const zurueck = (
  <Link
    to="/spiel/$spielId/finanzen"
    params={{ spielId: SPIEL_ID }}
    search={{ reiter: 'kredite' } as never}
    className="mb-3 inline-flex min-h-11 items-center text-primary underline hover:no-underline"
  >
    Zurück zu den Krediten
  </Link>
);

function DetailMitSpiel({ stand, darlehenId }: { stand: Spielstand; darlehenId: string }) {
  const d: Darlehen | undefined = Object.hasOwn(stand.darlehen, darlehenId)
    ? stand.darlehen[darlehenId]
    : undefined;
  const [vorschauRest, setVorschauRest] = useState<number | null>(null);
  const [offeneJahre, setOffeneJahre] = useState<ReadonlySet<number>>(new Set());
  const plan = useMemo(() => (d ? tilgungsplan(d, stand.uhr.monat) : []), [d, stand.uhr.monat]);
  const kurve = useMemo(() => (d ? restschuldKurve(d, stand.uhr.monat) : []), [d, stand.uhr.monat]);
  const kurveNeu = useMemo(
    () => (d && vorschauRest !== null ? restschuldKurve(d, stand.uhr.monat, vorschauRest as never) : null),
    [d, stand.uhr.monat, vorschauRest],
  );

  if (!d || d.status === 'ZUGESAGT') {
    return (
      <div className="max-w-2xl">
        {zurueck}
        <h1 className="mt-0 text-3xl">Darlehen</h1>
        <p className="text-muted">
          {d
            ? 'Dieses Darlehen ist zugesagt und noch nicht ausgezahlt. Rate und Tilgungsplan gibt es nach der Auszahlung.'
            : 'Dieses Darlehen gibt es in deinem Spiel nicht.'}
        </p>
      </div>
    );
  }
  if (d.status === 'ABGELOEST') {
    return (
      <div className="max-w-2xl">
        {zurueck}
        <h1 className="mt-0 text-3xl">Darlehen {d.id}</h1>
        <p className="text-muted">Dieses Darlehen ist vollständig zurückgezahlt.</p>
      </div>
    );
  }

  const monateBisEnde = Math.max(0, d.bindungEnde - stand.uhr.monat);
  const zeile = plan[0]?.monate[0];
  const reihen = [
    { name: 'Restschuld bei unveränderter Rate', farbe: '--series-1', werte: kurve },
    ...(kurveNeu ? [{ name: 'Mit deiner Sondertilgung', farbe: '--series-2', werte: kurveNeu }] : []),
  ];
  const wechsle = (jahr: number) =>
    setOffeneJahre((alt) => {
      const neu = new Set(alt);
      if (neu.has(jahr)) neu.delete(jahr);
      else neu.add(jahr);
      return neu;
    });

  return (
    <div className="max-w-5xl">
      {zurueck}
      <h1 className="mt-0 mb-1 text-3xl">Darlehen {d.id}</h1>
      <p className="mt-0 mb-4 text-muted">
        Für{' '}
        <ObjektLink objektId={d.objektId} reiter="finanzierung" className={textLinkZiel}>
          {objektName(stand, d.objektId)}
        </ObjektLink>
        . {bindungHinweis(monateBisEnde)}{' '}
        {d.anschluss ? (
          <>Du hast {ANSCHLUSS_OPTION_IM_SATZ[d.anschluss.option] ?? 'einen Anschluss'} gewählt. </>
        ) : null}
        <Link
          to="/spiel/$spielId/finanzen/kredit/$darlehenId/anschluss"
          params={{ spielId: SPIEL_ID, darlehenId: d.id } as never}
          className={textLinkZiel}
        >
          Anschluss ansehen
        </Link>
      </p>
      <dl className="m-0 grid gap-x-8 gap-y-2 sm:grid-cols-2 erweitert:grid-cols-3">
        <Wert titel="Restschuld" wert={euro(d.restschuldCent, true)} />
        <Wert titel="Sollzins" wert={formatProzentAusBp(d.sollzinsBp)} />
        <Wert titel="Rate im Monat" wert={euro(d.rateCent, true)} />
        <Wert
          titel="Davon Zins und Tilgung in der nächsten Rate"
          wert={zeile ? `${euro(zeile.zinsCent, true)} und ${euro(zeile.tilgungCent, true)}` : 'ohne Angabe'}
        />
        <Wert titel="Zinsbindung bis" wert={monatLang(d.bindungEnde)} />
        <Wert titel="Sondertilgung frei" wert={`${euro(stFrei(d), true)} von ${euro(stRecht(d), true)}`} />
      </dl>

      <section aria-labelledby="verlauf" className="mt-8">
        <h2 id="verlauf" className="mt-0 mb-2 text-xl">
          Restschuld bis zum Ende der Zinsbindung
        </h2>
        {kurve.length > 1 ? (
          <RestschuldDiagramm reihen={reihen} zinsbindungJahre={kurve.length - 1} startName="Jetzt" />
        ) : (
          <p className="text-muted">Die Zinsbindung läuft in diesem Monat aus.</p>
        )}
      </section>

      <section aria-labelledby="plan" className="mt-8">
        <h2 id="plan" className="mt-0 mb-1 text-xl">
          Tilgungsplan nach Jahren
        </h2>
        <p className="mt-0 mb-2 text-sm text-muted">
          Bei unverändertem Zins, bis zum Ende der Zinsbindung. Die Monate eines Jahres klappst du auf.
        </p>
        <p className="mt-0 mb-2 text-sm text-muted sm:hidden">Die Tabelle lässt sich seitlich wischen.</p>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[30rem] border-collapse text-left">
            <caption className="sr-only">Zins, Tilgung und Restschuld je Kalenderjahr</caption>
            <thead>
              <tr className="border-b border-border-decor text-sm text-muted">
                <th scope="col" className="py-2 pr-4 font-medium">
                  Jahr
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Zinsen
                </th>
                <th scope="col" className="py-2 pr-4 text-right font-medium">
                  Tilgung
                </th>
                <th scope="col" className="py-2 text-right font-medium">
                  Restschuld am Jahresende
                </th>
              </tr>
            </thead>
            <tbody>
              {plan.map((j) => (
                <Fragment key={j.jahr}>
                  <tr className="border-b border-border-decor">
                    <th scope="row" className="py-1.5 pr-4 font-[inherit]">
                      <button
                        type="button"
                        aria-expanded={offeneJahre.has(j.jahr)}
                        aria-controls={`monate-${j.jahr}`}
                        className={textLinkZiel}
                        onClick={() => wechsle(j.jahr)}
                      >
                        {j.jahr}
                        <span className="sr-only">
                          {offeneJahre.has(j.jahr) ? ', Monate ausblenden' : ', Monate anzeigen'}
                        </span>
                      </button>
                    </th>
                    <td className="tabular py-1.5 pr-4 text-right">{euro(j.zinsCent, true)}</td>
                    <td className="tabular py-1.5 pr-4 text-right">{euro(j.tilgungCent, true)}</td>
                    <td className="tabular py-1.5 text-right">{euro(j.restschuldCent, true)}</td>
                  </tr>
                  {offeneJahre.has(j.jahr)
                    ? j.monate.map((m, i) => (
                        <tr
                          key={m.monat}
                          id={i === 0 ? `monate-${j.jahr}` : undefined}
                          className="border-b border-border-decor text-sm text-muted"
                        >
                          <th scope="row" className="py-1 pr-4 pl-4 font-normal">
                            {monatLang(m.monat)}
                          </th>
                          <td className="tabular py-1 pr-4 text-right">{euro(m.zinsCent)}</td>
                          <td className="tabular py-1 pr-4 text-right">{euro(m.tilgungCent)}</td>
                          <td className="tabular py-1 text-right">{euro(m.restschuldCent)}</td>
                        </tr>
                      ))
                    : null}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <SondertilgungAssistent stand={stand} darlehenId={d.id} onVorschau={setVorschauRest} />
    </div>
  );
}

function Wert({ titel, wert }: { titel: string; wert: string }) {
  return (
    <div className="border-t border-border-decor pt-3 pb-1">
      <dt className="text-sm font-medium text-muted">{titel}</dt>
      <dd className="tabular m-0 text-xl">{wert}</dd>
    </div>
  );
}
