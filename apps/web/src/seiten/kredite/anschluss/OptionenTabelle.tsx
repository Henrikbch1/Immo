import { ShieldCheck } from 'lucide-react';
import { useId } from 'react';
import type { AnschlussAnsicht, Metrik, OptionZeile } from './ansicht.ts';

/**
 * Optionen als Auswahlgruppe (AK-S28-3): jede Zeile mit vollem Namen, Zahlen und einem Satz. Nichts ist vorgewählt, auch die
 * robusteste Option nicht. Auf dem Handy stehen die Zeilen untereinander, mit „Nur Unterschiede“ bleiben nur Zahlen, die
 * sich zwischen den Optionen unterscheiden. Gesperrte Optionen bleiben sichtbar und nennen den Grund.
 */
export function OptionenTabelle({
  ansicht,
  metriken,
  gewaehlt,
  onWaehlen,
}: {
  ansicht: AnschlussAnsicht;
  metriken: readonly Metrik[];
  gewaehlt: OptionZeile['option'] | null;
  onWaehlen: (o: OptionZeile['option']) => void;
}) {
  const gruppe = useId();
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 text-lg font-medium">Wie soll es nach der Zinsbindung weitergehen?</legend>
      <ul className="m-0 list-none space-y-3 p-0">
        {ansicht.optionen.map((o) => {
          const id = `${gruppe}-${o.option}`;
          const aktiv = gewaehlt === o.option;
          return (
            <li key={o.option}>
              <label
                htmlFor={id}
                className={`block rounded-blatt border p-3 ${
                  !o.verfuegbar
                    ? 'cursor-not-allowed border-border-decor bg-surface text-muted'
                    : aktiv
                      ? 'cursor-pointer border-primary bg-raised'
                      : 'cursor-pointer border-border-control bg-raised hover:border-primary'
                }`}
              >
                <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <input
                    id={id}
                    type="radio"
                    name={gruppe}
                    value={o.option}
                    checked={aktiv}
                    disabled={!o.verfuegbar}
                    onChange={() => onWaehlen(o.option)}
                    className="size-5 accent-[var(--primary)]"
                  />
                  <span className="text-base font-medium">{o.name}</span>
                  {o.robust ? (
                    <span className="inline-flex items-center gap-1 text-sm text-info">
                      <ShieldCheck aria-hidden size={16} strokeWidth={1.75} />
                      Robusteste Option, wenn die Zinsen steigen
                    </span>
                  ) : null}
                </span>
                {o.verfuegbar ? (
                  <>
                    <span className="mt-1 block pl-8 text-sm">{o.satz}</span>
                    <dl className="m-0 mt-2 grid grid-cols-1 gap-x-6 gap-y-1 pl-8 text-sm sm:grid-cols-2 erweitert:grid-cols-3">
                      {metriken.map((m) => (
                        <div key={m.id} className="flex flex-wrap justify-between gap-x-3">
                          <dt className="text-muted">{m.titel}</dt>
                          <dd className="tabular m-0">{m.wert(o)}</dd>
                        </div>
                      ))}
                    </dl>
                  </>
                ) : (
                  <span className="mt-1 block pl-8 text-sm">{o.sperre}</span>
                )}
              </label>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}
