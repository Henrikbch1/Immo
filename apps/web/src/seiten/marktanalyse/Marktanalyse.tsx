import type { Spielstand, WeltLand } from '@immo/sim-core';
import { formatProzentAusBp, formatZahl } from '@immo/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useMemo } from 'react';
import { Punktwolke } from '../../komponenten/diagramme/Punktwolke.tsx';
import { textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { PortionsEnde, usePortion } from '../../komponenten/Portion.tsx';
import { Scrollbereich } from '../../komponenten/Scrollbereich.tsx';
import { landName, nachLaendern } from '../../regionen/laender.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { PLATTFORM_ART, PLATTFORM_NAME } from '../markt/plattformen.ts';
import { alleZeilen } from '../markt/zeilen.ts';
import { plattformZeilen, type RegionZeile, regionZeilen, richtung, sortiereRegionen } from './ansicht.ts';
import { EntwicklungBereich } from './EntwicklungBereich.tsx';
import type { AnalyseSpalte, AnalyseSuche } from './suche.ts';
import { trendBp, trendText } from './verlauf.ts';

const SPALTEN: readonly { id: AnalyseSpalte; titel: string; zelle: (z: RegionZeile) => string }[] = [
  { id: 'rendite', titel: 'Rendite', zelle: (z) => wert(z.renditeBp, (n) => formatProzentAusBp(n, 1)) },
  { id: 'preis', titel: 'Preis je m²', zelle: (z) => wert(z.preisJeM2Cent, (n) => euro(n, true)) },
  { id: 'miete', titel: 'Miete je m²', zelle: (z) => wert(z.mieteJeM2Cent, (n) => euro(n)) },
  { id: 'dauer', titel: 'Am Markt', zelle: (z) => wert(z.dauer, monate) },
  { id: 'gesenkt', titel: 'Preis gesenkt', zelle: (z) => wert(z.gesenktBp, (n) => formatProzentAusBp(n, 0)) },
  { id: 'anzahl', titel: 'Angebote', zelle: (z) => formatZahl(z.anzahl) },
];
/** Erst, wenn ein Jahr aufgezeichnet ist. */
const TREND: (typeof SPALTEN)[number] = {
  id: 'trend',
  titel: 'Preistrend',
  zelle: (z) => (z.trendBp === null ? 'noch offen' : trendText(z.trendBp)),
};
const wert = (w: number | null, f: (w: number) => string) => (w === null ? 'zu wenige' : f(w));
const monate = (n: number) => (n === 1 ? '1 Monat' : `${formatZahl(n, Number.isInteger(n) ? 0 : 1)} Monate`);

const TH = 'border-b border-border-control px-2 text-sm font-medium';
const TD = 'border-b border-border-decor px-2 py-2.5';
const TD_LINK = 'border-b border-border-decor px-2';
/** Die ganze Zellenhöhe ist Ziel für den Finger (44 px). */
const ZELLEN_LINK = `${textLink} flex min-h-11 items-center`;

/** Marktanalyse (ZP): alle Regionen und Plattformen im Vergleich, aus den Angaben der Exposés. */
export function Marktanalyse({ suche }: { suche: AnalyseSuche }) {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Marktanalyse" laedt={ladezustand === 'laedt'} />;
  return <AnalyseMitSpiel stand={stand} suche={suche} />;
}

function AnalyseMitSpiel({ stand, suche }: { stand: Spielstand; suche: AnalyseSuche }) {
  const navigate = useNavigate();
  const welt = weltDerApp();
  const markt = useMemo(() => alleZeilen(stand, welt), [stand, welt]);
  const alle = useMemo(
    () => regionZeilen(welt.regionen, markt, (id) => trendBp(stand, welt, id)),
    [stand, welt, markt],
  );
  const spalten = alle.some((z) => z.trendBp !== null) ? [...SPALTEN, TREND] : SPALTEN;
  const zeilen = sortiereRegionen(alle, suche);
  const { sichtbar, mehr } = usePortion(zeilen.length);
  const imLand = useMemo(
    () => (suche.land ? markt.filter((z) => z.land === suche.land) : markt),
    [markt, suche.land],
  );
  const setze = (neu: AnalyseSuche) =>
    void navigate({ to: '.', search: neu as never, replace: true, resetScroll: false });
  const zurRegion = (id: string) =>
    void navigate({
      to: '/spiel/$spielId/markt',
      params: { spielId: SPIEL_ID },
      search: { region: id } as never,
    });
  const eigene = stand.spieler.regionId;
  const eigeneName = welt.regionen.find((r) => r.id === eigene)?.name;
  const gezeigt = welt.regionen.find((r) => r.id === suche.region)?.id ?? eigene;
  const wo = suche.land ? landName(suche.land as WeltLand) : 'Deutschland';
  const mitWerten = alle.filter((z) => z.preisJeM2Cent !== null && z.renditeBp !== null);

  return (
    <div className="max-w-5xl">
      <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
        Zurück zum Markt
      </Link>
      <h1 className="mt-0 mb-1 text-3xl">Marktanalyse</h1>
      <p className="mt-0 mb-4 max-w-prose text-muted">
        Was {formatZahl(markt.length)} Angebote im {monatLang(stand.uhr.monat)} verlangen. Gezeigt ist jeweils
        die Mitte: Die Hälfte der Angebote liegt darunter, die Hälfte darüber. Preise, Mieten und
        Bruttorenditen gelten für Wohnungen und stammen aus den Exposés.
      </p>
      <label className="mb-6 block w-full max-w-72 text-sm font-medium">
        Bundesland
        <select
          className="mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-3 text-base font-normal text-fg fokus-am-rahmen"
          value={suche.land ?? ''}
          onChange={(e) => setze({ ...suche, land: e.target.value || undefined })}
        >
          <option value="">Ganz Deutschland</option>
          {nachLaendern(welt.regionen).map((g) => (
            <option key={g.land} value={g.land}>
              {landName(g.land)}
            </option>
          ))}
        </select>
      </label>

      <section aria-labelledby="wolke-titel" className="mb-8">
        <h2 id="wolke-titel" className="mt-0 mb-1 text-xl">
          Teuer oder rentabel
        </h2>
        <p className="mt-0 mb-3 max-w-prose">
          Jeder Punkt ist eine Region. Wo Wohnungen viel kosten, ist die Rendite meist niedrig. Farbig{' '}
          {suche.land ? `sind die Regionen in ${wo}` : `ist deine Region, ${eigeneName}`}.
        </p>
        <Punktwolke
          punkte={mitWerten.map((z) => ({
            id: z.id,
            name: z.name,
            x: z.preisJeM2Cent as number,
            y: z.renditeBp as number,
            betont: suche.land ? z.land === suche.land : z.id === eigene,
            text: `${euro(z.preisJeM2Cent as number, true)} je m², ${formatProzentAusBp(z.renditeBp as number, 1)} Rendite`,
          }))}
          xName="Preis je m²"
          yName="Bruttorendite"
          xFormat={(w) => euro(w, true)}
          yFormat={(w) => formatProzentAusBp(w, 1)}
          beschreibung={`Preis je Quadratmeter und Bruttorendite von ${mitWerten.length} Regionen. Alle Werte stehen in der Tabelle darunter.`}
          onWaehle={zurRegion}
        />
      </section>

      <EntwicklungBereich
        stand={stand}
        welt={welt}
        regionId={gezeigt}
        onRegion={(id) => setze({ ...suche, region: id === eigene ? undefined : id })}
      />

      <section aria-labelledby="regionen-titel" className="mb-8">
        <h2 id="regionen-titel" className="mt-0 mb-2 text-xl">
          Regionen in {wo}
        </h2>
        <Scrollbereich name="Regionen im Vergleich">
          <table className="tabular w-full border-collapse">
            <caption className="sr-only">Regionen im Vergleich, sortierbar</caption>
            <thead>
              <tr>
                <SortKopf id="name" titel="Region" suche={suche} setze={setze} />
                {spalten.map((s) => (
                  <SortKopf key={s.id} id={s.id} titel={s.titel} suche={suche} setze={setze} rechts />
                ))}
              </tr>
            </thead>
            <tbody>
              {zeilen.slice(0, sichtbar).map((z) => (
                <tr key={z.id} className={z.id === eigene ? 'bg-primary-tint' : ''}>
                  <th scope="row" className={`${TD_LINK} text-left font-normal`}>
                    <Link
                      to="/spiel/$spielId/markt"
                      params={{ spielId: SPIEL_ID }}
                      search={{ region: z.id } as never}
                      className={ZELLEN_LINK}
                    >
                      {z.name}
                    </Link>
                    {z.id === eigene ? (
                      <span className="-mt-2 block pb-2 text-sm text-muted">deine Region</span>
                    ) : null}
                  </th>
                  {spalten.map((s) => (
                    <td key={s.id} className={`${TD} text-right whitespace-nowrap`}>
                      {s.zelle(z)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Scrollbereich>
        <PortionsEnde sichtbar={sichtbar} gesamt={zeilen.length} was="Regionen" onMehr={mehr} />
        {spalten.includes(TREND) ? (
          <p className="mt-3 mb-0 max-w-prose text-sm text-muted">
            Der Preistrend ist die Veränderung des Preisniveaus in den letzten 12{'\u00a0'}Monaten.
          </p>
        ) : null}
      </section>

      <section aria-labelledby="plattformen-titel">
        <h2 id="plattformen-titel" className="mt-0 mb-1 text-xl">
          Wo in {wo} inseriert wird
        </h2>
        <p className="mt-0 mb-3 max-w-prose">
          Wer nur auf einer Plattform sucht, verpasst Angebote. Manche Verkäufer löschen ein Inserat und
          stellen es neu ein, dann sieht es neuer aus. Und nach einer Preissenkung zeigt eine zweite Plattform
          oft noch den alten Preis.
        </p>
        <Scrollbereich name="Plattformen im Vergleich">
          <table className="tabular w-full min-w-[34rem] border-collapse">
            <caption className="sr-only">Plattformen im Vergleich</caption>
            <thead>
              <tr>
                {['Plattform', 'Inserate', 'nur hier zu finden', 'sieht neuer aus', 'zeigt alten Preis'].map(
                  (t, i) => (
                    <th
                      key={t}
                      scope="col"
                      className={`${TH} py-2 text-muted ${i === 0 ? 'text-left' : 'text-right'}`}
                    >
                      {t}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {plattformZeilen(imLand).map((p) => (
                <tr key={p.plattform}>
                  <th scope="row" className={`${TD} text-left font-normal`}>
                    <Link
                      to="/spiel/$spielId/markt"
                      params={{ spielId: SPIEL_ID }}
                      search={
                        {
                          region: suche.land ? `land-${suche.land}` : 'alle',
                          plattform: p.plattform,
                        } as never
                      }
                      className={textLink}
                    >
                      {PLATTFORM_NAME[p.plattform]}
                    </Link>
                    <span className="block text-sm text-muted">{PLATTFORM_ART[p.plattform]}</span>
                  </th>
                  {[p.inserate, p.nurHier, p.neuEingestellt, p.alterPreis].map((n, i) => (
                    <td key={`${p.plattform}-${i}`} className={`${TD} text-right`}>
                      {formatZahl(n)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </Scrollbereich>
      </section>
    </div>
  );
}

function SortKopf({
  id,
  titel,
  suche,
  setze,
  rechts = false,
}: {
  id: AnalyseSpalte;
  titel: string;
  suche: AnalyseSuche;
  setze: (s: AnalyseSuche) => void;
  rechts?: boolean;
}) {
  const aktiv = (suche.sort ?? 'rendite') === id;
  const r = richtung(suche);
  const Icon = !aktiv ? ArrowUpDown : r === 'auf' ? ArrowUp : ArrowDown;
  return (
    <th
      scope="col"
      aria-sort={!aktiv ? 'none' : r === 'auf' ? 'ascending' : 'descending'}
      className={`${TH} ${rechts ? 'text-right' : 'text-left'}`}
    >
      <button
        type="button"
        className={`inline-flex min-h-11 items-center gap-1 whitespace-nowrap ${rechts ? 'flex-row-reverse' : ''} ${aktiv ? 'font-semibold' : 'text-muted'}`}
        onClick={() =>
          setze({
            ...suche,
            sort: id === 'rendite' ? undefined : id,
            um: aktiv && suche.um !== true ? true : undefined,
          })
        }
      >
        {titel}
        <Icon aria-hidden size={14} className={aktiv ? '' : 'max-mittel:hidden'} />
      </button>
    </th>
  );
}
