import type { BefehlDaten, Spielstand } from '@immo/sim-core';
import { Link, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { trackerAnsicht } from '../kauf/ansicht.ts';
import { Angebotsvergleich } from './Angebotsvergleich.tsx';
import { AnnahmePruefschritt } from './AnnahmePruefschritt.tsx';
import { ErgebnisKarte } from './ErgebnisKarte.tsx';
import { entscheidungAnsicht } from './entscheidungAnsicht.ts';
import { KEIN_HEBEL_TEXT } from './texte.ts';

/** S-17 Bankentscheidung je Kauf: Ergebnis-Karten mit Begründung, Hebel, Vergleich, Annahme über den Prüfschritt. */
export function Entscheidung() {
  const { stand, ladezustand } = useSpiel();
  const { dealId } = useParams({ strict: false }) as { dealId?: string };
  if (!stand) return <OhneSpiel titel="Bankentscheidung" laedt={ladezustand === 'laedt'} />;
  return <EntscheidungMitSpiel stand={stand} dealId={dealId ?? ''} />;
}

function EntscheidungMitSpiel({ stand, dealId }: { stand: Spielstand; dealId: string }) {
  const fuehreAus = useBefehl();
  const [pruef, setPruef] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const ansicht = entscheidungAnsicht(stand, dealId);
  const titel = trackerAnsicht(stand, dealId, weltDerApp())?.titel ?? 'dein Kauf';
  const angebotId = stand.deals[dealId]?.angebotId ?? '';
  const laeuft = ansicht.karten.some((k) => k.typ === 'LAEUFT');

  if (!stand.deals[dealId]) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Bankentscheidung</h1>
        <p className="text-muted">Diesen Kauf gibt es in deinem Spiel nicht.</p>
      </div>
    );
  }

  const ausfuehren = (b: BefehlDaten) => {
    const r = fuehreAus(b);
    if (!r.ok) setFehler(FEHLER_TEXTE[r.fehler.code]);
    else {
      setFehler(null);
    }
    return r.ok;
  };
  const nachreichen = (antragId: string) => {
    const k = ansicht.karten.find((x) => x.antragId === antragId);
    if (k) ausfuehren({ typ: 'unterlagenNachreichen', antragId, unterlagen: k.fehlend });
  };

  return (
    <div className="max-w-6xl">
      <Link
        to="/spiel/$spielId/markt/kaeufe/$dealId"
        params={{ spielId: SPIEL_ID, dealId } as never}
        className="mb-3 inline-flex min-h-11 items-center text-primary underline hover:no-underline"
      >
        Zurück zum Kauf
      </Link>
      <h1 className="mt-0 mb-1 text-3xl">Bankentscheidung: {titel}</h1>
      <p className="mt-0 mb-1 max-w-prose text-muted">
        Der Prüfzins der Bank ist nicht dein Zins: Sie testet, ob du die Rate auch bei höheren Zinsen trägst.
        Wie die Bank deinen Haushalt rechnet, siehst du in Schritt 2 der Anfrage. Mehr dazu in der Lektion{' '}
        <Link to="/lektion/$id" params={{ id: 'l13' }} className={textLink}>
          Die Bank rechnet vorsichtiger als du
        </Link>
        .
      </p>
      {ansicht.kaufpreisCent !== null ? (
        <p className="mt-0 mb-1 max-w-prose text-muted">
          Die Banken haben mit einem Kaufpreis von {euro(ansicht.kaufpreisCent, true)} gerechnet, so wie er
          bei deiner Anfrage galt. Hat sich der Angebotspreis seitdem geändert, frag mit dem neuen Preis neu
          an.
        </p>
      ) : null}
      <p className="mt-0 mb-4 flex flex-wrap gap-x-6">
        {laeuft ? null : (
          <Link
            to="/spiel/$spielId/finanzen/anfrage"
            params={{ spielId: SPIEL_ID }}
            search={{ deal: dealId, schritt: 1 }}
            className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
          >
            Mit geänderten Eckdaten neu anfragen
          </Link>
        )}
        <Link
          to="/rechner/kalkulator"
          search={{ spiel: SPIEL_ID, angebot: angebotId } as never}
          className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
        >
          Im Kalkulator durchrechnen
        </Link>
      </p>
      {ansicht.karten.length === 0 ? (
        <div className="rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch keine Anfrage</p>
          <p className="mt-1 mb-3 text-muted">
            Frag die Finanzierung zuerst bei einer oder mehreren Banken an.
          </p>
          <Link
            to="/spiel/$spielId/finanzen/anfrage"
            params={{ spielId: SPIEL_ID }}
            search={{ deal: dealId, schritt: 1 }}
            className={knopfUmriss}
          >
            Finanzierung anfragen
          </Link>
        </div>
      ) : (
        <>
          {ansicht.alleAbsagen && ansicht.haeufigsterGrund ? (
            <p
              role="status"
              className="mb-4 rounded-blatt border border-border-control bg-surface p-4 font-medium"
            >
              {ansicht.keineBank ? `${KEIN_HEBEL_TEXT} ` : 'Alle Banken sagen ab. '}
              Häufigster Grund: {ansicht.haeufigsterGrund}
              {ansicht.keineBank ? (
                <span className="mt-1 block font-normal text-muted">
                  Such ein günstigeres Objekt: Im Gebot siehst du deinen Höchstpreis, und mehr Eigenkapital
                  auf dem Konto ändert die Rechnung der Bank.
                </span>
              ) : null}
            </p>
          ) : null}
          <div className="grid gap-4 erweitert:grid-cols-3">
            {ansicht.karten.map((k) => (
              <ErgebnisKarte
                key={k.antragId}
                karte={k}
                dealId={dealId}
                onAnnehmen={(id) => setPruef(id)}
                onAblehnen={(antragId) => ausfuehren({ typ: 'kreditangebotAblehnen', antragId })}
                onNachreichen={nachreichen}
              />
            ))}
          </div>
          {ansicht.vergleich ? <Angebotsvergleich vergleich={ansicht.vergleich} /> : null}
        </>
      )}
      {fehler ? (
        <p role="alert" className="mt-4 font-medium text-critical">
          {fehler}
        </p>
      ) : null}
      {pruef ? (
        <AnnahmePruefschritt
          stand={stand}
          dealId={dealId}
          antragId={pruef}
          onSchliessen={() => {
            setPruef(null);
            setFehler(null);
          }}
        />
      ) : null}
    </div>
  );
}
