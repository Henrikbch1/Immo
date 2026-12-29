import type { Hilfestufe, Spielstand } from '@immo/sim-core';
import { formatEuro, formatProzentAusBp, formatZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { useWindowVirtualizer } from '@tanstack/react-virtual';
import { Briefcase, CalendarPlus, Clock, Globe, KeyRound, TrendingDown } from 'lucide-react';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { KleinerPlan } from '../../komponenten/grundriss/KleinerPlan.tsx';
import { MerkStern } from '../../komponenten/MerkStern.tsx';
import { PORTION, PortionsEnde, usePortion } from '../../komponenten/Portion.tsx';
import { useSeitenversatz } from '../../komponenten/seitenversatz.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import {
  abstandText,
  alterText,
  bierdeckelHinweis,
  type MarktZeile,
  mieteAbstandText,
  wegText,
} from './ansicht.ts';
import { orteText } from './plattformen.ts';
import { holeMarktPosition, loescheMarktPosition, merkeMarktPosition } from './rueckkehr.ts';
import { OHNE_UEBERSCHUSS, type Ueberschuss, ueberschussText } from './ueberschuss.ts';

const KANAL_ICON = { PORTAL: Globe, MAKLER: Briefcase, OFFMARKET: KeyRound } as const;

/** Link auf das Exposé (T7). Die Bereichsrouten überdecken den Pfadtyp, daher einmal Parameter ohne Typprüfung. */
export function AngebotLink({
  angebotId,
  offen,
  className,
  children,
}: {
  angebotId: string;
  /** So viele Karten zeigt die Liste gerade (für die Rückkehr). */
  offen?: number;
  className?: string;
  children: ReactNode;
}) {
  const params = { spielId: SPIEL_ID, angebotId } as { spielId: string };
  return (
    <Link
      to="/spiel/$spielId/markt/$angebotId"
      params={params}
      data-angebot-id={angebotId}
      onClick={() => merkeMarktPosition(angebotId, offen)}
      {...(className ? { className } : {})}
    >
      {children}
    </Link>
  );
}

/**
 * Angebotsliste (AK-S11-3): virtualisiert, scrollt mit der Seite. Jede Zeile ist eine Register-Karte mit
 * kleinem Grundriss, Titel und Preis oben, Lage und Alter darunter und den Bierdeckel-Zahlen auf Exposé-Basis. Sie zeigt 25 Karten, der Rest
 * kommt auf Knopfdruck (U-04).
 */
export function AngebotsListe({
  zeilen,
  stand,
  hilfestufe,
  ueberschuss = OHNE_UEBERSCHUSS,
  mietvergleich = false,
}: {
  zeilen: readonly MarktZeile[];
  stand: Spielstand;
  hilfestufe: Hilfestufe;
  ueberschuss?: Ueberschuss;
  /** Zur Miete steht, wie weit sie vom Üblichen abweicht. */
  mietvergleich?: boolean;
}) {
  const ref = useRef<HTMLUListElement>(null);
  const rand = useSeitenversatz(ref);
  const [start] = useState(() => holeMarktPosition()?.offen ?? PORTION);
  const { sichtbar, mehr } = usePortion(zeilen.length, start);
  // Rückkehr aus dem Exposé: Scrollposition wiederherstellen und die zuletzt geöffnete Karte fokussieren.
  useEffect(() => {
    const pos = holeMarktPosition();
    if (!pos) return;
    loescheMarktPosition();
    window.scrollTo(0, pos.y);
    let versuche = 0;
    let frame = 0;
    const fokussiere = () => {
      const karte = document.querySelector<HTMLElement>(`a[data-angebot-id="${CSS.escape(pos.id)}"]`);
      if (karte) karte.focus({ preventScroll: true });
      else if (++versuche < 20) frame = requestAnimationFrame(fokussiere);
    };
    frame = requestAnimationFrame(fokussiere);
    return () => cancelAnimationFrame(frame);
  }, []);

  const v = useWindowVirtualizer({
    count: sichtbar,
    estimateSize: () => 232,
    overscan: 8,
    scrollMargin: rand,
  });

  return (
    <>
      <ul
        ref={ref}
        aria-label="Angebote"
        className="relative m-0 list-none p-0"
        style={{ height: v.getTotalSize() }}
      >
        {v.getVirtualItems().map((item) => {
          const z = zeilen[item.index];
          if (!z) return null;
          const angebot = stand.angebote[z.id];
          return (
            <li
              key={item.key}
              data-index={item.index}
              ref={v.measureElement}
              className="absolute inset-x-0 top-0"
              style={{ transform: `translateY(${item.start - v.options.scrollMargin}px)` }}
            >
              <Zeile
                z={z}
                hilfestufe={hilfestufe}
                offen={sichtbar}
                ueberschussCent={ueberschuss(z.id)}
                mietvergleich={mietvergleich}
                bild={
                  angebot ? (
                    <KleinerPlan seed={stand.meta.seed} angebot={angebot} className="mittel:row-span-2" />
                  ) : null
                }
              />
              <div className="absolute right-2 bottom-1">
                <MerkStern angebotId={z.id} titel={z.titel} />
              </div>
            </li>
          );
        })}
      </ul>
      <PortionsEnde sichtbar={sichtbar} gesamt={zeilen.length} was="Angeboten" onMehr={mehr} />
    </>
  );
}

