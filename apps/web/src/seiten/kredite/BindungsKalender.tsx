import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { monatLang } from '../../spiel/texte.ts';
import type { KreditUebersicht } from './ansicht.ts';

/**
 * Zinsbindungs-Kalender (S-28): je Jahr ein Satz („3 Darlehen enden 2029“), bei mehreren im selben Jahr der Hinweis auf
 * den Klumpen. Je Darlehen der Weg zum Anschluss, sobald das Bindungsende innerhalb von 36 Monaten liegt (AK-S28-1).
 */
export function BindungsKalender({ k, horizontMonate }: { k: KreditUebersicht; horizontMonate: number }) {
  return (
    <section aria-labelledby="bindung-titel" className="mt-8">
      <h3 id="bindung-titel" className="mt-0 mb-2 text-lg">
        Wann die Zinsbindung endet
      </h3>
      <ul className="m-0 list-none p-0">
        {k.bindungen.map((j) => (
          <li key={j.jahr} className="border-b border-border-decor py-2">
            <span className="font-medium">{j.satz}</span>
            {j.klumpen ? (
              <span className="text-muted">
                {' '}
                im selben Jahr. Dann hängt deine Finanzierung an einem Zinsniveau.
              </span>
            ) : null}
            <ul className="m-0 mt-1 list-none p-0 text-sm">
              {k.zeilen
                .filter((z) => j.ids.includes(z.id))
                .map((z) => (
                  <li key={z.id} className="flex flex-wrap items-center gap-x-3">
                    <span>
                      Darlehen {z.id} im {monatLang(z.bindungEnde)}
                    </span>
                    {z.monateBisEnde <= horizontMonate ? (
                      <Link
                        to="/spiel/$spielId/finanzen/kredit/$darlehenId/anschluss"
                        params={{ spielId: SPIEL_ID, darlehenId: z.id } as never}
                        className={textLinkZiel}
                      >
                        {z.gewaehlt ? `Anschluss ansehen für ${z.id}` : `Anschluss planen für ${z.id}`}
                      </Link>
                    ) : null}
                  </li>
                ))}
            </ul>
          </li>
        ))}
      </ul>
    </section>
  );
}
