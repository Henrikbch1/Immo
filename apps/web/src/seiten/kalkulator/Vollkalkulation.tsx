import {
  ALLE_PARAMETER,
  type Bundesland,
  grestParameter,
  type Kennzahl as KennzahlDaten,
} from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';
import type { ReactNode } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { StatusBadge } from '../../komponenten/StatusBadge.tsx';
import { LAENDER } from '../../regionen/laender.ts';
import { formatWert, KENNZAHL_TEXTE } from '../../texte/kennzahlen.ts';
import type { ErgebnisAnsicht } from './ansicht.ts';
import { type Erklaere, KennzahlKachel } from './Ergebnis.tsx';

function WertKnopf({
  k,
  erklaere,
  monat = false,
}: {
  k: KennzahlDaten;
  erklaere: Erklaere;
  monat?: boolean;
}) {
  const titel = KENNZAHL_TEXTE[k.schluessel]?.titel ?? k.schluessel;
  const wert = monat ? formatEuro(Math.round(k.wert / 12)) : formatWert(k.wert, k.einheit);
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`${titel}: ${wert}${monat ? ' pro Monat' : ''}. Wie wurde das berechnet?`}
      onClick={erklaere(k)}
      className="tabular rounded-bedien text-primary underline decoration-dotted underline-offset-4 hover:decoration-solid"
    >
      {wert}
    </button>
  );
}

function KnkTabelle({ e, land, erklaere }: { e: ErgebnisAnsicht; land: Bundesland; erklaere: Erklaere }) {
  const r = e.r;
  const grestSatz = ALLE_PARAMETER[grestParameter(land)];
  const zeilen: { k: KennzahlDaten; zusatz?: ReactNode }[] = [
    {
      k: r.knk.grest,
      zusatz: (
        <span className="flex flex-wrap items-center gap-2">
          {formatProzentAusBp(grestSatz.wert, 1)} in {LAENDER[land]}
          <StatusBadge status={grestSatz.status} quelle={grestSatz.quelle} stand={grestSatz.stand} />
        </span>
      ),
    },
    { k: r.knk.notarGrundbuch, zusatz: 'Pauschale 2 %' },
    { k: r.knk.makler },
  ];
  return (
    <section aria-labelledby="knk">
      <h3 id="knk" className="text-lg font-semibold">
        Kaufnebenkosten und Kapital
      </h3>
      <table className="w-full max-w-2xl border-collapse">
        <caption className="sr-only">Kaufnebenkosten, Gesamtkaufkosten und Darlehen</caption>
        <tbody>
          {zeilen.map(({ k, zusatz }) => (
            <tr key={k.schluessel} className="border-b border-border-decor">
              <th scope="row" className="py-2 pr-4 text-left font-normal">
                {KENNZAHL_TEXTE[k.schluessel]?.titel}
                {zusatz ? <span className="block text-sm text-muted">{zusatz}</span> : null}
              </th>
              <td className="py-2 text-right">
                <WertKnopf k={k} erklaere={erklaere} />
              </td>
            </tr>
          ))}
          <tr className="border-b-2 border-border-control font-semibold">
            <th scope="row" className="py-2 pr-4 text-left">
              = Kaufnebenkosten
              <span className="block text-sm font-normal text-muted">
                {formatProzentAusBp(e.knkAnteilBp, 1)} des Kaufpreises
              </span>
            </th>
            <td className="py-2 text-right">
              <WertKnopf k={r.knk.summe} erklaere={erklaere} />
            </td>
          </tr>
          <tr className="border-b border-border-decor">
            <th scope="row" className="py-2 pr-4 text-left font-normal">
              Gesamtkaufkosten
            </th>
            <td className="py-2 text-right">
              <WertKnopf k={r.gesamtkosten} erklaere={erklaere} />
            </td>
          </tr>
          <tr className="border-b border-border-decor">
            <th scope="row" className="py-2 pr-4 text-left font-normal">
              Darlehen
              <span className="block text-sm text-muted">
                Rate {formatEuro(r.darlehensplan?.monatsrate ?? 0)} im Monat
              </span>
            </th>
            <td className="py-2 text-right">
              <WertKnopf k={r.darlehen} erklaere={erklaere} />
            </td>
          </tr>
        </tbody>
      </table>
    </section>
  );
}

