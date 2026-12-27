import type { AngebotSicht, StelleSicht } from '@immo/sim-core';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { STELLEN_NAME } from '../../spiel/stellen.ts';
import { anstrichFolge, stelleText, zweiterBlick } from './ansicht.ts';

export interface StellenAktionen {
  ansehen: (s: StelleSicht) => void;
  genauer: (s: StelleSicht) => void;
  anstreichen: (s: StelleSicht, an: boolean) => void;
}

export const zeilenId = (stelle: string) => `stelle-${stelle.toLowerCase()}`;

/**
 * Das Besichtigungsprotokoll (ZR T8): eine Zeile je Stelle, sie füllt sich, sobald du hinsiehst. Eine angestrichene Stelle trägt den
 * roten Strich am Rand. Nicht angesehene Stellen stehen ohne jeden Hinweis da (INV-09). Ohne `aktionen` nur zum Lesen.
 */
export function StellenListe({
  stellen,
  sicht,
  erklaeren,
  gewaehlt = null,
  aktionen,
}: {
  stellen: readonly StelleSicht[];
  sicht: AngebotSicht;
  erklaeren: boolean;
  gewaehlt?: string | null;
  aktionen?: StellenAktionen;
}) {
  return (
    <ul className="m-0 list-none border-t border-border-decor p-0">
      {stellen.map((s) => {
        const name = STELLEN_NAME[s.stelle];
        const zweiter = zweiterBlick(s, sicht.objektart);
        const zeichen = s.blick !== null && s.blick.stufe !== 'UNAUFFAELLIG';
        return (
          <li
            key={s.stelle}
            data-stelle={s.stelle}
            className={`border-b border-l-4 border-b-border-decor py-3 pl-3 ${
              s.angestrichen ? 'border-l-karmin' : 'border-l-transparent'
            } ${gewaehlt === s.stelle ? 'bg-surface' : ''}`}
          >
            <div className="flex min-h-11 items-center justify-between gap-3">
              <h3 id={zeilenId(s.stelle)} tabIndex={-1} className="m-0 text-base font-semibold">
                {name}
                {s.angestrichen ? <span className="font-normal text-karmin"> angestrichen</span> : null}
              </h3>
              {s.blick ? null : aktionen ? (
                <button
                  type="button"
                  onClick={() => aktionen.ansehen(s)}
                  className={knopfUmriss}
                  aria-label={`${name} ansehen`}
                >
                  Ansehen
                </button>
              ) : (
                <span className="text-muted">nicht angesehen</span>
              )}
            </div>
            {s.blick ? <p className="m-0 max-w-prose">{stelleText(s, sicht)}</p> : null}
            {zweiter ? <p className="mt-1 mb-0 max-w-prose">Genauer hingesehen: {zweiter}</p> : null}
            {s.angestrichen && erklaeren ? (
              <p className="mt-1 mb-0 max-w-prose text-sm text-muted">{anstrichFolge(s, sicht.objektart)}</p>
            ) : null}
            {zeichen && aktionen ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {s.blick?.genauer ? null : (
                  <button
                    type="button"
                    onClick={() => aktionen.genauer(s)}
                    className={knopfUmriss}
                    aria-label={`${name}: genauer hinsehen`}
                  >
                    Genauer hinsehen
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => aktionen.anstreichen(s, !s.angestrichen)}
                  className={knopfUmriss}
                  aria-label={`${name}: ${s.angestrichen ? 'Anstrich entfernen' : 'anstreichen'}`}
                >
                  {s.angestrichen ? 'Anstrich entfernen' : 'Anstreichen'}
                </button>
              </div>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
