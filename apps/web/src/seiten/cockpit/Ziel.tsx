import type { Spielstand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { zielAnsicht } from './ansicht.ts';

/** Dein Ziel: der Vorsatz aus dem Debrief und die freien Aktionspunkte des Monats. */
export function Ziel({ stand }: { stand: Spielstand }) {
  const z = zielAnsicht(stand, weltDerApp());
  return (
    <section aria-labelledby="ziel-titel">
      <h2 id="ziel-titel" className="m-0 mb-1 text-xl">
        Dein Ziel
      </h2>
      <div className="border-t border-border-decor pt-3">
        {z.vorsatz ? (
          <>
            <p className="m-0 max-w-prose font-medium">{z.vorsatz.text}</p>
            <p className="mt-1 mb-0 text-sm text-muted">
              Dein Vorsatz aus dem Rückblick auf {z.vorsatz.jahr}.
            </p>
          </>
        ) : z.ziel ? null : (
          <p className="m-0 max-w-prose">
            Noch kein Vorsatz. Nach dem ersten Jahresabschluss kannst du dir im Rückblick einen vornehmen.{' '}
            <Link to="/spiel/$spielId/jahresabschluss" params={{ spielId: SPIEL_ID }} className={textLink}>
              Zum Jahresabschluss
            </Link>
          </p>
        )}
        {z.ziel ? (
          <p className={z.vorsatz ? 'mt-3 mb-0' : 'm-0'}>
            {z.ziel.titel}: {z.ziel.istText} von {z.ziel.zielText}
            {z.ziel.bisText ? ` bis ${z.ziel.bisText}` : ''}.
          </p>
        ) : null}
        <p className="mt-1 mb-0 text-sm">
          <Link to="/spiel/$spielId/ziele" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
            {z.ziel ? 'Ziele und Meilensteine' : 'Ziel setzen'}
          </Link>
        </p>
        <p className="mt-3 mb-0 text-sm">{z.apText}</p>
      </div>
    </section>
  );
}
