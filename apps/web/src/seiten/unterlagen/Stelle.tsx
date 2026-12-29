import type { DokumentSicht, StelleImBlatt } from '@immo/sim-core';
import type { ReactNode } from 'react';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { euro } from '../../spiel/texte.ts';
import { punktNr, stellenSatz, stellenTitel } from '../../spiel/unterlagen.ts';
import { KOSTENART_TEXT } from '../abrechnung/texte.ts';
import { Aufloesung } from './Aufloesung.tsx';
import { mieterZeile, positionen, stellenName } from './ansicht.ts';

/**
 * Der Strich am Rand, von Hand gezogen: das eine laute Element der Seite. Gestrichelt, wo du nach dem Abschluss siehst, dass hier einer
 * hingehört hätte. Dass angestrichen ist, sagt immer auch das Wort daneben.
 */
export function Strich({ ueberlesen = false, neu = false }: { ueberlesen?: boolean; neu?: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 8 100"
      preserveAspectRatio="none"
      className={`absolute top-3 left-0 h-[calc(100%-1.5rem)] w-2 text-karmin${neu ? ' anstrich' : ''}`}
    >
      <path
        d="M4.6 1C3 18 5.8 35 4.1 54 2.9 70 5.3 84 3.6 99"
        fill="none"
        stroke="currentColor"
        strokeWidth={3}
        strokeLinecap="round"
        strokeDasharray={ueberlesen ? '6 7' : undefined}
        vectorEffect="non-scaling-stroke"
      />
    </svg>
  );
}

function Positionen({ zeilen }: { zeilen: NonNullable<ReturnType<typeof positionen>> }) {
  return (
    <dl className="m-0 mt-2 max-w-prose border-t border-border-decor">
      {zeilen.map((z) => (
        <div
          key={z.art}
          className="flex items-baseline justify-between gap-4 border-b border-border-decor py-1.5"
        >
          <dt className="min-w-0">{KOSTENART_TEXT[z.art]}</dt>
          <dd className="tabular m-0 whitespace-nowrap">{euro(z.cent)}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Zeile der Mieterliste: auf breitem Blatt Spalten, auf dem Handy Beschriftung und Wert untereinander. */
function MieterFelder({ felder }: { felder: NonNullable<ReturnType<typeof mieterZeile>> }) {
  return (
    <dl className="tabular m-0 grid gap-x-3 @min-[30rem]:grid-cols-[0.85fr_0.95fr_1.35fr_1.35fr_0.8fr]">
      {felder.map((f) => (
        <div key={f.name} className="flex justify-between gap-4 py-0.5 @min-[30rem]:block">
          <dt className="text-muted @min-[30rem]:text-sm">{f.name}</dt>
          <dd className="m-0 text-right @min-[30rem]:text-left">{f.wert}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * Eine Stelle im Dokument: Absatz oder Tabelle, am Rand der Knopf. Seine Fläche reicht über die ganze Stelle, ein Tipp auf den Absatz
 * streicht also genauso an.
 */
export function Stelle({
  d,
  s,
  neu,
  onAnstreichen,
}: {
  d: DokumentSicht;
  s: StelleImBlatt;
  /** Gerade angestrichen: Nur dann bewegt sich der Strich. */
  neu: boolean;
  /** Fehlt, sobald der Stapel abgeschlossen ist. */
  onAnstreichen?: (s: StelleImBlatt, an: boolean) => void;
}): ReactNode {
  const nr = punktNr(d.art, d.blatt?.stellen ?? [], s.id);
  const tabelle = positionen(s);
  const felder = mieterZeile(s);
  const ueberlesen = s.aufloesung?.ueberlesen === true;
  return (
    <li
      data-stelle={s.id}
      className={`relative border-b border-border-decor py-3 pl-5 last:border-b-0 ${onAnstreichen ? 'hover:bg-surface' : ''}`}
    >
      {s.angestrichen || ueberlesen ? <Strich ueberlesen={ueberlesen} neu={neu} /> : null}
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="m-0 min-w-0 font-sans text-base font-semibold">
          {nr === null ? null : (
            <>
              <span aria-hidden className="tabular font-normal text-muted">
                TOP {nr}
              </span>
              <span className="sr-only">Tagesordnungspunkt {nr}</span>{' '}
            </>
          )}
          {stellenTitel(s)}
          {s.angestrichen ? <span className="font-normal text-karmin"> angestrichen</span> : null}
          {ueberlesen ? <span className="font-normal text-karmin"> überlesen</span> : null}
        </h3>
        {onAnstreichen ? (
          <button
            type="button"
            aria-label={`${stellenName(d, s)}: ${s.angestrichen ? 'Anstrich entfernen' : 'Anstreichen'}`}
            onClick={() => onAnstreichen(s, !s.angestrichen)}
            className={`${textLinkZiel} shrink-0 cursor-pointer border-0 bg-transparent p-0 after:absolute after:inset-0 after:content-['']`}
          >
            {s.angestrichen ? 'Entfernen' : 'Anstreichen'}
          </button>
        ) : null}
      </div>
      {felder ? (
        <MieterFelder felder={felder} />
      ) : (
        <p className="mt-0.5 mb-0 max-w-prose">{stellenSatz(s)}</p>
      )}
      {tabelle ? <Positionen zeilen={tabelle} /> : null}
      <Aufloesung s={s} />
    </li>
  );
}
