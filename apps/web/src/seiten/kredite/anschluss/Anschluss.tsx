import type { AnschlussOption, BefehlDaten, Spielstand } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Link, useParams } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Begriff } from '../../../komponenten/Begriff.tsx';
import { ErklaerKarte } from '../../../komponenten/ErklaerKarte.tsx';
import { ErklaerLink } from '../../../komponenten/ErklaerLink.tsx';
import { knopfPrimaer, textLinkZiel } from '../../../komponenten/knopf.ts';
import { Pruefschritt } from '../../../komponenten/Pruefschritt.tsx';
import { SPIEL_ID } from '../../../shell/navigation.ts';
import { useSpiel } from '../../../spiel/app.ts';
import { useBefehl, useVorschau } from '../../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE, monatLang } from '../../../spiel/texte.ts';
import { weltDerApp } from '../../../spiel/welt.ts';
import { OhneSpiel } from '../../cockpit/OhneSpiel.tsx';
import { anschlussAnsicht, BINDUNG_WAHL, metriken, nurUnterschiede, type OptionZeile } from './ansicht.ts';
import { OptionenTabelle } from './OptionenTabelle.tsx';

/** S-28 Anschluss-Assistent: Optionen vergleichen, wählen, im Prüfschritt bestätigen (O-05). */
export function Anschluss() {
  const { stand, ladezustand } = useSpiel();
  const { darlehenId } = useParams({ strict: false }) as { darlehenId?: string };
  if (!stand) return <OhneSpiel titel="Anschluss" laedt={ladezustand === 'laedt'} />;
  return <AnschlussMitSpiel stand={stand} darlehenId={darlehenId ?? ''} />;
}

