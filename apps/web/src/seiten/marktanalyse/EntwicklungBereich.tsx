import type { Spielstand, Welt } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { useMemo, useState } from 'react';
import { Linien } from '../../komponenten/diagramme/Linien.tsx';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { RegionenOptionen } from '../../komponenten/RegionenOptionen.tsx';
import { euro, monatKurz } from '../../spiel/texte.ts';
import { entwicklung, entwicklungText, renditeText, tabellenPunkte, trendText } from './verlauf.ts';

const REIHEN = ['Kaufpreis', 'Miete'] as const;

/** Preis- und Mietverlauf einer Region seit Spielbeginn. */
export function EntwicklungBereich({
  stand,
  welt,
  regionId,
  onRegion,
}: {
  stand: Spielstand;
  welt: Welt;
  regionId: string;
  onRegion: (id: string) => void;
}) {
  const [tabelle, setTabelle] = useState(false);
  const e = useMemo(() => entwicklung(stand, welt, regionId), [stand, welt, regionId]);
  const name = welt.regionen.find((r) => r.id === regionId)?.name ?? '';
  return (
    <section aria-labelledby="verlauf-titel" className="mb-8">
      <h2 id="verlauf-titel" className="mt-0 mb-2 text-xl">
        Wie sich Preise und Mieten entwickeln
      </h2>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <label className="block w-full max-w-72 text-sm font-medium">
          Region
          <select
            className="mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-3 text-base font-normal text-fg fokus-am-rahmen"
            value={regionId}
            onChange={(x) => onRegion(x.target.value)}
          >
            <RegionenOptionen regionen={welt.regionen} />
          </select>
        </label>
        {e ? (
          <button
            type="button"
            className={knopfUmriss}
            aria-pressed={tabelle}
            onClick={() => setTabelle(!tabelle)}
          >
            {tabelle ? 'Als Diagramm anzeigen' : 'Als Tabelle anzeigen'}
          </button>
        ) : null}
      </div>
      {e ? (
        <>
          <p className="mt-0 mb-2 max-w-prose">
            {entwicklungText(name, e)} {renditeText(e)}
          </p>
          {tabelle ? (
            <table className="tabular w-full max-w-2xl border-collapse">
              <caption className="sr-only">Kaufpreis und Miete je Quadratmeter in {name}</caption>
              <thead>
                <tr className="border-b border-border-control text-sm text-muted">
                  <th scope="col" className="py-2 pr-2 text-left font-medium">
                    Monat
                  </th>
                  <th scope="col" className="py-2 pr-2 text-right font-medium">
                    Kaufpreis je m²
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    Miete je m²
                  </th>
                </tr>
              </thead>
              <tbody>
                {tabellenPunkte(e.punkte).map((p) => (
                  <tr key={p.monat} className="border-b border-border-decor">
                    <th scope="row" className="py-2 pr-2 text-left font-normal">
                      {monatKurz(p.monat)}
                    </th>
                    <td className="py-2 pr-2 text-right">{euro(p.preisCentJeM2, true)}</td>
                    <td className="py-2 text-right">{euro(p.mieteCentJeM2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <>
              <p className="m-0 text-sm text-muted">
                Veränderung seit {monatKurz(e.punkte[0]?.monat ?? stand.uhr.monat)}
              </p>
              <Linien
                punkte={e.linien}
                reihen={REIHEN}
                format={trendText}
                achse={(w) => formatProzentAusBp(w, w % 100 === 0 ? 0 : 1)}
                beschreibung={`Veränderung von Kaufpreis und Miete in ${name}. Die Beträge stehen in der Tabelle.`}
              />
            </>
          )}
          <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
            Marktniveau der Region, geschätzt. Einzelne Angebote liegen darüber oder darunter.
          </p>
        </>
      ) : (
        <p className="mt-0 mb-0 max-w-prose text-muted">
          Der Verlauf beginnt mit deinem nächsten Monat. Danach siehst du hier, ob Preise oder Mieten in{' '}
          {name} schneller steigen.
        </p>
      )}
    </section>
  );
}
