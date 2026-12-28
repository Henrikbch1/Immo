import { auswertungFuer } from '@immo/content';
import { szenarioPerId } from '@immo/data';
import { monatAusText } from '@immo/sim-core';
import { Link, useNavigate } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfKritisch, knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { spielStore, useSpiel } from '../../spiel/app.ts';
import { historischesSpiel } from '../../spiel/marktreihen.ts';
import { seedFuerNeuesSpiel } from '../../spiel/maschine.ts';
import { weltFuerNeuesSpiel } from '../../spiel/welt.ts';
import { datenstandText, ersatzTexte, startbarkeit, zeitraumText } from './ansicht.ts';

/** Start eines historischen Szenarios (Z19 T6): Zeitraum, Lernziele, Datenstand, Vereinfachungen; sonst Leerzustand. */
export function SzenarioStart({ szenarioId }: { szenarioId: string }) {
  const sz = szenarioPerId(szenarioId);
  useSeitentitel(sz ? sz.titel : 'Szenario');
  const { stand, ladezustand } = useSpiel();
  const navigate = useNavigate();
  const [frage, setFrage] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  if (!sz || sz.modus === 'MODELL') {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Szenario nicht gefunden</h1>
        <p className="text-muted">
          Dieses historische Szenario gibt es nicht. Alle Szenarien findest du im Lernpfad.
        </p>
        <Link to="/szenarien" className={textLink}>
          Zu den historischen Szenarien
        </Link>
      </div>
    );
  }
  const welt = weltFuerNeuesSpiel();
  const pruef = startbarkeit(sz, welt);
  const a = auswertungFuer(sz.id);
  const z = zeitraumText(sz);
  const laeuftHier = stand?.meta.szenario?.id === sz.id;
  const amEnde = laeuftHier && stand !== null && stand.uhr.monat >= monatAusText(sz.ende);

  const starte = () => {
    try {
      const neu = historischesSpiel(sz, welt, sz.seedFix ?? seedFuerNeuesSpiel());
      if (!spielStore.ersetzeSpiel(neu, neu, [], [])) return;
      void navigate({ to: '/spiel/$spielId/cockpit', params: { spielId: SPIEL_ID } });
    } catch (e) {
      setFehler(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="max-w-3xl">
      <nav aria-label="Brotkrume" className="text-sm">
        <Link
          to="/szenarien"
          className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
        >
          Historische Szenarien
        </Link>
      </nav>
      <h1 className="mt-2 mb-1 text-3xl">{sz.titel}</h1>
      <p className="tabular mt-0 text-lg text-muted">
        {z.von} bis {z.bis}
      </p>
      {a ? <p className="mt-3 max-w-prose text-lg">{a.phase}</p> : null}

      {a ? (
        <section aria-labelledby="ziele" className="mt-6 border-t border-border-decor pt-3">
          <h2 id="ziele" className="mt-0 mb-2 text-xl">
            Das lernst du
          </h2>
          <ul className="m-0 list-none p-0">
            {a.lernziele.map((l) => (
              <li key={l.id} className="border-b border-border-decor py-2">
                <p className="m-0 font-medium">{l.titel}</p>
                <p className="mt-0.5 mb-0 text-muted">{l.text}</p>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="daten" className="mt-6 border-t border-border-decor pt-3">
        <h2 id="daten" className="mt-0 mb-2 text-xl">
          Daten und Vereinfachungen
        </h2>
        <p className="mt-0 max-w-prose">
          Bauzins, Inflation, Bestandsmieten und Häuserpreise folgen den echten Monats- und Quartalswerten.{' '}
          {datenstandText()}. Du siehst immer nur Werte bis zum aktuellen Spielmonat.
        </p>
        <ul className="mt-2 mb-0 max-w-prose list-disc pl-5">
          {ersatzTexte(sz).map((t) => (
            <li key={t}>{t}</li>
          ))}
          {a?.vereinfachungen.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <p className="mt-2 mb-0 text-sm">
          <Link to="/quellen" className={textLink}>
            Alle Quellen
          </Link>
        </p>
      </section>

      {pruef.startbar ? (
        <>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            {laeuftHier ? (
              <Link
                to={amEnde ? '/szenarien/$id/ende' : '/spiel/$spielId/cockpit'}
                params={amEnde ? { id: sz.id } : { spielId: SPIEL_ID }}
                className={knopfPrimaer}
              >
                {amEnde ? 'Zur Auswertung' : 'Weiterspielen'}
              </Link>
            ) : null}
            <button
              type="button"
              className={laeuftHier ? knopfUmriss : knopfPrimaer}
              disabled={ladezustand === 'laedt'}
              aria-expanded={stand ? frage : undefined}
              onClick={() => (stand ? setFrage(!frage) : starte())}
            >
              {laeuftHier ? 'Szenario neu beginnen' : 'Szenario beginnen'}
            </button>
            {laeuftHier && !amEnde ? (
              <Link to="/szenarien/$id/ende" params={{ id: sz.id }} className={knopfUmriss}>
                Bisheriger Verlauf
              </Link>
            ) : null}
          </div>
          {frage ? (
            <div className="mt-4 border-l-3 border-critical bg-critical-tint p-3" role="alert">
              <p className="m-0">
                Dein laufendes Spiel wird durch das Szenario ersetzt. Speichere es vorher unter{' '}
                <Link to="/spielstaende" className={textLink}>
                  Spielstände
                </Link>
                , wenn du es behalten willst.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <button type="button" className={knopfKritisch} onClick={starte}>
                  Laufendes Spiel ersetzen und beginnen
                </button>
                <button type="button" className={knopfUmriss} onClick={() => setFrage(false)}>
                  Abbrechen
                </button>
              </div>
            </div>
          ) : null}
        </>
      ) : (
        <section aria-labelledby="leer" className="mt-6 border-l-3 border-info bg-info-tint p-3">
          <h2 id="leer" className="mt-0 mb-1 text-lg">
            {pruef.grund}
          </h2>
          <p className="m-0">Das Szenario startet erst, wenn diese Lücken geschlossen sind:</p>
          <ul className="mt-1 mb-0 list-disc pl-5">
            {pruef.details.map((d) => (
              <li key={d}>{d}</li>
            ))}
          </ul>
        </section>
      )}
      {fehler ? (
        <p role="alert" className="mt-4 text-critical">
          Das Szenario konnte nicht gestartet werden: {fehler}
        </p>
      ) : null}
    </div>
  );
}