function AnschlussMitSpiel({ stand, darlehenId }: { stand: Spielstand; darlehenId: string }) {
  const welt = useMemo(() => weltDerApp(), []);
  const fuehreAus = useBefehl();
  const [jahre, setJahre] = useState<number | undefined>(undefined);
  const [wahl, setWahl] = useState<AnschlussOption | null>(null);
  const [pruef, setPruef] = useState(false);
  const [nurDiff, setNurDiff] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  const [erklaerung, setErklaerung] = useState<string | null>(null);
  const a = useMemo(() => anschlussAnsicht(stand, darlehenId, welt, jahre), [stand, darlehenId, welt, jahre]);
  const zeile: OptionZeile | undefined = a?.optionen.find((o) => o.option === wahl && o.verfuegbar);
  const daten: BefehlDaten | null =
    zeile && a && !a.gewaehlt && zeile.option !== 'VERKAUF'
      ? { typ: 'anschlussWaehlen', darlehenId, option: zeile.option, bindungJahre: a.bindungJahre }
      : null;
  const vorschau = useVorschau(a?.abgelaufen ? daten : null);

  const zurueck = (
    <Link
      to="/spiel/$spielId/finanzen/kredit/$darlehenId"
      params={{ spielId: SPIEL_ID, darlehenId } as never}
      className="mb-3 inline-flex min-h-11 items-center text-primary underline hover:no-underline"
    >
      Zurück zum Darlehen
    </Link>
  );
  if (!a) {
    return (
      <div className="max-w-2xl">
        {zurueck}
        <h1 className="mt-0 text-3xl">Anschluss</h1>
        <p className="text-muted">
          Für dieses Darlehen gibt es keinen Anschluss, weil es nicht ausgezahlt oder schon zurückgezahlt ist.
        </p>
      </div>
    );
  }

  const m = metriken(a.stressAufschlagBp);
  const sichtbar = nurDiff ? nurUnterschiede(a.optionen, m) : m;
  const bestaetigen = () => {
    if (!daten) return;
    const r = fuehreAus(daten);
    if (!r.ok) {
      setFehler(FEHLER_TEXTE[r.fehler.code]);
      return;
    }
    setFehler(null);
    setPruef(false);
    setWahl(null);
  };
  const erklaert = zeile ? { 'bank.anschlussRate': zeile.erklaerung } : {};

  return (
    <div className="max-w-5xl">
      {zurueck}
      <h1 className="mt-0 mb-1 text-3xl">Anschluss für Darlehen {a.darlehenId}</h1>
      <p className="mt-0 mb-1 max-w-prose">
        {a.abgelaufen
          ? 'Die Zinsbindung ist abgelaufen.'
          : `Die Zinsbindung endet im ${monatLang(a.bindungEnde as never)}.`}{' '}
        Die Restschuld liegt dann bei etwa {euro(a.restschuldBeiEndeCent, true)}. Aktuell zahlst du{' '}
        {formatProzentAusBp(a.zinsAltBp, 2)} Zins und {euro(a.rateAltCent, true)} im Monat.
      </p>
      <p className="mt-0 mb-4 max-w-prose text-muted">{a.standardSatz}</p>

      {a.gewaehlt ? (
        <div className="rounded-blatt border border-border-control p-4">
          <p className="m-0 font-medium">Deine Wahl steht fest</p>
          <p className="mt-1 mb-0">{a.gewaehlt.satz}</p>
        </div>
      ) : (
        <>
          <div className="mb-4 flex flex-wrap items-end gap-x-6 gap-y-2">
            <fieldset className="m-0 border-0 p-0">
              <legend className="mb-1 text-sm font-medium">Neue Zinsbindung</legend>
              <div className="flex flex-wrap gap-2">
                {BINDUNG_WAHL.map((j) => (
                  <label
                    key={j}
                    className={`inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-bedien border px-3 ${
                      a.bindungJahre === j ? 'border-primary bg-raised' : 'border-border-control bg-raised'
                    }`}
                  >
                    <input
                      type="radio"
                      name="bindung"
                      checked={a.bindungJahre === j}
                      onChange={() => setJahre(j)}
                      className="accent-[var(--primary)]"
                    />
                    {j} Jahre
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="inline-flex min-h-11 items-center gap-2">
              <input
                type="checkbox"
                checked={nurDiff}
                onChange={(e) => setNurDiff(e.target.checked)}
                className="size-5 accent-[var(--primary)]"
              />
              Nur Unterschiede zeigen
            </label>
          </div>

          <OptionenTabelle ansicht={a} metriken={sichtbar} gewaehlt={wahl} onWaehlen={setWahl} />

          <div className="mt-5 max-w-prose" aria-live="polite">
            {zeile ? (
              <>
                <p className="mt-0 mb-1 font-medium">Vorher und nachher</p>
                <dl className="m-0 grid gap-y-1 sm:grid-cols-[14rem_minmax(0,1fr)]">
                  <dt className="text-muted">Zins</dt>
                  <dd className="tabular m-0">
                    {formatProzentAusBp(a.zinsAltBp, 2)} wird zu {formatProzentAusBp(zeile.zinsBp, 2)}
                  </dd>
                  <dt className="text-muted">Rate im Monat</dt>
                  <dd className="tabular m-0">
                    {euro(a.rateAltCent, true)} wird zu {euro(zeile.rateNeuCent, true)}
                  </dd>
                  <dt className="text-muted">Gilt ab</dt>
                  <dd className="m-0">{monatLang(Math.max(a.bindungEnde, stand.uhr.monat) as never)}</dd>
                </dl>
                <p className="mt-2 mb-0">
                  <ErklaerLink
                    was={`Rate nach dem Anschluss, ${zeile.name}`}
                    onClick={() => setErklaerung('bank.anschlussRate')}
                  />
                </p>
              </>
            ) : (
              <p className="m-0 text-muted">
                Wähle eine Option, dann siehst du hier Zins und Rate vorher und nachher.
              </p>
            )}
          </div>
          <div className="mt-4">
            <button
              type="button"
              className={knopfPrimaer}
              aria-disabled={!daten}
              onClick={() => daten && setPruef(true)}
            >
              {zeile ? `${zeile.name} wählen` : 'Anschluss wählen'}
            </button>
            {fehler ? <p className="mt-2 mb-0 text-critical">{fehler}</p> : null}
          </div>
        </>
      )}
      <p className="mt-6 mb-0 text-sm text-muted">
        Die Zinsen für die <Begriff id="anschlussfinanzierung">Anschlussfinanzierung</Begriff> sind geschätzt:
        Sie folgen dem Bauzins von heute, jede Bank liegt etwas darüber oder darunter.{' '}
        <Link
          to="/spiel/$spielId/finanzen"
          params={{ spielId: SPIEL_ID }}
          search={{ reiter: 'kredite' } as never}
          className={textLinkZiel}
        >
          Alle Kredite
        </Link>
      </p>

      {pruef && zeile && daten ? (
        <Pruefschritt
          offen
          onSchliessen={() => setPruef(false)}
          frage={`${zeile.name} wählen?`}
          zusammenfassung={[
            `Zins: ${formatProzentAusBp(zeile.zinsBp, 2)} für ${zeile.bindungJahre} Jahre`,
            `Rate: ${euro(zeile.rateNeuCent, true)} im Monat statt ${euro(a.rateAltCent, true)}`,
            `Gilt ab ${monatLang(Math.max(a.bindungEnde, stand.uhr.monat) as never)}`,
            ...(zeile.kostenCent > 0 ? [`Kosten: ${euro(zeile.kostenCent, true)}`] : []),
          ]}
          vorschau={a.abgelaufen ? vorschau : null}
          offenePunkte={[
            {
              text: `Steigt der Zins um ${formatProzentAusBp(a.stressAufschlagBp, 2)}, wäre die Rate ${euro(zeile.stressRateCent, true)}. Der Cashflow des Objekts liegt dann bei ${euro(zeile.cfNeuCent - (zeile.stressRateCent - zeile.rateNeuCent), true)} im Monat.`,
            },
            { text: 'Danach ist die Wahl fest. Du kannst sie für dieses Darlehen nicht mehr ändern.' },
          ]}
          aktionText={`${zeile.name} verbindlich wählen`}
          onBestaetigen={bestaetigen}
          fehler={fehler}
        />
      ) : null}
      <ErklaerKarte kennzahlen={erklaert} start={erklaerung} onClose={() => setErklaerung(null)} />
    </div>
  );
}
