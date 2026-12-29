import { formatProzentAusBp } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { CircleCheck, CircleHelp, CircleX, Hourglass, Scale } from 'lucide-react';
import { knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { UNTERLAGEN_TEXT } from './ansicht.ts';
import type { ErgebnisKarte as Karte } from './entscheidungAnsicht.ts';

const ICON = {
  ZUSAGE: CircleCheck,
  GEGENANGEBOT: Scale,
  RUECKFRAGE: CircleHelp,
  ABSAGE: CircleX,
  LAEUFT: Hourglass,
} as const;

/**
 * Ergebnis-Karte je Bank (S-17): Überschrift mit Ergebnis als Icon und Text, dann der Hauptgrund als erstes
 * Element (AK-S17-1), Angebotswerte, Hebel mit berechneter Wirkung (AK-S17-2) und die Aktionen.
 */
export function ErgebnisKarte({
  karte,
  dealId,
  onAnnehmen,
  onAblehnen,
  onNachreichen,
}: {
  karte: Karte;
  dealId: string;
  onAnnehmen: (antragId: string) => void;
  onAblehnen: (antragId: string) => void;
  onNachreichen: (antragId: string) => void;
}) {
  const Icon = ICON[karte.typ];
  const a = karte.angebot;
  return (
    <article
      className="rounded-blatt border border-border-decor p-4"
      aria-labelledby={`karte-${karte.antragId}`}
    >
      <h3 id={`karte-${karte.antragId}`} className="mt-0 mb-2 flex items-center gap-2 text-lg">
        <Icon aria-hidden size={20} strokeWidth={1.75} className="shrink-0" />
        {karte.titel}
      </h3>
      {karte.ueberVermittler ? (
        <p className="-mt-1 mb-2 text-sm text-muted">Über deinen Kreditvermittler</p>
      ) : null}
      {karte.hauptgrund ? (
        <p className="mt-0 mb-2 font-medium">
          {karte.grundKopf}: {karte.hauptgrund}
        </p>
      ) : (
        <p className="mt-0 mb-2 text-muted">{karte.antwortText}</p>
      )}
      {karte.weitereGruende.length > 0 ? (
        <ul className="mt-0 mb-2 list-disc pl-5 text-sm">
          {karte.weitereGruende.map((g) => (
            <li key={g}>{g}</li>
          ))}
        </ul>
      ) : null}
      {karte.typ === 'LAEUFT' ? (
        <dl className="tabular my-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">Angefragtes Darlehen</dt>
          <dd className="m-0">{euro(karte.anfrage.darlehenCent, true)}</dd>
          <dt className="text-muted">Zinsbindung</dt>
          <dd className="m-0">{karte.anfrage.zinsbindungJahre} Jahre</dd>
          <dt className="text-muted">Anfängliche Tilgung</dt>
          <dd className="m-0">{formatProzentAusBp(karte.anfrage.anfTilgungBp, 2)}</dd>
        </dl>
      ) : null}
      {karte.typ === 'RUECKFRAGE' ? (
        <>
          <p className="mt-0 mb-1">Die Bank braucht noch:</p>
          <ul className="mt-0 mb-2 list-disc pl-5">
            {karte.fehlend.map((u) => (
              <li key={u}>{UNTERLAGEN_TEXT[u]}</li>
            ))}
          </ul>
          <button type="button" className={knopfUmriss} onClick={() => onNachreichen(karte.antragId)}>
            Unterlagen jetzt nachreichen, verzögert um etwa einen Monat
          </button>
        </>
      ) : null}
      {a ? (
        <dl className="tabular my-2 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-muted">Darlehen</dt>
          <dd className="m-0">{euro(a.darlehenCent, true)}</dd>
          <dt className="text-muted">Zins</dt>
          <dd className="m-0">
            {formatProzentAusBp(a.sollzinsBp, 2)} für {a.zinsbindungJahre} Jahre
          </dd>
          <dt className="text-muted">Rate</dt>
          <dd className="m-0">{euro(a.rateCent)} im Monat</dd>
          <dt className="text-muted">Gültig bis</dt>
          <dd className="m-0">{monatLang(a.gueltigBis)}</dd>
          {a.auflagen.length > 0 ? (
            <>
              <dt className="text-muted">Auflage</dt>
              <dd className="m-0">{a.auflagen.join(' ')}</dd>
            </>
          ) : null}
        </dl>
      ) : null}
      {karte.hebel.length > 0 ? (
        <div className="mt-3">
          <h4 className="mt-0 mb-1 text-base font-semibold">
            {karte.typ === 'GEGENANGEBOT'
              ? 'Was dir das volle Wunschdarlehen bringen würde'
              : 'Was würde helfen?'}
          </h4>
          <ul className="m-0 list-none space-y-1 p-0">
            {karte.hebel.map((h) => (
              <li key={h.art}>
                <Link
                  to="/spiel/$spielId/finanzen/anfrage"
                  params={{ spielId: SPIEL_ID }}
                  search={{
                    deal: dealId,
                    schritt: 1,
                    ...(h.darlehenEuro ? { darlehen: h.darlehenEuro } : {}),
                  }}
                  className={textLink}
                >
                  {h.text}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {karte.keinHebel ? <p className="mt-3 mb-0 font-medium">{karte.keinHebel}</p> : null}
      {karte.zuSpaet ? <p className="mt-3 mb-0 font-medium">{karte.zuSpaet}</p> : null}
      {karte.annehmen || karte.status === 'BEANTWORTET' ? (
        <div className="mt-4 flex flex-wrap gap-2">
          {karte.annehmen ? (
            <button type="button" className={knopfPrimaer} onClick={() => onAnnehmen(karte.antragId)}>
              {karte.annehmen.text}
            </button>
          ) : null}
          {karte.typ === 'ZUSAGE' || karte.typ === 'GEGENANGEBOT' ? (
            <button type="button" className={knopfUmriss} onClick={() => onAblehnen(karte.antragId)}>
              Angebot ablehnen
            </button>
          ) : null}
        </div>
      ) : null}
      {karte.status === 'ANGENOMMEN' ? (
        <p className="mt-3 mb-0 font-medium">Dieses Angebot hast du angenommen.</p>
      ) : null}
    </article>
  );
}
