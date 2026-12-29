import { DESTATIS_VERMERK } from '@immo/geo';
import { formatZahl } from '@immo/ui';
import { useEffect, useMemo, useState } from 'react';
import { BkgVermerk } from '../../komponenten/BkgVermerk.tsx';
import {
  KARTEN_FUELLUNG,
  type KartenFuellung,
  type KreisDarstellung,
  KreisKarte,
} from '../../komponenten/KreisKarte.tsx';
import { ladeRegionen, type RegionenLadeErgebnis } from '../../regionen/lade.ts';
import { nachLaendern } from '../../regionen/laender.ts';
import { type RegionZeile, regionZeilen } from '../marktanalyse/ansicht.ts';
import { landSuche, type MarktZeile } from './ansicht.ts';
import type { RegionOption } from './Filter.tsx';
import { KARTEN_WERTE, type KartenWert, kartenZelle, legende } from './karte.ts';

export interface KartenRegion extends RegionOption {
  /** ARS des Kreises (5 Stellen). */
  kreis: string;
}

const FUELLUNG: Record<1 | 2 | 3 | 4 | 5, KartenFuellung> = { 1: 'd1', 2: 'd2', 3: 'd3', 4: 'd4', 5: 'd5' };

function Feld({ fuellung }: { fuellung: KartenFuellung }) {
  return (
    <svg aria-hidden width="20" height="14" viewBox="0 0 20 14" className="shrink-0">
      <rect
        x="0.5"
        y="0.5"
        width="19"
        height="13"
        rx="2"
        className={`${KARTEN_FUELLUNG[fuellung]} stroke-border-control`}
      />
    </svg>
  );
}

/** Zeile der Regionentabelle. `kopf` ist die Summenzeile eines Landes, sie wählt das ganze Land (ZL). */
function TabellenZeile({
  name,
  wert,
  aktiv,
  kopf = false,
  onWaehle,
}: {
  name: string;
  wert: string;
  aktiv: boolean;
  kopf?: boolean;
  onWaehle: () => void;
}) {
  return (
    <tr className={`border-b border-border-decor ${kopf ? 'border-t border-t-border-control' : ''}`}>
      <th scope={kopf ? 'rowgroup' : 'row'} className={`py-1 ${kopf ? 'font-semibold' : 'font-normal'}`}>
        {name}
      </th>
      <td className="tabular py-1 text-right">{wert}</td>
      <td className="py-1 text-right">
        <button
          type="button"
          aria-pressed={aktiv}
          aria-label={`${kopf ? `Ganz ${name}` : name} wählen`}
          onClick={onWaehle}
          className="min-h-11 rounded-bedien px-3 text-primary underline hover:no-underline"
        >
          {aktiv ? 'gewählt' : 'wählen'}
        </button>
      </td>
    </tr>
  );
}

/**
 * Kreis-Karte des Marktes (S-11, K-13): Kreise mit Referenzregion nach Zahl der Angebote, Preis oder Rendite in fünf Klassen,
 * Klick wählt die Region. Daneben Legende, Quelle und die Regionen als Tabelle (der Tastaturweg zur Region).
 */