function Zeile({
  z,
  hilfestufe,
  offen,
  ueberschussCent,
  mietvergleich,
  bild,
}: {
  z: MarktZeile;
  hilfestufe: Hilfestufe;
  offen: number;
  ueberschussCent: number | null;
  mietvergleich: boolean;
  bild: ReactNode;
}) {
  const KanalIcon = KANAL_ICON[z.kanal];
  const AlterIcon = z.alterMonate === 0 ? CalendarPlus : Clock;
  const hinweis = bierdeckelHinweis(hilfestufe);
  const abstand = abstandText(z.abstandBp);
  const mieteAbstand = mietvergleich ? mieteAbstandText(z.mieteAbstandBp) : null;
  return (
    <AngebotLink
      angebotId={z.id}
      offen={offen}
      className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 border-b border-l-3 border-b-border-decor border-l-transparent px-3 pt-3 pb-1 text-fg no-underline hover:border-l-primary hover:bg-surface"
    >
      {bild}
      <span className="min-w-0">
        {/* Neben dem Bild ist es auf dem Handy eng: Dort steht der Preis unter dem Titel. */}
        <span className="flex flex-col justify-between gap-x-4 mittel:flex-row mittel:items-baseline">
          <span className="min-w-0 text-lg font-semibold">{z.titel}</span>
          <span className="tabular shrink-0 font-display text-2xl font-semibold">
            {formatEuro(z.preisCent, { ganz: true })}
          </span>
        </span>
        <span className="mt-0.5 flex flex-wrap items-baseline justify-between gap-x-4 text-muted">
          <span>
            {z.regionName}, Baujahr {z.baujahr}
          </span>
          <span className="tabular">
            {formatEuro(z.preisJeM2Cent, { ganz: true })}/m²{abstand ? `, ${abstand}` : ''}
          </span>
        </span>
      </span>
      <span className="col-span-2 min-w-0 mittel:col-span-1 mittel:col-start-2">
        <span className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-0.5">
          <span className="tabular">
            Miete {formatEuro(z.istMieteCent, { ganz: true })} im Monat
            {mieteAbstand ? `, ${mieteAbstand}` : ''}
          </span>
          <span className="tabular">
            Bruttorendite {z.bruttorenditeBp > 0 ? formatProzentAusBp(z.bruttorenditeBp, 1) : 'offen'}
          </span>
          <span className="tabular">
            Faktor {z.faktorX100 > 0 ? formatZahl(z.faktorX100 / 100, 1) : 'offen'}
          </span>
          {/* Auf dem Handy steht der Satz schon über der Liste; hier kostete er je Karte eine Zeile. */}
          <span className="text-sm text-muted max-mittel:hidden">{hinweis}</span>
          {ueberschussCent === null ? null : (
            <span className="tabular mittel:basis-full">{ueberschussText(ueberschussCent)}</span>
          )}
        </span>
        {/* Rechts bleibt Platz für den Stern, der als eigener Knopf neben dem Link liegt (44 px hoch, 96 px breit). */}
        <span className="mt-1 flex min-h-11 flex-wrap content-center items-center gap-x-5 gap-y-1 pr-24 text-sm text-muted">
          <span className="inline-flex items-center gap-1.5">
            <AlterIcon aria-hidden size={16} strokeWidth={1.75} />
            {alterText(z.alterMonate)}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <KanalIcon aria-hidden size={16} strokeWidth={1.75} />
            {z.kontakt === null && z.inserate.length > 0 ? orteText(z) : wegText(z.kanal, z.kontakt)}
          </span>
          {z.preisgesenkt ? (
            <span className="inline-flex items-center gap-1.5">
              <TrendingDown aria-hidden size={16} strokeWidth={1.75} />
              Preis gesenkt{z.senkungBp > 0 ? ` um ${formatProzentAusBp(z.senkungBp, 1)}` : ''}
            </span>
          ) : null}
        </span>
      </span>
    </AngebotLink>
  );
}
