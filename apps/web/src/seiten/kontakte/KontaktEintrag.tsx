import { useId } from 'react';
import { knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { AngebotLink } from '../markt/AngebotsListe.tsx';
import type { KontaktZeile } from './ansicht.ts';

/** Balken der Beziehung mit Marke für die nächste Wirkung, wie der Balken der Beleihung auf der Bankseite. */
export function BeziehungsBalken({ k }: { k: Pick<KontaktZeile, 'beziehung' | 'marke' | 'stand'> }) {
  return (
    <div
      role="img"
      aria-label={`Beziehung: ${k.stand}${k.marke !== null ? `, nächste Marke bei ${k.marke}` : ''}`}
      className="relative mt-2 h-3 max-w-md rounded-bedien border border-border-control bg-surface"
    >
      <div className="h-full bg-primary" style={{ width: `${k.beziehung}%` }} />
      {k.marke !== null ? (
        <div className="absolute inset-y-[-4px] w-0.5 bg-fg" style={{ left: `${k.marke}%` }} />
      ) : null}
    </div>
  );
}

/** Ein Eintrag im Adressbuch: wer, wie gut ihr euch kennt, was es bringt, und das nächste Treffen mit seinen Folgen. */
export function KontaktEintrag({ k, onTreffen }: { k: KontaktZeile; onTreffen: (k: KontaktZeile) => void }) {
  const id = useId();
  return (
    <li
      aria-labelledby={`${id}-name`}
      className="grid gap-x-10 gap-y-3 border-t border-border-decor py-4 erweitert:grid-cols-[minmax(0,1fr)_minmax(0,18rem)]"
    >
      <div className="min-w-0">
        <h3 id={`${id}-name`} data-kontakt={k.id} tabIndex={-1} className="m-0 text-xl">
          {k.name}
        </h3>
        <p className="m-0 text-muted">{k.rolle}</p>
        {k.bekannt ? (
          <>
            <BeziehungsBalken k={k} />
            <p className="tabular mt-1 mb-0 font-medium">{k.stand}</p>
          </>
        ) : null}
        <p className="mt-2 mb-0 max-w-prose">{k.heute}</p>
        {k.hinweise.map((h) => (
          <p key={h.angebotId} className="mt-1 mb-0">
            Aktueller Hinweis:{' '}
            <AngebotLink angebotId={h.angebotId} className={textLinkZiel}>
              {h.text}
            </AngebotLink>
          </p>
        ))}
        {k.danach ? <p className="mt-1 mb-0 max-w-prose text-muted">{k.danach}</p> : null}
      </div>
      <div>
        <button
          type="button"
          className={`${knopfUmriss} w-full mittel:w-auto`}
          aria-disabled={k.treffen.gesperrt !== null}
          aria-describedby={`${id}-folge`}
          onClick={() => {
            if (k.treffen.gesperrt === null) onTreffen(k);
          }}
        >
          {k.treffen.knopf}
          <span className="sr-only">, {k.name}</span>
        </button>
        <p id={`${id}-folge`} className="mt-2 mb-0 text-sm text-muted">
          {k.treffen.gesperrt ?? k.treffen.folge}
          {k.verfall ? ` ${k.verfall}` : ''}
        </p>
      </div>
    </li>
  );
}
