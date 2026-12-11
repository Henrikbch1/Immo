import type { Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { euro } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import type { TrackerAnsicht } from './ansicht.ts';
import { GebotDialog } from './GebotDialog.tsx';
import { GegenangebotAnnehmen } from './GegenangebotAnnehmen.tsx';
import { gebotAnsicht } from './gebot.ts';

/**
 * „Jetzt dran“ im Tracker, solange noch kein Preis vereinbart ist (S-18 im Tracker): Gebot abgeben mit Angebotspreis,
 * deinem Höchstpreis und dem Gebotsverlauf; daneben die Finanzierung, die parallel laufen kann. Die Untergrenze des
 * Verkäufers bleibt verdeckt (INV-09), seine Antwort zeigt, wie weit er geht.
 */
export function Verhandlung({ stand, t }: { stand: Spielstand; t: TrackerAnsicht }) {
  const [dialog, setDialog] = useState(false);
  const [meldung, setMeldung] = useState<string | null>(null);
  const deal = stand.deals[t.dealId];
  const a = deal ? gebotAnsicht(stand, deal.id, weltDerApp()) : null;
  if (!deal || !a) return null;
  const letztes = deal.gebote.at(-1);
  const kannBieten = letztes === undefined || letztes.antwort !== undefined;
  const naechstes =
    letztes === undefined
      ? 'Gib ein Gebot ab. Es bindet dich nicht, erst der Notarvertrag.'
      : letztes.antwort === undefined
        ? 'Der Verkäufer prüft dein Gebot. Seine Antwort kommt mit dem nächsten Monat in den Posteingang.'
        : letztes.antwort === 'GEGEN'
          ? 'Der Verkäufer hat ein Gegenangebot gemacht. Du kannst es annehmen oder neu bieten.'
          : 'Du kannst neu bieten.';

  return (
    <section
      aria-labelledby="jetzt-titel"
      className="mb-6 rounded-blatt border-2 border-primary bg-surface p-4"
    >
      <h2 id="jetzt-titel" className="mt-0 mb-1 text-xl">
        Jetzt dran: Preis verhandeln
      </h2>
      <p role="status" className="mt-0 mb-3 max-w-prose">
        {meldung ?? naechstes}
      </p>
      <dl className="m-0 mb-3 grid gap-x-8 gap-y-2 sm:grid-cols-2">
        <div>
          <dt className="text-sm font-medium text-muted">Angebotspreis</dt>
          <dd className="tabular m-0 text-lg font-semibold">{euro(a.angebotspreisCent, true)}</dd>
        </div>
        <div>
          <dt className="text-sm font-medium text-muted">
            {'Dein Höchstpreis (0\u00a0€ Überschuss im Monat)'}
          </dt>
          <dd className="tabular m-0 text-lg font-semibold">
            {a.hoechstpreisCent !== null ? euro(a.hoechstpreisCent, true) : 'nicht berechenbar'}
          </dd>
        </div>
      </dl>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        Was der Verkäufer mindestens haben will, sagt er nicht. Seine Antwort auf dein Gebot zeigt, wie weit
        er geht. {a.konkurrenz}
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
      <GegenangebotAnnehmen stand={stand} dealId={deal.id} onAngenommen={setMeldung} />
      <div className="flex flex-wrap gap-3">
        {kannBieten ? (
          <button type="button" className={knopfPrimaer} onClick={() => setDialog(true)}>
            {letztes ? 'Neu bieten' : 'Gebot abgeben'}
          </button>
        ) : null}
        {a.hatZusage ? null : (
          <Link
            to="/spiel/$spielId/finanzen/anfrage"
            params={{ spielId: SPIEL_ID }}
            search={{ deal: t.dealId, schritt: 1 }}
            className={knopfUmriss}
          >
            Finanzierung anfragen
          </Link>
        )}
      </div>
      {a.hatZusage ? null : (
        <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
          Die Finanzierung kannst du schon jetzt anfragen, parallel zur Verhandlung. Spätestens vor dem
          Notartermin solltest du eine Zusage haben.
        </p>
      )}
      <GebotDialog
        offen={dialog}
        onSchliessen={() => setDialog(false)}
        dealId={deal.id}
        a={a}
        onAbgegeben={setMeldung}
      />
    </section>
  );
}
