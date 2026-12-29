import type { GebieteIndex, GebietsEbene } from '@immo/geo';
import { formatEuro, formatZahl } from '@immo/ui';
import { useVirtualizer } from '@tanstack/react-virtual';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useDeferredValue, useEffect, useId, useMemo, useRef, useState } from 'react';
import { formatFlaecheQkm } from '../regionen/dichte.ts';
import {
  EBENE_TEXT,
  filtereZeilen,
  type GebietZeile,
  naechsteSortierung,
  type Sortierung,
  type SortSchluessel,
  sortiereZeilen,
} from '../regionen/tabelle.ts';

const ZEILENHOEHE = 48;
const SPALTEN =
  'grid grid-cols-[minmax(10.5rem,2.2fr)_7rem_6.5rem_7rem_7rem_6.5rem_7.5rem] items-center gap-x-3 px-3';

const EBENEN: readonly { wert: GebietsEbene | 'alle'; text: string }[] = [
  { wert: 'alle', text: 'Alle' },
  { wert: 'land', text: 'Länder' },
  { wert: 'kreis', text: 'Kreise' },
  { wert: 'gemeindeverband', text: 'Gemeindeverbände' },
  { wert: 'gemeinde', text: 'Gemeinden' },
];

/** Entprellter Wert für die Live-Region (Trefferzahl). */
function useEntprellt<T>(wert: T, ms: number): T {
  const [w, setW] = useState(wert);
  useEffect(() => {
    const t = setTimeout(() => setW(wert), ms);
    return () => clearTimeout(t);
  }, [wert, ms]);
  return w;
}

/**
 * Gebietstabelle (Z4): Suche, Ebenenfilter, Referenzregionen, Sortierung, virtualisiert.
 * Tabellensemantik mit aria-rowcount/aria-rowindex; jede Zeile hat einen Auswahlknopf (Klick und Enter).
 */
