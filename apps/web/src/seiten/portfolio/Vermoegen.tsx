import type { PortfolioZeile } from '@immo/sim-core';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { euro } from '../../spiel/texte.ts';
import { useNamen } from '../../spiel/useNamen.ts';
import { vermoegen } from './vermoegen.ts';

/**
 * Was dir gehört und was der Bank (S-20): ein Balken je Objekt, so lang wie sein Marktwert, geteilt in deinen Anteil und die
 * Restschuld. Die Beträge stehen als Text daneben, die Aussage hängt damit nicht an der Farbe.
 */
export function Vermoegen({ zeilen }: { zeilen: readonly PortfolioZeile[] }) {
  const namen = useNamen();
  const { balken, summe, laengster } = vermoegen(zeilen);
  if (laengster <= 0) return null;
  const breite = (cent: number) => `${(100 * cent) / laengster}%`;
  return (
    <section aria-labelledby="vermoegen-titel" className="mb-8">
      <h2 id="vermoegen-titel" className="mt-0 mb-1 text-xl">
        Was dir gehört, was der Bank
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        {summe.deinCent >= 0
          ? `Nach Abzug aller Schulden bleiben dir ${euro(summe.deinCent, true)}, geschätzt und vor Verkaufskosten und Steuern.`
          : `Die Schulden sind ${euro(-summe.deinCent, true)} höher als der geschätzte Wert.`}
      </p>
      <p aria-hidden className="mt-0 mb-3 flex flex-wrap gap-x-5 gap-y-1 text-sm">
        <span className="inline-flex items-center gap-2">
          <span className="size-3 rounded-[2px] bg-series-1" />
          Dein Anteil
        </span>
        {summe.schuldCent > 0 ? (
          <span className="inline-flex items-center gap-2">
            <span className="size-3 rounded-[2px] bg-series-2" />
            Restschuld bei der Bank
          </span>
        ) : null}
      </p>
      <ul className="m-0 grid list-none gap-3 p-0">
        {balken.map((b) => (
          <li key={b.objekt ?? 'weitere'}>
            <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-4">
              {b.objekt ? (
                <ObjektLink objektId={b.objekt} className={textLinkZiel}>
                  {namen.objekt(b.objekt)}
                </ObjektLink>
              ) : (
                <span>{b.anzahl} weitere Objekte</span>
              )}
              <span className="tabular text-sm">
                {b.deinCent >= 0
                  ? `${euro(b.deinCent, true)} deins`
                  : `${euro(-b.deinCent, true)} mehr Schuld als Wert`}
                {b.schuldCent > 0 ? `, ${euro(b.schuldCent, true)} Bank` : ', keine Schulden'}
              </span>
            </p>
            <div aria-hidden className="mt-1 flex h-3 gap-0.5">
              {b.deinCent > 0 ? (
                <span
                  className={`bg-series-1 ${b.schuldCent > 0 ? '' : 'rounded-r-[4px]'}`}
                  style={{ width: breite(b.deinCent) }}
                />
              ) : null}
              {b.schuldCent > 0 ? (
                <span className="rounded-r-[4px] bg-series-2" style={{ width: breite(b.schuldCent) }} />
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
