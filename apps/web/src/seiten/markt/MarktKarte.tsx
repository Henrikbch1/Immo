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
import { anzahlKlasse, klassenSpanne, landSuche } from './ansicht.ts';
import type { RegionOption } from './Filter.tsx';

export interface KartenRegion extends RegionOption {
  /** ARS des Kreises (5 Stellen). */
  kreis: string;
}

const KLASSEN = [1, 2, 3, 4, 5] as const;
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
  anzahl,
  aktiv,
  kopf = false,
  onWaehle,
}: {
  name: string;
  anzahl: number;
  aktiv: boolean;
  kopf?: boolean;
  onWaehle: () => void;
}) {
  return (
    <tr className={`border-b border-border-decor ${kopf ? 'border-t border-t-border-control' : ''}`}>
      <th scope={kopf ? 'rowgroup' : 'row'} className={`py-1 ${kopf ? 'font-semibold' : 'font-normal'}`}>
        {name}
      </th>
      <td className="tabular py-1 text-right">{formatZahl(anzahl)}</td>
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
 * Kreis-Karte des Marktes (S-11, K-13): Kreise mit Referenzregion nach Anzahl aktiver Angebote in fünf Klassen,
 * Klick wählt die Region. Daneben Legende, Quelle und die Regionen als Tabelle (der Tastaturweg zur Region).
 */
export default function MarktKarte({
  regionen,
  ausgewaehlt,
  onWaehle,
  stand,
}: {
  regionen: readonly KartenRegion[];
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

  const maximum = useMemo(() => regionen.reduce((m, r) => Math.max(m, r.anzahl), 0), [regionen]);
  const jeKreis = useMemo(() => {
    const m = new Map<string, KartenRegion[]>();
    for (const r of regionen) m.set(r.kreis, [...(m.get(r.kreis) ?? []), r]);
    return m;
  }, [regionen]);

  const darstellung = useMemo(() => {
    return (ars: string): KreisDarstellung => {
      const rs = jeKreis.get(ars);
      if (!rs) return { fuellung: 'offen', text: 'Keine Referenzregion' };
      const summe = rs.reduce((s, r) => s + r.anzahl, 0);
      const klasse = anzahlKlasse(summe, maximum);
      return {
        fuellung: klasse === 0 ? 'keine' : FUELLUNG[klasse],
        text: `${rs.map((r) => r.name).join(', ')}: ${summe === 1 ? '1 Angebot' : `${summe} Angebote`}`,
      };
    };
  }, [jeKreis, maximum]);

  const waehleKreis = (ars: string) => {
    const erste = jeKreis.get(ars)?.[0];
    if (erste) onWaehle(erste.id === ausgewaehlt ? undefined : erste.id);
  };
  const gruppen = useMemo(() => nachLaendern(regionen), [regionen]);
  const auswahlKreis = regionen.find((r) => r.id === ausgewaehlt)?.kreis;

  return (
    <div>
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
          beschreibung="Karte der Kreise in Deutschland. Kreise mit Referenzregion sind nach der Zahl aktiver Angebote in fünf Klassen eingefärbt. Die Regionen stehen auch als Tabelle unter der Karte."
        />
      ) : null}

      <div className="mt-3">
        <p className="mt-0 mb-1 text-sm font-medium">Aktive Angebote je Region</p>
        <ul className="m-0 grid list-none grid-cols-1 gap-1 p-0 text-sm mittel:grid-cols-2">
          {maximum > 0
            ? KLASSEN.map((k) => {
                const [von, bis] = klassenSpanne(k, maximum);
                if (von === 0) return null;
                return (
                  <li key={k} className="flex items-center gap-2">
                    <Feld fuellung={FUELLUNG[k]} />
                    {von === bis ? `${von}` : `${von} bis ${bis}`}
                  </li>
                );
              })
            : null}
          <li className="flex items-center gap-2">
            <Feld fuellung="keine" />
            Referenzregion ohne Angebot
          </li>
          <li className="flex items-center gap-2">
            <Feld fuellung="offen" />
            keine Referenzregion
          </li>
        </ul>
        <p className="mt-2 mb-0 text-sm text-muted">
          Zählung der aktiven Angebote in deinem Spiel, Stand {stand}. Die Zahlen sind exakt, nicht geschätzt.
        </p>
      </div>

      <details className="mt-3">
        <summary className="min-h-11 cursor-pointer py-2 font-medium">Regionen als Tabelle</summary>
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Referenzregionen mit der Zahl aktiver Angebote</caption>
          <thead>
            <tr className="border-b border-border-decor text-sm text-muted">
              <th scope="col" className="py-1 font-medium">
                Region
              </th>
              <th scope="col" className="py-1 text-right font-medium">
                Angebote
              </th>
              <th scope="col" className="py-1">
                <span className="sr-only">Auswahl</span>
              </th>
            </tr>
          </thead>
          <tbody>
            <TabellenZeile
              name="Ganz Deutschland"
              anzahl={regionen.reduce((s, r) => s + r.anzahl, 0)}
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
                  anzahl={g.regionen.reduce((s, r) => s + r.anzahl, 0)}
                  aktiv={land === ausgewaehlt}
                  onWaehle={() => onWaehle(land === ausgewaehlt ? undefined : land)}
                />
                {g.regionen.map((r) => (
                  <TabellenZeile
                    key={r.id}
                    name={r.name}
                    anzahl={r.anzahl}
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