export function GebieteTabelle({
  index,
  zeilen,
  ausgewaehlt,
  onWaehle,
}: {
  index: GebieteIndex;
  zeilen: readonly GebietZeile[];
  ausgewaehlt?: string | undefined;
  onWaehle: (ars: string) => void;
}) {
  const id = useId();
  const [suche, setSuche] = useState('');
  const [ebene, setEbene] = useState<GebietsEbene | 'alle'>('alle');
  const [nurReferenz, setNurReferenz] = useState(false);
  const [sortierung, setSortierung] = useState<Sortierung | undefined>(undefined);
  const scrollRef = useRef<HTMLDivElement>(null);

  const nachArs = useMemo(() => new Map(zeilen.map((z) => [z.gebiet.ars, z])), [zeilen]);
  const sucheVerzoegert = useDeferredValue(suche);
  const sichtbar = useMemo(() => {
    const gefiltert = filtereZeilen(zeilen, nachArs, index.suche, {
      suche: sucheVerzoegert,
      ebene,
      nurReferenz,
    });
    return sortierung ? sortiereZeilen(gefiltert, sortierung) : gefiltert;
  }, [zeilen, nachArs, index, sucheVerzoegert, ebene, nurReferenz, sortierung]);

  const anzahlText = useEntprellt(
    sichtbar.length === 1 ? '1 Gebiet gefunden' : `${formatZahl(sichtbar.length)} Gebiete gefunden`,
    300,
  );

  const virt = useVirtualizer({
    count: sichtbar.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => ZEILENHOEHE,
    overscan: 8,
  });

  // Nach Filterwechsel oben beginnen.
  useEffect(() => {
    virt.scrollToOffset(0);
  }, [sucheVerzoegert, ebene, nurReferenz, sortierung]);

  const sortKnopf = (schluessel: SortSchluessel, text: string, rechts = false) => {
    const aktiv = sortierung?.schluessel === schluessel ? sortierung.richtung : undefined;
    const Icon = aktiv === 'auf' ? ArrowUp : aktiv === 'ab' ? ArrowDown : ArrowUpDown;
    return (
      <th
        scope="col"
        aria-sort={aktiv === 'auf' ? 'ascending' : aktiv === 'ab' ? 'descending' : 'none'}
        className={rechts ? 'text-right' : 'text-left'}
      >
        <button
          type="button"
          onClick={() => setSortierung((s) => naechsteSortierung(s, schluessel))}
          className={`inline-flex min-h-11 items-center gap-1 font-semibold ${rechts ? 'flex-row-reverse' : ''}`}
        >
          {text}
          <Icon aria-hidden size={14} className={aktiv ? 'text-fg' : 'text-muted'} />
        </button>
      </th>
    );
  };

  return (
    <section aria-labelledby={`${id}-titel`} className="min-w-0">
      <h2 id={`${id}-titel`} className="mt-0 text-xl font-semibold">
        Alle Gebiete als Tabelle
      </h2>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <label className="flex min-w-0 flex-1 basis-60 flex-col gap-1 text-sm font-medium">
          Gebiet suchen
          <input
            type="search"
            value={suche}
            onChange={(e) => setSuche(e.target.value)}
            placeholder="Name, zum Beispiel Bremen"
            className="min-h-11 rounded-bedien border border-border-control bg-raised px-3 text-base font-normal"
          />
        </label>
        <label className="flex flex-col gap-1 text-sm font-medium">
          Ebene
          <select
            value={ebene}
            onChange={(e) => setEbene(e.target.value as GebietsEbene | 'alle')}
            className="min-h-11 rounded-bedien border border-border-control bg-raised px-3 text-base font-normal"
          >
            {EBENEN.map((e) => (
              <option key={e.wert} value={e.wert}>
                {e.text}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-h-11 items-center gap-2 text-sm font-medium">
          <input
            type="checkbox"
            checked={nurReferenz}
            onChange={(e) => setNurReferenz(e.target.checked)}
            className="size-5"
          />
          nur Referenzregionen
        </label>
      </div>
      <p aria-live="polite" className="mt-2 mb-0 text-sm text-muted">
        {anzahlText}
      </p>
      <p className="mt-0 mb-2 text-sm text-muted">
        Die Miete ist der Durchschnitt laufender Verträge im Zensus 2022, bei Gemeinden der ihres Kreises.
      </p>

      <div
        ref={scrollRef}
        className="relative h-[28rem] max-h-[70vh] overflow-auto rounded-blatt border border-border-decor"
      >
        <table
          aria-label="Gebiete"
          aria-rowcount={sichtbar.length + 1}
          className="grid min-w-[57rem] border-collapse"
        >
          <thead className="sticky top-0 z-10 grid border-b border-border-decor bg-surface text-sm">
            <tr aria-rowindex={1} className={SPALTEN} style={{ height: ZEILENHOEHE }}>
              {sortKnopf('name', 'Name')}
              <th scope="col" className="text-left font-semibold">
                Ebene
              </th>
              {sortKnopf('einwohner', 'Einwohner', true)}
              {sortKnopf('flaeche', 'Fläche', true)}
              {sortKnopf('dichte', 'Dichte je km²', true)}
              {sortKnopf('miete', 'Miete je m²', true)}
              <th scope="col" className="text-left font-semibold">
                Mietpreisbremse
              </th>
            </tr>
          </thead>
          <tbody className="relative grid" style={{ height: virt.getTotalSize() }}>
            {virt.getVirtualItems().map((v) => {
              const z = sichtbar[v.index];
              if (!z) return null;
              const g = z.gebiet;
              const aktiv = g.ars === ausgewaehlt;
              return (
                <tr
                  key={g.ars}
                  aria-rowindex={v.index + 2}
                  className={`${SPALTEN} absolute inset-x-0 top-0 border-b border-border-decor text-sm ${
                    aktiv
                      ? 'bg-primary-tint font-semibold shadow-[inset_3px_0_0_var(--action-primary)]'
                      : 'hover:bg-surface'
                  }`}
                  style={{ height: ZEILENHOEHE, transform: `translateY(${v.start}px)` }}
                >
                  <td className="min-w-0">
                    <button
                      type="button"
                      onClick={() => onWaehle(g.ars)}
                      aria-current={aktiv ? 'true' : undefined}
                      className="block w-full truncate text-left after:absolute after:inset-0 after:content-['']"
                    >
                      {g.name}
                      <span className="font-normal text-muted">, {g.bez}</span>
                      {z.referenz ? <span className="font-normal text-muted">, Referenzregion</span> : null}
                      {aktiv ? <span className="sr-only"> (ausgewählt)</span> : null}
                    </button>
                  </td>
                  <td className="truncate">{EBENE_TEXT[g.ebene]}</td>
                  <td className="tabular text-right">{formatZahl(g.einwohner)}</td>
                  <td className="tabular text-right">{formatFlaecheQkm(g.flaecheHa)}</td>
                  <td className="tabular text-right">{formatZahl(z.dichte)}</td>
                  <td className="tabular text-right">{z.mieteCent > 0 ? formatEuro(z.mieteCent) : ''}</td>
                  <td className="truncate">{z.mpb}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {sichtbar.length === 0 ? (
        <p className="mt-2 text-muted">
          Kein Gebiet passt zu Suche und Filter. Ändere den Suchtext oder die Ebene.
        </p>
      ) : null}
    </section>
  );
}
