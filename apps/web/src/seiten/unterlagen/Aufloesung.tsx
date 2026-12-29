import type { StelleImBlatt } from '@immo/sim-core';
import { begruendung } from '../../spiel/unterlagen.ts';
import { anteilRechnung, urteilText } from './ansicht.ts';

/** Urteil und Begründung zu einer Stelle, erst nach dem Abschluss. Bei der vertagten Maßnahme mit der Rechnung deines Anteils. */
export function Aufloesung({ s }: { s: StelleImBlatt }) {
  if (!s.aufloesung) return null;
  const rechnung = anteilRechnung(s);
  return (
    <div className="mt-2 max-w-prose">
      <p className="m-0">
        <strong className="font-semibold">
          {urteilText(s.id, s.aufloesung.urteil)}
          {s.aufloesung.ueberlesen ? ', und nicht angestrichen' : ''}.
        </strong>{' '}
        {begruendung(s)}
      </p>
      {rechnung ? (
        <dl className="m-0 mt-2 border-t border-border-decor">
          {rechnung.map((z) => (
            <div
              key={z.name}
              className={`flex items-baseline justify-between gap-4 py-1.5 ${
                z.summe ? 'border-t border-border-control font-semibold' : ''
              }`}
            >
              <dt>{z.name}</dt>
              <dd className="tabular m-0 whitespace-nowrap">{z.betrag}</dd>
            </div>
          ))}
        </dl>
      ) : null}
    </div>
  );
}
