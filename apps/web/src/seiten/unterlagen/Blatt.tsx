import {
  ausweisVomAngebot,
  type DokumentArt,
  type DokumentSicht,
  type Spielstand,
  type StelleImBlatt,
} from '@immo/sim-core';
import type { ReactNode, Ref } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { AusweisBlatt } from '../../komponenten/energie/Ausweis.tsx';
import { dokumentKopfzeile, dokumentName } from '../../spiel/unterlagen.ts';
import { wichtigText } from './ansicht.ts';
import { Stelle } from './Stelle.tsx';

/** Glossar zum Dokument. Fest je Art, damit die Liste nichts über den Inhalt verrät. */
const BEGRIFFE: Readonly<Partial<Record<DokumentArt, readonly ReactNode[]>>> = {
  PROTOKOLL: [
    <Begriff id="sonderumlage" key="1" />,
    <Begriff id="erhaltungsruecklage" key="2" />,
    <Begriff id="miteigentumsanteil" key="3" />,
  ],
  WIRTSCHAFTSPLAN: [
    <Begriff id="wirtschaftsplan" key="1" />,
    <Begriff id="hausgeld" key="2" />,
    <Begriff id="nicht-umlagefaehige-kosten" key="3" />,
    <Begriff id="erhaltungsruecklage" key="4" />,
  ],
  KOSTENAUFSTELLUNG: [
    <Begriff id="betriebskosten" key="1" />,
    <Begriff id="nicht-umlagefaehige-kosten" key="2" />,
  ],
  MIETVERTRAG: [
    <Begriff id="nettokaltmiete" key="1" />,
    <Begriff id="wohnflaeche" key="2" />,
    <Begriff id="kappungsgrenze" key="3" />,
  ],
  LASTEN: [
    <Begriff id="dienstbarkeit" key="1" />,
    <Begriff id="grundschuld" key="2" />,
    <Begriff id="baulast" key="3" />,
  ],
  ENERGIEAUSWEIS: [<Begriff id="energieausweis" key="1" />, <Begriff id="endenergie" key="2" />],
};

/** Ein Dokument auf dem Tisch. Auf dem Papier steht nur, was im Dokument steht; das Spiel spricht darüber und darunter. */
export function Blatt({
  d,
  stand,
  angebotId,
  haus,
  flaecheM2x100,
  titelRef,
  neu,
  onAnstreichen,
}: {
  d: DokumentSicht;
  stand: Spielstand;
  angebotId: string;
  haus: boolean;
  flaecheM2x100: number;
  titelRef: Ref<HTMLHeadingElement>;
  neu: string | null;
  onAnstreichen?: (s: StelleImBlatt, an: boolean) => void;
}) {
  const name = dokumentName(d.art, haus);
  const kopf = d.blatt ? dokumentKopfzeile(d.art, haus, d.blatt.kopf) : '';
  const ausweis = d.art === 'ENERGIEAUSWEIS' ? ausweisVomAngebot(stand, angebotId) : null;
  const wichtig = wichtigText(d);
  const begriffe = BEGRIFFE[d.art] ?? [];
  return (
    <>
      {wichtig ? <p className="mt-0 mb-3 max-w-prose font-medium">{wichtig}</p> : null}
      {ausweis ? (
        <article aria-label={name}>
          <h2 ref={titelRef} tabIndex={-1} className="mt-0 mb-3 scroll-mt-24 text-2xl">
            {name}
          </h2>
          <AusweisBlatt a={ausweis} flaecheM2x100={flaecheM2x100} />
          <p className="mt-3 mb-0 max-w-prose text-muted">
            Hier gibt es nichts anzustreichen. Der Ausweis liegt auch im Exposé.
          </p>
        </article>
      ) : (
        <article
          aria-label={name}
          className="@container rounded-blatt border border-border-control bg-raised px-4 pt-6 pb-3 shadow-kante mittel:px-8 mittel:pt-8 mittel:pb-6"
        >
          <header className="border-b border-border-control pb-4">
            <h2 ref={titelRef} tabIndex={-1} className="m-0 scroll-mt-24 text-2xl">
              {name}
            </h2>
            {kopf ? <p className="mt-1 mb-0 text-muted">{kopf}</p> : null}
          </header>
          <ol className="m-0 list-none p-0">
            {(d.blatt?.stellen ?? []).map((s) => (
              <Stelle
                key={s.id}
                d={d}
                s={s}
                neu={neu === s.id}
                {...(onAnstreichen ? { onAnstreichen } : {})}
              />
            ))}
          </ol>
        </article>
      )}
      {begriffe.length > 0 ? (
        <p className="mt-3 mb-0 max-w-prose text-muted">
          Zum Nachschlagen:{' '}
          {begriffe.map((b, i) => (
            <span key={i}>
              {i > 0 ? ', ' : ''}
              {b}
            </span>
          ))}
        </p>
      ) : null}
    </>
  );
}
