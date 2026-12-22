import type { Linse } from '@immo/sim-core';
import { useVirtualizer } from '@tanstack/react-virtual';
import { useRef } from 'react';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { euro, euroMitVorzeichen } from '../../spiel/texte.ts';
import { useNamen } from '../../spiel/useNamen.ts';
import { type Eintrag, SPALTEN, vermietetText } from './ansicht.ts';
import { BewertungsZelle } from './BewertungsZelle.tsx';
import { LINSE_TITEL } from './texte.ts';

const ZEILE = 80;
const GRUPPE = 52;

/**
 * Register der Objekte (S-20) als Grid: nur die sichtbaren Zeilen sind im DOM (AK-S20-1, 200 Objekte). Je Zeile ein
 * Kontrollkästchen (Leertaste wählt), der Objektname als Link, die Werte der Linse und die Bewertung mit Icon und Text.
 */
export function LinsenTabelle({
  eintraege,
  linse,
  ausgewaehlt,
  onWaehle,
  onAlle,
}: {
  eintraege: readonly Eintrag[];
  linse: Linse;
  ausgewaehlt: ReadonlySet<string>;
  onWaehle: (objektId: string, an: boolean) => void;
  onAlle: (an: boolean) => void;
}) {
  const namen = useNamen();
  const scrollRef = useRef<HTMLDivElement>(null);
  const spalten = SPALTEN[linse];
  const objekte = eintraege.filter((e) => e.art === 'zeile').length;
  const virt = useVirtualizer({
    count: eintraege.length,
    getScrollElement: () => scrollRef.current,
    estimateSize: (i) => (eintraege[i]?.art === 'gruppe' ? GRUPPE : ZEILE),
    overscan: 6,
    initialRect: { width: 1000, height: 640 },
  });
  const items = virt.getVirtualItems();
  const oben = items[0]?.start ?? 0;
  const unten = items.length > 0 ? virt.getTotalSize() - (items.at(-1)?.end ?? 0) : 0;
  const alleAn = objekte > 0 && ausgewaehlt.size >= objekte;
  const spaltenZahl = spalten.length + 3;
  const kopf = 'px-2 py-2 text-left font-medium';

  return (
    <>
      <p className="mt-0 mb-1 text-sm text-muted">
        Die Tabelle scrollt seitwärts und nach unten, wenn der Platz nicht reicht.
      </p>
      <section
        ref={scrollRef}
        // biome-ignore lint/a11y/noNoninteractiveTabindex: Der Bildlauf der Tabelle ist per Tastatur erreichbar.
        tabIndex={0}
        aria-label={`Objekte mit Linse ${LINSE_TITEL[linse]}`}
        className="max-h-[70vh] overflow-auto rounded-blatt border border-border-decor bg-raised"
      >
        <table
          aria-rowcount={eintraege.length + 1}
          className="w-full min-w-[64rem] border-collapse text-left"
        >
          <caption className="sr-only">
            Objekte mit den Werten und der Bewertung der Linse {LINSE_TITEL[linse]}
          </caption>
          <thead className="sticky top-0 z-10 bg-surface text-sm text-muted">
            <tr className="border-b border-border-decor">
              <th scope="col" className="w-11">
                <label className="flex size-11 items-center justify-center">
                  <input
                    type="checkbox"
                    aria-label="Alle Objekte auswählen"
                    checked={alleAn}
                    onChange={(e) => onAlle(e.target.checked)}
                    className="size-5"
                  />
                </label>
              </th>
              <th scope="col" className={`${kopf} min-w-60`}>
                Objekt
              </th>
              {spalten.map((s) => (
                <th key={s.id} scope="col" className={`${kopf} min-w-32`}>
                  {s.titel}
                </th>
              ))}
              <th scope="col" className={`${kopf} min-w-56`}>
                Bewertung: {LINSE_TITEL[linse]}
              </th>
            </tr>
          </thead>
          <tbody>
            {oben > 0 ? (
              <tr aria-hidden style={{ height: oben }}>
                <td colSpan={spaltenZahl} />
              </tr>
            ) : null}
            {items.map((v) => {
              const e = eintraege[v.index] as Eintrag;
              if (e.art === 'gruppe')
                return (
                  <tr
                    key={`g-${e.schluessel}`}
                    aria-rowindex={v.index + 2}
                    style={{ height: GRUPPE }}
                    className="border-b border-border-decor bg-primary-tint"
                  >
                    <th scope="colgroup" colSpan={spaltenZahl} className="px-4 py-2 text-left">
                      <span className="font-display text-lg font-semibold">{e.titel}</span>
                      <span className="ml-4 text-sm font-normal text-muted">
                        {e.objekte} {e.objekte === 1 ? 'Objekt' : 'Objekte'}, Marktwert{' '}
                        {euro(e.marktwertCent, true)}, Cashflow {euroMitVorzeichen(e.cashflowCent, true)} im
                        Monat
                      </span>
                    </th>
                  </tr>
                );
              const z = e.zeile;
              const an = ausgewaehlt.has(z.objekt);
              return (
                <tr
                  key={z.objekt}
                  aria-rowindex={v.index + 2}
                  aria-selected={an}
                  style={{ height: ZEILE }}
                  className={`border-b border-border-decor ${an ? 'bg-primary-tint' : ''}`}
                >
                  <td>
                    <label className="flex size-11 items-center justify-center">
                      <input
                        type="checkbox"
                        aria-label={`${namen.objekt(z.objekt)} auswählen`}
                        checked={an}
                        onChange={(ev) => onWaehle(z.objekt, ev.target.checked)}
                        className="size-5"
                      />
                    </label>
                  </td>
                  <th scope="row" className="px-2 text-left font-normal">
                    <ObjektLink objektId={z.objekt} className={`${textLinkZiel} font-medium`}>
                      {namen.objekt(z.objekt)}
                    </ObjektLink>
                    <span className="block text-sm text-muted">{vermietetText(z)}</span>
                  </th>
                  {spalten.map((s) => (
                    <td key={s.id} className="tabular px-2">
                      {s.text(z)}
                    </td>
                  ))}
                  <td className="px-2">
                    <BewertungsZelle b={z.bewertung[linse]} />
                  </td>
                </tr>
              );
            })}
            {unten > 0 ? (
              <tr aria-hidden style={{ height: unten }}>
                <td colSpan={spaltenZahl} />
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </>
  );
}
