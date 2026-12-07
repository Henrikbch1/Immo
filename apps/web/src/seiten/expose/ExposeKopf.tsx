import type { AngebotSicht } from '@immo/sim-core';
import { formatEuro } from '@immo/ui';
import { MerkStern } from '../../komponenten/MerkStern.tsx';
import { alterText, anbieterText } from '../markt/ansicht.ts';

/** Kopf des Exposés (S-13): Titel, Lage, Preis und wer anbietet. */
const KANAL_ZEILE = {
  PORTAL: 'angeboten über ein Online-Portal',
  MAKLER: 'angeboten über einen Makler',
  OFFMARKET: 'angeboten ohne öffentliches Inserat',
} as const;

export function ExposeKopf({
  sicht,
  region,
  haus,
  objektName,
}: {
  sicht: AngebotSicht;
  region: string;
  haus: boolean;
  objektName: string;
}) {
  return (
    <header className="mb-5">
      <h1 className="mt-0 mb-1 text-3xl">Exposé, {objektName}</h1>
      <p className="m-0 text-muted">
        {region}, Baujahr {sicht.expose.baujahr}. {alterText(sicht.alterMonate)}, {KANAL_ZEILE[sicht.kanal]}.
      </p>
      <div className="mt-2 -ml-2">
        <MerkStern
          angebotId={sicht.id}
          titel={`${haus ? 'Mehrfamilienhaus' : 'Eigentumswohnung'} in ${region}`}
        />
      </div>
      <p className="tabular mt-1 mb-0 font-display text-3xl font-semibold">
        {formatEuro(sicht.preisCent, { ganz: true })}
        <span className="ml-3 text-lg font-normal text-muted">
          {formatEuro(Math.round(sicht.preisCent / (sicht.expose.flaecheM2x100 / 100)), { ganz: true })}/m²
          laut Exposé
        </span>
      </p>
      <p className="mt-2 mb-0 max-w-prose">{anbieterText(sicht.kanal, sicht.preisCent, sicht.objektart)}</p>
    </header>
  );
}
