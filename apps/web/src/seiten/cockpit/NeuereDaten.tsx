import type { Spielstand } from '@immo/sim-core';
import { weltDerApp } from '../../spiel/welt.ts';

/** Der Stand stammt von einer älteren Fassung der App (ZQ2 T8). Verschwindet mit dem nächsten Monat, dann rechnet er neu. */
export function NeuereDaten({ stand }: { stand: Spielstand }) {
  const { weltHash } = stand.meta;
  if (weltHash === null || weltHash === weltDerApp().hash) return null;
  return (
    <p className="mt-0 mb-8 max-w-prose border-l-2 border-info pl-4">
      <span className="block font-medium">Das Spiel wurde aktualisiert</span>
      Seit deinem letzten Monat gibt es neue Regeln oder Ereignisse. Sie gelten ab dem nächsten „Weiter“.
      Preise und Mieten in deinen Regionen laufen weiter wie bisher.
    </p>
  );
}
