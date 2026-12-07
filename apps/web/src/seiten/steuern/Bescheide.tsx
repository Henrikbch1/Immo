import { euro } from '../../spiel/texte.ts';
import type { BescheidZeile } from './ansicht.ts';

/** Archiv der Bescheide: festgesetzte Steuerwirkung, Zahlung und der Monat, in dem sie gebucht wird oder wurde. */
export function Bescheide({ bescheide }: { bescheide: BescheidZeile[] }) {
  if (bescheide.length === 0) {
    return (
      <p className="m-0 max-w-prose text-muted">
        Noch kein Bescheid. Er kommt einige Monate, nachdem du die Erklärung abgegeben hast.
      </p>
    );
  }
  return (
    <ul className="m-0 list-none p-0">
      {bescheide.map((b) => (
        <li key={b.id} className="grid gap-x-4 border-b border-border-decor py-2 sm:grid-cols-[1fr_auto]">
          <div>
            <p className="m-0 font-medium">{b.titel}</p>
            <p className="m-0 text-sm text-muted">{b.monatText}</p>
          </div>
          <div className="sm:text-right">
            <p className="tabular m-0">{b.saldoText}</p>
            <p className="m-0 text-sm text-muted">Festgesetzt {euro(b.festgesetztCent, true)}</p>
          </div>
        </li>
      ))}
    </ul>
  );
}
