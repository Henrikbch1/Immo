import type { Linse } from '@immo/sim-core';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { useNamen } from '../../spiel/useNamen.ts';
import { type Eintrag, SPALTEN, vermietetText } from './ansicht.ts';
import { BewertungsZelle } from './BewertungsZelle.tsx';

/** Karten für schmale Fenster und als Wahlansicht: je Objekt drei Werte der Linse und die Bewertung (S-20, mobil). */
export function PortfolioKarten({
  eintraege,
  linse,
  ausgewaehlt,
  onWaehle,
}: {
  eintraege: readonly Eintrag[];
  linse: Linse;
  ausgewaehlt: ReadonlySet<string>;
  onWaehle: (objektId: string, an: boolean) => void;
}) {
  const namen = useNamen();
  const spalten = SPALTEN[linse].slice(0, 3);
  return (
    <ul className="m-0 grid list-none gap-3 p-0 mittel:grid-cols-2 gross:grid-cols-3">
      {eintraege.map((e) =>
        e.art === 'gruppe' ? (
          <li key={`g-${e.schluessel}`} className="col-span-full mt-2 font-display text-lg font-semibold">
            {e.titel}
          </li>
        ) : (
          <li
            key={e.zeile.objekt}
            className={`rounded-blatt border border-border-decor p-4 [content-visibility:auto] ${ausgewaehlt.has(e.zeile.objekt) ? 'bg-primary-tint' : 'bg-raised'}`}
          >
            <label className="mb-1 flex min-h-11 items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={ausgewaehlt.has(e.zeile.objekt)}
                onChange={(ev) => onWaehle(e.zeile.objekt, ev.target.checked)}
                className="size-5"
              />
              Auswählen<span className="sr-only">: {namen.objekt(e.zeile.objekt)}</span>
            </label>
            <ObjektLink objektId={e.zeile.objekt} className={`${textLinkZiel} text-lg font-medium`}>
              {namen.objekt(e.zeile.objekt)}
            </ObjektLink>
            <p className="mt-0 mb-2 text-sm text-muted">{vermietetText(e.zeile)}</p>
            <dl className="m-0 mb-3 grid grid-cols-[1fr_auto] gap-x-4 gap-y-0.5 text-sm">
              {spalten.map((s) => (
                <div key={s.id} className="contents">
                  <dt className="text-muted">{s.titel}</dt>
                  <dd className="tabular m-0 text-right">{s.text(e.zeile)}</dd>
                </div>
              ))}
            </dl>
            <BewertungsZelle b={e.zeile.bewertung[linse]} />
          </li>
        ),
      )}
    </ul>
  );
}