function KaskadeTabelle({ e, erklaere }: { e: ErgebnisAnsicht; erklaere: Erklaere }) {
  return (
    <section aria-labelledby="kaskade">
      <h3 id="kaskade" className="text-lg font-semibold">
        Cashflow-Kaskade (erstes Jahr)
      </h3>
      <table className="w-full max-w-2xl border-collapse hyphens-auto">
        <caption className="sr-only">Cashflow vom Mietertrag bis zur Liquidität nach Rücklagen</caption>
        <thead>
          <tr className="border-b border-border-control text-sm text-muted">
            <th scope="col" className="w-6" />
            <th scope="col" className="py-2 text-left font-medium">
              Posten
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              pro Jahr
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              pro Monat
            </th>
          </tr>
        </thead>
        <tbody>
          {e.kaskade.map(({ op, k, titel, summe }) => (
            <tr
              key={k.schluessel}
              className={
                summe ? 'border-b-2 border-border-control font-semibold' : 'border-b border-border-decor'
              }
            >
              <td className="py-2 text-center text-muted" aria-hidden>
                {op}
              </td>
              <th scope="row" className={`py-2 pr-4 text-left ${summe ? '' : 'font-normal'}`}>
                {titel ?? KENNZAHL_TEXTE[k.schluessel]?.titel}
              </th>
              <td className="py-2 text-right">
                <WertKnopf k={k} erklaere={erklaere} />
              </td>
              <td className="py-2 pl-4 text-right">
                <WertKnopf k={k} erklaere={erklaere} monat />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="max-w-prose text-sm text-muted">
        Rücklagen sind kein bezahlter Aufwand, sondern Geld, das du für Reparaturen und{' '}
        <Begriff id="leerstand">Leerstand</Begriff>
        beiseitelegst (Liquiditätssicht). Die <Begriff id="tilgung">Tilgung</Begriff> mindert den Cashflow,
        baut aber dein Vermögen auf.
      </p>
      <div className="mt-4 rounded-blatt border border-dashed border-border-control p-4 text-muted">
        <p className="m-0 font-semibold">Cashflow nach Steuern</p>
        <p className="m-0">
          Rechnet der Kalkulator nicht. Abschreibung (AfA), Werbungskosten und dein Grenzsteuersatz hängen am
          ganzen Jahr; im Spiel stehen sie unter Finanzen, Steuern.
        </p>
      </div>
    </section>
  );
}

/** Stufe 2: Kaufnebenkosten, Renditen und Cashflow-Kaskade. */
export function Vollkalkulation({
  e,
  land,
  erklaere,
}: {
  e: ErgebnisAnsicht;
  land: Bundesland;
  erklaere: Erklaere;
}) {
  const r = e.r;
  return (
    <div className="mt-6 grid gap-8">
      <KnkTabelle e={e} land={land} erklaere={erklaere} />
      <section aria-labelledby="renditen">
        <h3 id="renditen" className="text-lg font-semibold">
          Renditen
        </h3>
        <dl className="grid gap-4 mittel:grid-cols-2 gross:grid-cols-3">
          <KennzahlKachel k={r.bierdeckel.bruttorendite} erklaere={erklaere} />
          <KennzahlKachel k={r.nettorendite} erklaere={erklaere} />
          <KennzahlKachel k={r.finanzierungsquote} erklaere={erklaere} />
        </dl>
      </section>
      <KaskadeTabelle e={e} erklaere={erklaere} />
    </div>
  );
}