export default function MarktKarte({
  regionen,
  markt,
  ausgewaehlt,
  onWaehle,
  stand,
}: {
  regionen: readonly KartenRegion[];
  /** Alle Angebote, Grundlage für Preis und Rendite je Region. */
  markt: readonly MarktZeile[];
  ausgewaehlt: string | undefined;
  onWaehle: (regionId: string | undefined) => void;
  /** Spielmonat in Worten, für die Stand-Angabe. */
  stand: string;
}) {
  const [geo, setGeo] = useState<RegionenLadeErgebnis | 'laedt'>('laedt');
  useEffect(() => {
    let aktiv = true;
    ladeRegionen(import.meta.env.BASE_URL).then((e) => {
      if (aktiv) setGeo(e);
    });
    return () => {
      aktiv = false;
    };
  }, []);

  const [art, setArt] = useState<KartenWert>('anzahl');
  const thema = KARTEN_WERTE.find((w) => w.id === art) as (typeof KARTEN_WERTE)[number];
  const zeilen = useMemo(
    () => new Map(regionZeilen(regionen, markt).map((z) => [z.id, z])),
    [regionen, markt],
  );
  const maximum = useMemo(() => regionen.reduce((m, r) => Math.max(m, r.anzahl), 0), [regionen]);
  const jeKreis = useMemo(() => {
    const m = new Map<string, KartenRegion[]>();
    for (const r of regionen) m.set(r.kreis, [...(m.get(r.kreis) ?? []), r]);
    return m;
  }, [regionen]);

  const darstellung = useMemo(() => {
    return (ars: string): KreisDarstellung => {
      const rs = jeKreis.get(ars);
      if (!rs) return { fuellung: 'offen', text: 'nicht im Spiel' };
      const zellen = rs.map((r) => ({
        name: r.name,
        z: kartenZelle(art, zeilen.get(r.id) as RegionZeile, maximum),
      }));
      const klasse = zellen.find((x) => x.z.klasse > 0)?.z.klasse ?? 0;
      return {
        fuellung: klasse === 0 ? 'keine' : FUELLUNG[klasse],
        text: zellen.map((x) => `${x.name}: ${x.z.lang}`).join(', '),
      };
    };
  }, [jeKreis, maximum, art, zeilen]);

  const waehleKreis = (ars: string) => {
    const erste = jeKreis.get(ars)?.[0];
    if (erste) onWaehle(erste.id === ausgewaehlt ? undefined : erste.id);
  };
  const gruppen = useMemo(() => nachLaendern(regionen), [regionen]);
  const auswahlKreis = regionen.find((r) => r.id === ausgewaehlt)?.kreis;

  return (
    <div>
      <fieldset className="m-0 mb-1 flex flex-wrap gap-x-3 border-0 p-0">
        <legend className="float-left mr-3 flex min-h-11 items-center p-0 text-sm font-medium">
          Farbe zeigt
        </legend>
        {KARTEN_WERTE.map((w) => (
          <label key={w.id} className="flex min-h-11 items-center gap-2">
            <input
              type="radio"
              name="kartenwert"
              className="size-5 accent-primary"
              checked={art === w.id}
              onChange={() => setArt(w.id)}
            />
            {w.name}
          </label>
        ))}
      </fieldset>
      {geo === 'laedt' ? <p role="status">Karte wird geladen.</p> : null}
      {geo !== 'laedt' && geo.art !== 'ok' ? (
        <p className="m-0 rounded-blatt border border-dashed border-border-control p-3 text-muted">
          Die Karte steht gerade nicht zur Verfügung. Wähle die Region in der Tabelle darunter.
        </p>
      ) : null}
      {geo !== 'laedt' && geo.art === 'ok' ? (
        <KreisKarte
          kreise={geo.daten.kreise}
          laender={geo.daten.laender}
          darstellung={darstellung}
          ausgewaehlt={auswahlKreis}
          onWaehle={waehleKreis}
          musterId="markt-schraffur"
          beschreibung={`Karte der Kreise in Deutschland. Kreise mit Angeboten im Spiel sind in fünf Klassen eingefärbt: ${thema.legende}. Die Regionen stehen auch als Tabelle unter der Karte.`}
        />
      ) : null}

      <div className="mt-3">
        <p className="mt-0 mb-1 text-sm font-medium">{thema.legende}</p>
        <ul className="m-0 grid list-none grid-cols-1 gap-1 p-0 text-sm mittel:grid-cols-2">
          {legende(art, maximum).map((l) => (
            <li key={l.klasse} className="flex items-center gap-2">
              <Feld fuellung={FUELLUNG[l.klasse]} />
              {l.text}
            </li>
          ))}
          <li className="flex items-center gap-2">
            <Feld fuellung="keine" />
            {art === 'anzahl' ? 'gerade kein Angebot' : 'zu wenige Angebote'}
          </li>
          <li className="flex items-center gap-2">
            <Feld fuellung="offen" />
            nicht im Spiel
          </li>
        </ul>
        <p className="mt-2 mb-0 text-sm text-muted">
          {art === 'anzahl'
            ? `Zählung der aktiven Angebote in deinem Spiel, Stand ${stand}. Die Zahlen sind exakt, nicht geschätzt.`
            : `Mitte der Angebote in deinem Spiel, Stand ${stand}: Die Hälfte liegt darunter, die Hälfte darüber. Grundlage sind die Exposés.`}
        </p>
      </div>

      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-2 font-medium">Regionen als Tabelle</summary>
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Regionen: {thema.legende}</caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-1 font-medium">
                Region
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                {thema.spalte}
              </th>
              <th scope="col" className="py-1">
                <span className="sr-only">Auswahl</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <TabellenZeile
              name="Ganz Deutschland"
              wert={art === 'anzahl' ? formatZahl(regionen.reduce((s, r) => s + r.anzahl, 0)) : ''}
              aktiv={ausgewaehlt === undefined}
              onWaehle={() => onWaehle(undefined)}
            />
          </tbody>
          {gruppen.map((g) => {
            const land = landSuche(g.land);
            return (
              <tbody key={g.land}>
                <TabellenZeile
                  kopf
                  name={g.name}
                  wert={art === 'anzahl' ? formatZahl(g.regionen.reduce((s, r) => s + r.anzahl, 0)) : ''}
                  aktiv={land === ausgewaehlt}
                  onWaehle={() => onWaehle(land === ausgewaehlt ? undefined : land)}
                />
                {g.regionen.map((r) => (
                  <TabellenZeile
                    key={r.id}
                    name={r.name}
                    wert={kartenZelle(art, zeilen.get(r.id) as RegionZeile, maximum).text}
                    aktiv={r.id === ausgewaehlt}
                    onWaehle={() => onWaehle(r.id === ausgewaehlt ? undefined : r.id)}
                  />
                ))}
              </tbody>
            );
          })}
        </table>
      </details>

      <div className="mt-3 rounded-blatt border border-border-decor bg-surface p-3 text-sm">
        <p className="mt-0 mb-1 font-semibold">Quelle der Karte</p>
        <BkgVermerk />
        <p className="mt-1 mb-0">{DESTATIS_VERMERK}</p>
      </div>
    </div>
  );
}
