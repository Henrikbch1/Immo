import type { AngebotSicht } from '@immo/sim-core';
import { euro, flaeche } from '../../spiel/texte.ts';

/**
 * Einheiten eines Mehrfamilienhauses im Exposé (S-13): je Einheit die Fläche und die Miete laut Exposé neben dem,
 * was die Unterlagen belegen. Was nicht geprüft ist, steht als „unbekannt“ da (INV-09: kein Blick auf die Wahrheit).
 */
export function EinheitenListe({ einheiten }: { einheiten: NonNullable<AngebotSicht['einheiten']> }) {
  const geprueft = einheiten.filter((e) => e.geprueft !== null).length;
  const leer = einheiten.filter((e) => e.exposeMieteCent <= 0).length;
  return (
    <section aria-labelledby="einheiten-titel">
      <h2 id="einheiten-titel" className="mt-0 mb-1 text-xl">
        Einheiten im Haus
      </h2>
      <p className="mt-0 mb-3 text-muted">
        {einheiten.length} Einheiten, laut Exposé {leer === 0 ? 'alle vermietet' : `${leer} leer`}. Die
        Unterlagen prüfen{' '}
        {geprueft === einheiten.length
          ? 'alle Einheiten'
          : `bisher ${geprueft} von ${einheiten.length} Einheiten`}
        .
      </p>
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: Die schmale Tabelle scrollt waagerecht und ist so per Tastatur erreichbar. */}
      <section aria-label="Einheiten, waagerecht scrollbar" tabIndex={0} className="overflow-x-auto">
        <table className="w-full min-w-[34rem] border-collapse text-left">
          <caption className="sr-only">
            Einheiten mit Fläche, Miete laut Exposé und geprüftem Stand der Mieterliste
          </caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-2 pr-4 font-medium">
                Einheit
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Fläche
              </th>
              <th scope="col" className="py-2 pr-4 text-right font-medium">
                Miete laut Exposé
              </th>
              <th scope="col" className="py-2 font-medium">
                Geprüft
              </th>
            </tr>
          </thead>
          <tbody>
            {einheiten.map((e) => (
              <tr key={e.nr} className="border-b border-border-decor align-top">
                <th scope="row" className="py-2 pr-4 font-medium">
                  Einheit {e.nr}
                </th>
                <td className="tabular py-2 pr-4 text-right">{flaeche(e.flaecheM2x100)}</td>
                <td className="tabular py-2 pr-4 text-right">
                  {e.exposeMieteCent > 0 ? euro(e.exposeMieteCent, true) : 'leer'}
                </td>
                <td className="py-2">
                  {e.geprueft === null ? (
                    <span className="text-muted">unbekannt, Unterlagen prüfen</span>
                  ) : (
                    <>
                      {e.geprueft.istMieteCent > 0
                        ? `Miete ${euro(e.geprueft.istMieteCent, true)} laut Mietvertrag`
                        : 'laut Unterlagen leer'}
                      {e.geprueft.rueckstandCent > 0 ? (
                        <span className="block text-sm">
                          Rückstand {euro(e.geprueft.rueckstandCent, true)}
                        </span>
                      ) : (
                        <span className="block text-sm text-muted">kein Rückstand</span>
                      )}
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </section>
  );
}
