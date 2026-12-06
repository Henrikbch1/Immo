import type { ObjektDetail } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, monatLang } from '../../spiel/texte.ts';

/** Finanzierung (S-21): Darlehen des Objekts mit Zins, Rate, Bindung und Restschuld. */
export function FinanzierungReiter({ d }: { d: ObjektDetail }) {
  if (d.darlehen.length === 0) {
    return (
      <p className="m-0 max-w-prose text-muted">
        Für dieses Objekt läuft kein Darlehen. Du hast es ohne Kredit gekauft.
      </p>
    );
  }
  return (
    <ul className="m-0 grid list-none gap-6 p-0">
      {d.darlehen.map((k) => (
        <li key={k.id}>
          <h3 className="mt-0 mb-2 text-lg">Darlehen {k.id}</h3>
          <dl className="m-0 grid max-w-xl grid-cols-[1fr_auto] gap-x-6 gap-y-1">
            <dt className="text-muted">Restschuld</dt>
            <dd className="tabular m-0 text-right">{euro(k.restschuldCent, true)}</dd>
            <dt className="text-muted">Ursprünglich</dt>
            <dd className="tabular m-0 text-right">{euro(k.ursprungCent, true)}</dd>
            <dt className="text-muted">Sollzins</dt>
            <dd className="tabular m-0 text-right">{formatProzentAusBp(k.sollzinsBp)}</dd>
            <dt className="text-muted">Anfängliche Tilgung</dt>
            <dd className="tabular m-0 text-right">{formatProzentAusBp(k.anfTilgungBp)}</dd>
            <dt className="text-muted">Rate im Monat</dt>
            <dd className="tabular m-0 text-right">{euro(k.rateCent, true)}</dd>
            <dt className="text-muted">Davon Zinsen und Tilgung der nächsten Rate</dt>
            <dd className="tabular m-0 text-right">
              {euro(k.naechsteRate.zinsCent, true)} und {euro(k.naechsteRate.tilgungCent, true)}
            </dd>
            <dt className="text-muted">Zinsbindung</dt>
            <dd className="m-0 text-right">
              {k.zinsbindungJahre} Jahre, endet {monatLang(k.bindungEnde)}
            </dd>
            <dt className="text-muted">Restschuld am Ende der Bindung</dt>
            <dd className="tabular m-0 text-right">{euro(k.restschuldEndeBindungCent, true)}</dd>
          </dl>
        </li>
      ))}
    </ul>
  );
}
