import { exposeErklaerung, exposeSatz } from '@immo/content';
import { type AngebotSicht, EXPOSE_BAUSTEINE, exposeVariante, type Hilfestufe } from '@immo/sim-core';
import { euro, flaeche } from '../../spiel/texte.ts';

/** „Aus dem Exposé“ (S-13): die Angaben des Verkäufers, bei Hilfestufe 1 mit Erklärung. */
export function ExposeText({
  sicht,
  haus,
  hilfestufe,
  seed,
}: {
  sicht: AngebotSicht;
  haus: boolean;
  hilfestufe: Hilfestufe;
  /** Weltseed: Dasselbe Angebot klingt immer gleich. */
  seed: string;
}) {
  const bausteine = EXPOSE_BAUSTEINE.filter((b) => sicht.expose.textBausteine.includes(b));
  return (
    <section aria-labelledby="text-titel">
      <h2 id="text-titel" className="mt-0 mb-2 text-xl">
        Aus dem Exposé
      </h2>
      <dl className="m-0 mb-3 grid grid-cols-[auto_1fr] gap-x-5 gap-y-1">
        <dt className="text-muted">{haus ? 'Wohnfläche gesamt' : 'Wohnfläche'}</dt>
        <dd className="tabular m-0">{flaeche(sicht.expose.flaecheM2x100)}</dd>
        <dt className="text-muted">{haus ? 'Miete aller Einheiten im Monat' : 'Miete im Monat'}</dt>
        <dd className="tabular m-0">{euro(sicht.expose.istMieteCent)}</dd>
        <dt className="text-muted">Baujahr</dt>
        <dd className="tabular m-0">{sicht.expose.baujahr}</dd>
      </dl>
      {bausteine.length === 0 ? (
        <p className="m-0 text-muted">Das Exposé nennt keine weiteren Eigenschaften.</p>
      ) : (
        <ul className="m-0 list-none space-y-3 p-0">
          {bausteine.map((b) => (
            <li key={b}>
              <q lang="de" className="italic">
                {exposeSatz(b, exposeVariante(seed, sicht.id, b))}
              </q>
              {hilfestufe === 1 ? (
                <span className="mt-1 block border-l-3 border-l-border-control pl-3 text-sm text-muted">
                  {exposeErklaerung(b)}
                </span>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
