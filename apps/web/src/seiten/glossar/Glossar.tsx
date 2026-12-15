import { Link } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { ankerVon, glossarAnsicht, ZIFFERN } from './ansicht.ts';

/**
 * S-34 Glossar (Z20 T2): Begriffe A bis Z wie ein Register im Aktenordner (ADR 0012). Links das Register der
 * Anfangsbuchstaben, rechts die Einträge. Die Suche findet auch Synonyme und Abkürzungen („LTV“).
 */
export function Glossar({ suche: start = '' }: { suche?: string }) {
  useSeitentitel('Glossar');
  const [suche, setSuche] = useState(start);
  const a = useMemo(() => glossarAnsicht(suche), [suche]);
  const sucht = suche.trim().length > 0;
  return (
    <div className="max-w-4xl">
      <h1 className="mt-0 text-3xl">Glossar</h1>
      <p className="max-w-prose text-lg text-muted">
        Was ein Begriff heißt, wie man ihn rechnet und wo er steht. Jeder unterstrichene Fachbegriff im Spiel
        führt hierher.
      </p>
      <div className="mt-4 max-w-md">
        <label htmlFor="glossar-suche" className="block font-medium">
          Begriff oder Abkürzung suchen
        </label>
        <input
          id="glossar-suche"
          type="search"
          value={suche}
          onChange={(e) => setSuche(e.target.value)}
          className="mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-3"
          autoComplete="off"
        />
        <p className="mt-1 mb-0 text-sm text-muted" aria-live="polite">
          {sucht
            ? a.treffer === 1
              ? '1 Begriff gefunden'
              : `${a.treffer} Begriffe gefunden`
            : `${a.treffer} Begriffe`}
        </p>
      </div>

      <div className="mt-6 grid gap-6 erweitert:grid-cols-[3.5rem_minmax(0,1fr)]">
        {sucht ? (
          <div />
        ) : (
          <nav
            aria-label="Register A bis Z"
            className="erweitert:sticky erweitert:top-4 erweitert:self-start"
          >
            <ol className="m-0 flex list-none flex-wrap gap-1 p-0 erweitert:flex-col erweitert:gap-0">
              {a.register.map((r) => (
                <li key={r.zeichen}>
                  {r.belegt ? (
                    <a
                      href={`#${ankerVon(r.zeichen)}`}
                      onClick={(e) => {
                        e.preventDefault();
                        document.getElementById(ankerVon(r.zeichen))?.scrollIntoView();
                        document.getElementById(ankerVon(r.zeichen))?.focus();
                      }}
                      className="inline-flex min-h-8 min-w-8 items-center justify-center rounded-bedien font-display font-semibold text-primary no-underline hover:bg-surface erweitert:w-full erweitert:justify-start erweitert:border-l-2 erweitert:border-l-border-decor erweitert:pl-2 erweitert:hover:border-l-primary"
                    >
                      {r.zeichen === ZIFFERN ? (
                        <>
                          0<span className="sr-only"> bis 9</span>
                        </>
                      ) : (
                        r.zeichen
                      )}
                    </a>
                  ) : (
                    <span
                      aria-hidden
                      className="inline-flex min-h-8 min-w-8 items-center justify-center font-display text-subtle erweitert:w-full erweitert:justify-start erweitert:border-l-2 erweitert:border-l-transparent erweitert:pl-2"
                    >
                      {r.zeichen}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          </nav>
        )}
        <div>
          {a.treffer === 0 ? (
            <p className="m-0">
              Kein Begriff passt zu „{suche.trim()}“. Versuch ein kürzeres Wort oder eine Abkürzung wie LTV
              oder AfA.
            </p>
          ) : null}
          {a.gruppen.map((g) => (
            <section
              key={g.zeichen || 'treffer'}
              aria-labelledby={g.zeichen ? ankerVon(g.zeichen) : undefined}
              aria-label={g.zeichen ? undefined : 'Suchergebnis'}
              className="mb-6"
            >
              {g.zeichen ? (
                <h2
                  id={ankerVon(g.zeichen)}
                  tabIndex={-1}
                  className="m-0 border-b border-border-decor pb-1 font-display text-2xl text-muted"
                >
                  {g.zeichen}
                </h2>
              ) : null}
              <dl className="m-0">
                {g.begriffe.map((b) => (
                  <div key={b.id} className="border-b border-border-decor py-3">
                    <dt>
                      <Link
                        to="/glossar/$begriff"
                        params={{ begriff: b.id }}
                        className="font-display text-xl font-semibold text-fg no-underline hover:text-primary hover:underline"
                      >
                        {b.wort}
                      </Link>
                      {b.synonyme.length > 0 ? (
                        <span className="ml-2 text-sm text-muted">auch {b.synonyme.join(', ')}</span>
                      ) : null}
                    </dt>
                    <dd className="m-0 mt-1 max-w-prose text-muted">{b.kurz}</dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
