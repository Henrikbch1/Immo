import { type AngebotSicht, angebotSichten, type Hilfestufe, type Spielstand } from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { useMemo } from 'react';
import { Streifen, type StreifenPunkt } from '../../komponenten/diagramme/Streifen.tsx';
import { textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { type MarktZeile, zeileAus } from '../markt/ansicht.ts';
import { deutung, euroGanz, inserateAnsicht } from '../markt/plattformen.ts';
import { type Vergleich, vergleiche } from '../markt/vergleichspreis.ts';
import { mitIds } from '../vergleich/suche.ts';
import { Mietvergleich } from './Mietvergleich.tsx';

const TH = 'border-b border-border-control py-2 pr-3 text-left align-bottom text-sm font-medium text-muted';
const TD = 'border-b border-border-decor py-2 pr-3 align-top';

/** „12 % unter der Mitte von 17 ähnlich großen Wohnungen in Hannover“, auch für Vorleseprogramme die ganze Aussage. */
export function vergleichSatz(z: MarktZeile, v: Vergleich): string {
  const abstand = Math.abs(v.abstandBp);
  const lage =
    abstand < 100
      ? 'etwa so viel wie die Mitte'
      : `${formatProzentAusBp(abstand, 0)} ${v.abstandBp < 0 ? 'weniger' : 'mehr'} als die Mitte`;
  const was = z.art === 'MFH' ? 'Mehrfamilienhäusern' : 'Wohnungen';
  const wer = v.umfang === 'AEHNLICH' ? `ähnlich großen ${was}` : was;
  return `${euroGanz(z.preisJeM2Cent)} je m², ${lage} von ${v.andere.length} ${wer} in ${z.regionName}.`;
}

function InserateTabelle({ sicht, hilfestufe }: { sicht: AngebotSicht; hilfestufe: Hilfestufe }) {
  const a = inserateAnsicht(sicht);
  const neu = a.inserate.some((i) => i.hinweise.includes('gelöscht und neu eingestellt'));
  const rat = hilfestufe === 3 ? null : deutung(sicht, neu);
  return (
    <section aria-labelledby="inserate-titel" className="min-w-0">
      <h2 id="inserate-titel" className="mt-0 mb-1 text-xl">
        Inserate und Preis
      </h2>
      <p className="mt-0 mb-3 max-w-prose">{a.satz}</p>
      {a.inserate.length > 0 ? (
        <table className="tabular w-full border-collapse">
          <caption className="sr-only">Wo das Objekt inseriert ist</caption>
          <thead>
            <tr>
              <th scope="col" className={TH}>
                Plattform
              </th>
              <th scope="col" className={TH}>
                Dort seit
              </th>
              <th scope="col" className={`${TH} pr-0 text-right`}>
                Preis dort
              </th>
            </tr>
          </thead>
          <tbody>
            {a.inserate.map((i) => (
              <tr key={i.plattform}>
                <th scope="row" className={`${TD} text-left font-medium`}>
                  {i.name}
                  {i.hinweise.map((h) => (
                    <span key={h} className="block text-sm font-normal text-muted">
                      {h}
                    </span>
                  ))}
                </th>
                <td className={TD}>{i.seit}</td>
                <td className={`${TD} pr-0 text-right`}>{euroGanz(i.preisCent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {a.preise.length > 0 ? (
        <table className="tabular mt-4 w-full border-collapse">
          <caption className="mb-1 text-left font-medium">So hat sich der Preis geändert</caption>
          <thead className="sr-only">
            <tr>
              <th scope="col">Ab</th>
              <th scope="col">Preis</th>
              <th scope="col">Änderung</th>
            </tr>
          </thead>
          <tbody>
            {a.preise.map((p) => (
              <tr key={p.ab}>
                <th scope="row" className={`${TD} text-left font-normal`}>
                  {p.ab}
                </th>
                <td className={`${TD} text-right`}>{euroGanz(p.preisCent)}</td>
                <td className={`${TD} w-24 pr-0 text-right text-muted`}>
                  {p.aenderungBp === null ? 'erster Preis' : formatProzentAusBp(p.aenderungBp, 1)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {a.luecke ? <p className="mt-2 mb-0 text-sm text-muted">{a.luecke}</p> : null}
      {rat ? <p className="mt-3 mb-0 max-w-prose text-muted">{rat}</p> : null}
    </section>
  );
}

const guenstigste = (v: Vergleich): string[] =>
  [...v.andere]
    .sort((a, b) => a.preisJeM2Cent - b.preisJeM2Cent)
    .slice(0, 3)
    .map((x) => x.id);

function Preisvergleich({
  z,
  v,
  hilfestufe,
}: {
  z: MarktZeile;
  v: Vergleich | null;
  hilfestufe: Hilfestufe;
}) {
  const punkt = (x: MarktZeile): StreifenPunkt => ({
    id: x.id,
    wert: x.preisJeM2Cent,
    text: `${x.titel}: ${euroGanz(x.preisJeM2Cent)} je m²`,
  });
  return (
    <section aria-labelledby="vergleich-titel" className="min-w-0 erweitert:col-start-2 erweitert:row-span-2">
      <h2 id="vergleich-titel" className="mt-0 mb-1 text-xl">
        Preis im Vergleich
      </h2>
      {v === null ? (
        <p className="m-0 max-w-prose text-muted">
          In {z.regionName} sind gerade zu wenige {z.art === 'MFH' ? 'Häuser' : 'Wohnungen'} im Angebot, um
          den Preis einzuordnen.
        </p>
      ) : (
        <>
          <p className="mt-0 mb-3 max-w-prose">{vergleichSatz(z, v)}</p>
          <Streifen
            andere={v.andere.map(punkt)}
            eigen={punkt(z)}
            mitte={v.medianJeM2Cent}
            format={euroGanz}
            beschreibung={`Preise je Quadratmeter. ${vergleichSatz(z, v)}`}
          />
          {v.medianRenditeBp !== null && z.bruttorenditeBp > 0 ? (
            <p className="tabular mt-2 mb-0 max-w-prose">
              Bruttorendite {formatProzentAusBp(z.bruttorenditeBp, 1)}, bei den anderen in der Mitte{' '}
              {formatProzentAusBp(v.medianRenditeBp, 1)}.
            </p>
          ) : null}
          {hilfestufe !== 3 ? (
            <p className="mt-3 mb-0 max-w-prose text-muted">
              Der Vergleich kennt nur Preis und Fläche aus den Exposés.{' '}
              {v.abstandBp < 0
                ? 'Ein niedriger Preis kann auch an Zustand, Baujahr, Lage oder einer niedrigen Miete liegen.'
                : 'Ein hoher Preis kann an gutem Zustand, Baujahr, Lage oder einer hohen Miete liegen.'}
            </p>
          ) : null}
          <p className="mt-2 mb-0">
            <Link
              to="/spiel/$spielId/markt/vergleich"
              params={{ spielId: SPIEL_ID }}
              search={mitIds([z.id, ...guenstigste(v)]) as never}
              className={`${textLink} inline-flex min-h-11 items-center`}
            >
              Neben die drei günstigsten legen
            </Link>
          </p>
          <details className="mt-1">
            <summary className="min-h-11 cursor-pointer py-2 font-medium">
              Alle {v.andere.length + 1} Angebote als Tabelle
            </summary>
            <table className="tabular w-full border-collapse text-sm">
              <caption className="sr-only">Angebote im Vergleich, günstigste zuerst</caption>
              <thead>
                <tr>
                  <th scope="col" className={TH}>
                    Angebot
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Preis je m²
                  </th>
                  <th scope="col" className={`${TH} text-right`}>
                    Miete je m²
                  </th>
                  <th scope="col" className={`${TH} pr-0 text-right`}>
                    Rendite
                  </th>
                </tr>
              </thead>
              <tbody>
                {[z, ...v.andere]
                  .sort((a, b) => a.preisJeM2Cent - b.preisJeM2Cent)
                  .map((x) => (
                    <tr key={x.id} className={x.id === z.id ? 'font-semibold' : ''}>
                      <th scope="row" className={`${TD} text-left ${x.id === z.id ? '' : 'font-normal'}`}>
                        {x.id === z.id ? 'Dieses Angebot' : x.titel}
                      </th>
                      <td className={`${TD} text-right`}>{euroGanz(x.preisJeM2Cent)}</td>
                      <td className={`${TD} text-right`}>
                        {x.mieteJeM2Cent > 0 ? formatEuro(x.mieteJeM2Cent) : 'offen'}
                      </td>
                      <td className={`${TD} pr-0 text-right`}>
                        {x.bruttorenditeBp > 0 ? formatProzentAusBp(x.bruttorenditeBp, 1) : 'offen'}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </section>
  );
}

/** Was der Markt über das Angebot sagt (ZP): wo und wie lange es inseriert ist und was ähnliche kosten. */
export function MarktEinordnung({
  stand,
  sicht,
  hilfestufe,
}: {
  stand: Spielstand;
  sicht: AngebotSicht;
  hilfestufe: Hilfestufe;
}) {
  const daten = useMemo(() => {
    const region = weltDerApp().regionen.find((r) => r.id === sicht.regionId);
    if (!region) return null;
    const z = zeileAus(sicht, region);
    return {
      z,
      v: vergleiche(
        z,
        angebotSichten(stand, region.id).map((a) => zeileAus(a, region)),
      ),
    };
  }, [stand, sicht]);
  if (!daten) return null;
  return (
    <div className="mb-8 grid grid-cols-1 gap-x-10 gap-y-8 erweitert:grid-cols-2 erweitert:grid-rows-[auto_1fr]">
      <InserateTabelle sicht={sicht} hilfestufe={hilfestufe} />
      <Preisvergleich z={daten.z} v={daten.v} hilfestufe={hilfestufe} />
      <Mietvergleich
        stand={stand}
        sicht={sicht}
        z={daten.z}
        andere={daten.v?.andere ?? []}
        hilfestufe={hilfestufe}
      />
    </div>
  );
}
