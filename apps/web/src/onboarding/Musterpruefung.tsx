import { aktiveAngebotIds, type Kalkulation, kalkuliere, spielerSicht } from '@immo/sim-core';
import { parseDeZahl } from '@immo/ui';
import { Link, useParams } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { ErklaerKarte } from '../komponenten/ErklaerKarte.tsx';
import { knopfPrimaer, knopfUmriss, textLink } from '../komponenten/knopf.ts';
import { Zahlenfeld } from '../komponenten/Zahlenfeld.tsx';
import { kalkulationsEingabeAus } from '../seiten/kalkulator/ansicht.ts';
import { vorbelegungAusSicht } from '../seiten/kalkulator/vorbelegung.ts';
import { SPIEL_ID } from '../shell/navigation.ts';
import { useSpiel } from '../spiel/app.ts';
import { euro } from '../spiel/texte.ts';
import { weltDerApp } from '../spiel/welt.ts';
import {
  type MusterSchritt,
  musterSchritte,
  PRUEFLISTE,
  pruefeAntwort,
  type Rueckmeldung,
  SELBST_SCHRITTE,
  type Stufe,
} from './ansicht.ts';
import { markiereMuster } from './fortschritt.ts';

const STUFE_TITEL: Record<Stufe, string> = {
  1: 'Musterprüfung',
  2: 'Prüfung mit Rückmeldung',
  3: 'Prüfliste',
};

/**
 * Geführte Prüfung eines Angebots (03 §3.8.2) in drei Stufen, mit denselben Kennzahlen wie der Kalkulator.
 * Stufe 1 zeigt die Lösung, Stufe 2 lässt zwei Schritte selbst rechnen, Stufe 3 gibt nur die Prüfliste.
 */
export function Musterpruefung({ stufe }: { stufe: Stufe }) {
  const { angebotId } = useParams({ strict: false }) as { angebotId: string };
  // Neuer Schlüssel je Angebot und Stufe: der Fortschritt der vorigen Prüfung bleibt nicht hängen.
  return <Pruefung key={`${angebotId}-${stufe}`} stufe={stufe} angebotId={angebotId} />;
}

