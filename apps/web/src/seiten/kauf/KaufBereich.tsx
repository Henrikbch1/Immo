import { offenerDealZu, type Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { trackerAnsicht } from './ansicht.ts';
import { GebotDialog } from './GebotDialog.tsx';
import { GegenangebotAnnehmen } from './GegenangebotAnnehmen.tsx';
import { gebotAnsicht } from './gebot.ts';

/**
 * Kaufen im Exposé (S-18): Kauf starten, Gebot abgeben, Gebotsverlauf. Der Verlauf steht in einem
 * Statusbereich, damit neue Antworten angesagt werden.
 */
export function KaufBereich({ stand, angebotId }: { stand: Spielstand; angebotId: string }) {
  const fuehreAus = useBefehl();
  const [dialog, setDialog] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const welt = weltDerApp();
  const deal = offenerDealZu(stand, angebotId);
  const a = deal ? gebotAnsicht(stand, deal.id, welt) : null;
  const t = deal ? trackerAnsicht(stand, deal.id, welt) : null;
  const letztesGebot = deal?.gebote.at(-1);
  // Solange eine Runde offen ist, wartest du auf die Antwort: kein zweiter Primärknopf daneben.
  const kannBieten =
    t?.phase === 'VERHANDLUNG' && (letztesGebot === undefined || letztesGebot.antwort !== undefined);

  const starten = () => {
    const r = fuehreAus({ typ: 'dealStarten', angebotId });
    if (!r.ok) setFehler(FEHLER_TEXTE[r.fehler.code]);
    else {
      setFehler(null);
      setMeldung('Kauf gestartet. Jetzt kannst du ein Gebot abgeben.');
    }
  };

  return (
    <section aria-labelledby="kauf-titel">
      <h2 id="kauf-titel" className="mt-0 mb-1 text-xl">
        Kaufen
      </h2>
      {!deal || !a || !t ? (
        <>
          <p className="mt-0 mb-3 text-muted">
            Mit dem Start legst du einen Kauf an. Es kostet nichts und bindet dich nicht.
          </p>
          <button type="button" className={knopfPrimaer} onClick={starten}>
            Kauf starten
          </button>
        </>
      ) : (
        <>
          <p role="status" className="mt-0 mb-3 max-w-prose font-medium">
            {meldung ?? t.statusZeile}
          </p>
          {a.verlauf.length > 0 ? (
            <ol aria-label="Gebotsverlauf" className="mt-0 mb-3 list-none space-y-1 p-0">
              {a.verlauf.map((z) => (
                <li key={z} className="tabular">
                  {z}
                </li>
              ))}
            </ol>
          ) : null}
          {t.phase === 'VERHANDLUNG' ? (
            <GegenangebotAnnehmen stand={stand} dealId={deal.id} onAngenommen={setMeldung} />
          ) : null}
          <div className="flex flex-wrap gap-3">
            {kannBieten ? (
              <button type="button" className={knopfPrimaer} onClick={() => setDialog(true)}>
                {letztesGebot ? 'Neu bieten' : 'Gebot abgeben'}
              </button>
            ) : null}
            <Link
              to="/spiel/$spielId/markt/kaeufe/$dealId"
              params={{ spielId: SPIEL_ID, dealId: deal.id } as never}
              className={knopfUmriss}
            >
              Kauf verfolgen
            </Link>
          </div>
          <GebotDialog
            offen={dialog}
            onSchliessen={() => setDialog(false)}
            dealId={deal.id}
            a={a}
            onAbgegeben={setMeldung}
          />
        </>
      )}
      {fehler ? (
        <p role="alert" className="mt-3 mb-0 font-medium text-critical">
          {fehler}
        </p>
      ) : null}
    </section>
  );
}
