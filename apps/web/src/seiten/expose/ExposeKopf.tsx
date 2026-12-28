import type { AngebotSicht } from '@immo/sim-core';
import { formatEuro } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { Check, CircleAlert } from 'lucide-react';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { MerkStern } from '../../komponenten/MerkStern.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { alterText, anbieterText, kontaktRolle } from '../markt/ansicht.ts';

/** Kopf des Exposés (S-13): Titel, Lage, Preis und wer anbietet. */
const KANAL_ZEILE = {
  PORTAL: 'angeboten über ein Online-Portal',
  MAKLER: 'angeboten über einen Makler',
  OFFMARKET: 'angeboten ohne öffentliches Inserat',
} as const;

const KONTAKT_ZEILE = {
  MAKLER: 'Hinweis deines Maklers, ohne öffentliches Inserat',
  BANKBERATER: 'Hinweis deines Bankberaters, ohne öffentliches Inserat',
  HANDWERKER: KANAL_ZEILE.OFFMARKET,
} as const;

export function ExposeKopf({
  sicht,
  region,
  haus,
  objektName,
  bestaetigung,
}: {
  sicht: AngebotSicht;
  region: string;
  haus: boolean;
  objektName: string;
  /** Angebotspreis neben deiner Finanzierungsbestätigung; `null` ohne gültige Bestätigung. */
  bestaetigung: { passt: boolean; satz: string } | null;
}) {
  const rolle = kontaktRolle(sicht);
  const weg = rolle === null ? KANAL_ZEILE[sicht.kanal] : KONTAKT_ZEILE[rolle];
  return (
    <header className="mb-5">
      <h1 className="mt-0 mb-1 text-3xl">Exposé, {objektName}</h1>
      <p className="m-0 text-muted">
        {region}, Baujahr {sicht.expose.baujahr}. {alterText(sicht.alterMonate)}, {weg}.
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
      <p className="mt-2 mb-0 max-w-prose">
        {anbieterText(sicht.kanal, sicht.preisCent, sicht.objektart, rolle)}
      </p>
      {sicht.status !== 'AKTIV' ? null : bestaetigung ? (
        <p className="mt-2 mb-0 flex max-w-prose items-start gap-2">
          {bestaetigung.passt ? (
            <Check aria-hidden size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-positive" />
          ) : (
            <CircleAlert aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-warning" />
          )}
          <span>{bestaetigung.satz}</span>
        </p>
      ) : (
        <p className="mt-2 mb-0 max-w-prose">
          <Link to="/spiel/$spielId/bank" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
            Bank fragen, bis zu welchem Kaufpreis sie mitgeht
          </Link>
        </p>
      )}
    </header>
  );
}