function Pruefung({ stufe, angebotId }: { stufe: Stufe; angebotId: string }) {
  const { stand } = useSpiel();
  const [nr, setNr] = useState(0);
  const [antwort, setAntwort] = useState('');
  const [rueck, setRueck] = useState<Rueckmeldung | null>(null);
  const [zeigeLoesung, setZeigeLoesung] = useState(false);
  const [haken, setHaken] = useState<readonly boolean[]>(PRUEFLISTE.map(() => false));
  const [erklaerung, setErklaerung] = useState<string | null>(null);

  const kalk = useMemo<Kalkulation | null>(() => {
    if (!stand || !Object.hasOwn(stand.angebote, angebotId)) return null;
    const sicht = spielerSicht(stand, angebotId);
    const region = weltDerApp().regionen.find((r) => r.id === sicht.regionId);
    const eingabe = kalkulationsEingabeAus(vorbelegungAusSicht(sicht, region).eingabe);
    return eingabe ? kalkuliere(eingabe) : null;
  }, [stand, angebotId]);

  if (!stand || !kalk) {
    return (
      <div className="max-w-3xl">
        <h1 className="mt-0 text-3xl">{STUFE_TITEL[stufe]}</h1>
        <p className="text-muted">Dieses Angebot gibt es in deinem Spiel nicht mehr.</p>
        <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
          Zum Markt
        </Link>
      </div>
    );
  }

  const schritte = musterSchritte(kalk);
  const letzter = stufe === 3 ? true : nr === schritte.length - 1;
  const schritt: MusterSchritt | undefined = schritte[nr];
  const selbst = stufe === 2 && schritt !== undefined && SELBST_SCHRITTE.includes(schritt.nr);
  const gezeigt = !selbst || zeigeLoesung || rueck?.art === 'richtig';
  const region = stand.angebote[angebotId]?.regionId ?? '';
  const ids = aktiveAngebotIds(stand, region);
  const naechsterId = ids[stufe] ?? angebotId;

  const weiter = () => {
    if (letzter) {
      markiereMuster(stand.meta.seed, stufe);
      setNr(-1);
      return;
    }
    setNr(nr + 1);
    setAntwort('');
    setRueck(null);
    setZeigeLoesung(false);
  };

  const pruefen = () => {
    if (!schritt) return;
    const w = parseDeZahl(antwort);
    if (w === null) return setRueck({ art: 'falsch', text: 'Gib eine Zahl in Euro ein, zum Beispiel 514.' });
    setRueck(pruefeAntwort(schritt, Math.round(w * 100)));
  };

  const fertig = nr === -1;
  return (
    <div className="max-w-5xl">
      <p className="mt-0 mb-1 text-sm">
        <Link
          to="/spiel/$spielId/markt/$angebotId"
          params={{ spielId: SPIEL_ID, angebotId } as { spielId: string }}
          className={textLink}
        >
          Zurück zum Exposé
        </Link>
      </p>
      <h1 className="mt-0 mb-1 text-3xl">
        {STUFE_TITEL[stufe]}: Übung {stufe} von 3
      </h1>
      <p className="mt-0 mb-4 max-w-prose text-muted">
        Du rechnest dieses Angebot mit denselben Zahlen durch wie im Kalkulator. Du kannst die Prüfung
        jederzeit verlassen, nichts davon ist Pflicht.
      </p>

      {fertig ? (
        <section aria-labelledby="fertig-titel" className="max-w-prose">
          <h2 id="fertig-titel" className="mt-0 mb-2 text-xl">
            Geschafft
          </h2>
          <p className="mt-0">
            {stufe === 3
              ? 'Du hast die Prüfliste durchgesehen. Ab jetzt prüfst du Angebote allein.'
              : 'Du hast alle fünf Schritte durchgerechnet.'}
          </p>
          <div className="flex flex-wrap gap-3">
            {stufe < 3 ? (
              <Link
                to="/spiel/$spielId/markt/$angebotId/muster"
                params={
                  { spielId: SPIEL_ID, angebotId: naechsterId } as { spielId: string; angebotId: string }
                }
                search={{ stufe: stufe + 1 } as never}
                className={knopfPrimaer}
              >
                Weiter mit Angebot {stufe + 1}
              </Link>
            ) : null}
            <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfUmriss}>
              Zum Markt
            </Link>
          </div>
        </section>
      ) : stufe === 3 ? (
        <section aria-labelledby="liste-titel" className="max-w-prose">
          <h2 id="liste-titel" className="mt-0 mb-2 text-xl">
            Prüfliste
          </h2>
          <ul className="m-0 list-none p-0">
            {PRUEFLISTE.map((punkt, i) => (
              <li key={punkt} className="border-b border-border-decor py-2">
                <label className="flex items-start gap-3">
                  <input
                    type="checkbox"
                    className="mt-1 size-5"
                    checked={haken[i] ?? false}
                    onChange={(e) => setHaken(haken.map((h, j) => (j === i ? e.target.checked : h)))}
                  />
                  <span>{punkt}</span>
                </label>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex flex-wrap gap-3">
            <button type="button" className={knopfPrimaer} onClick={weiter}>
              Prüfliste abschließen
            </button>
            <button type="button" className={knopfUmriss} onClick={() => setErklaerung('rendite.brutto')}>
              Mentor-Check: Bierdeckel erklären
            </button>
          </div>
        </section>
      ) : schritt ? (
        <section aria-labelledby="schritt-titel" className="max-w-prose">
          <p className="mt-0 mb-1 text-sm text-muted">
            Schritt {schritt.nr} von {schritte.length}
          </p>
          <h2 id="schritt-titel" className="mt-0 mb-2 text-xl">
            {schritt.titel}
          </h2>
          <p className="mt-0 font-medium">{schritt.aufgabe}</p>
          {selbst && !gezeigt ? (
            <div className="grid gap-2">
              <Zahlenfeld
                label="Deine Antwort in Euro"
                wert={antwort}
                onChange={setAntwort}
                einheit="€"
                min={-1_000_000}
                max={10_000_000}
                ganzzahl
              />
              <p
                role="status"
                aria-live="polite"
                className={`m-0 min-h-6 ${rueck?.art === 'richtig' ? '' : 'font-medium'}`}
              >
                {rueck?.text}
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" className={knopfPrimaer} onClick={pruefen}>
                  Prüfe meine Antwort
                </button>
                <button type="button" className={knopfUmriss} onClick={() => setZeigeLoesung(true)}>
                  Lösung zeigen
                </button>
              </div>
            </div>
          ) : (
            <div>
              <p className="mt-0 border-l-3 border-primary pl-3">{schritt.loesung}</p>
              {selbst && rueck?.art === 'richtig' ? (
                <p className="m-0 mb-2 font-medium">{rueck.text}</p>
              ) : null}
              <p className="mb-3 text-muted">
                Warum so? {schritt.warum}{' '}
                <button type="button" className={textLink} onClick={() => setErklaerung(schritt.schluessel)}>
                  Wie wurde das berechnet?
                </button>
              </p>
            </div>
          )}
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              className={knopfUmriss}
              disabled={nr === 0}
              onClick={() => {
                setNr(nr - 1);
                setRueck(null);
                setZeigeLoesung(false);
              }}
            >
              Zurück
            </button>
            <button type="button" className={knopfPrimaer} disabled={!gezeigt} onClick={weiter}>
              {letzter ? 'Fertig' : `Weiter: ${schritte[nr + 1]?.titel}`}
            </button>
          </div>
          <p className="mt-3 text-sm text-muted">
            Stand der Zahlen: {euro(kalk.gesamtkosten.wert, true)} Gesamtkosten.
          </p>
        </section>
      ) : null}
      <ErklaerKarte kennzahlen={kalk.kennzahlen} start={erklaerung} onClose={() => setErklaerung(null)} />
    </div>
  );
}
