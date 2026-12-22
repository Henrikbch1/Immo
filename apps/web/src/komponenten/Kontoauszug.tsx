import type { Buchung, Spielstand } from '@immo/sim-core';
import { ChevronDown } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { euro, euroMitVorzeichen, monatLang } from '../spiel/texte.ts';
import { weltDerApp } from '../spiel/welt.ts';
import { type AuszugPosten, gruppiereAuszug, objektName, saldoNach } from './auszug.ts';
import { knopfUmriss } from './knopf.ts';

/**
 * Kontoauszug, neueste Monate zuerst. Jeder Monat hat eine Kopfzeile mit dem Kontostand, darunter ein Posten je Art (und
 * Objekt). Posten aus mehreren Buchungen lassen sich aufklappen. Ohne `schritt` gibt es keinen Knopf für weitere Posten.
 */
export function Kontoauszug({
  stand,
  buchungen,
  titelId,
  jeObjekt,
  maxPosten,
  schritt,
}: {
  stand: Spielstand;
  /** Älteste zuerst, wie im Journal. */
  buchungen: readonly Buchung[];
  titelId: string;
  jeObjekt: boolean;
  maxPosten: number;
  /** So viele Posten mehr zeigt „Ältere Buchungen anzeigen“. */
  schritt?: number;
}) {
  const [zusatz, setZusatz] = useState(0);
  const [offen, setOffen] = useState<ReadonlySet<string>>(new Set());
  const name = useMemo(() => {
    const regionen = weltDerApp().regionen;
    return (id: string) => objektName(stand, (r) => regionen.find((x) => x.id === r)?.name ?? r, id);
  }, [stand]);
  const { monate, weitere } = useMemo(
    () =>
      gruppiereAuszug(buchungen, {
        maxPosten: maxPosten + zusatz,
        jeObjekt,
        objektVon: (b) =>
          b.objektId ?? (b.darlehenId ? stand.darlehen[b.darlehenId]?.objektId : null) ?? null,
        name,
      }),
    [buchungen, maxPosten, zusatz, jeObjekt, stand.darlehen, name],
  );
  const wechsle = (id: string) =>
    setOffen((alt) => {
      const neu = new Set(alt);
      if (!neu.delete(id)) neu.add(id);
      return neu;
    });

  if (monate.length === 0) return <p className="m-0 text-muted">Keine Buchungen in dieser Auswahl.</p>;
  return (
    <>
      <table aria-labelledby={titelId} className="w-full border-collapse text-sm mittel:text-base">
        <thead className="sr-only">
          <tr>
            <th scope="col">Buchung</th>
            <th scope="col">Betrag</th>
          </tr>
        </thead>
        {monate.map((m) => (
          <tbody key={m.monat}>
            <tr>
              <th
                scope="rowgroup"
                colSpan={2}
                className="border-b border-border-control pt-5 pb-1.5 text-left font-[inherit]"
              >
                <span className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <span className="font-display text-lg font-semibold">{monatLang(m.monat)}</span>
                  <span className="tabular text-sm font-normal text-muted">
                    {m.monat < stand.uhr.monat ? 'Kontostand am Monatsende' : 'Kontostand bisher'}{' '}
                    <Saldo cent={saldoNach(stand.journal, m.monat)} />
                  </span>
                </span>
              </th>
            </tr>
            {m.posten.map((p) => (
              <Posten
                key={p.schluessel}
                p={p}
                objekt={p.objektId ? name(p.objektId) : null}
                offen={offen.has(p.schluessel)}
                onWechsel={() => wechsle(p.schluessel)}
              />
            ))}
          </tbody>
        ))}
      </table>
      {schritt && weitere ? (
        <button type="button" className={`${knopfUmriss} mt-4`} onClick={() => setZusatz((n) => n + schritt)}>
          Ältere Buchungen anzeigen
        </button>
      ) : null}
    </>
  );
}

function Saldo({ cent }: { cent: number }) {
  return <span className={cent < 0 ? 'text-critical' : 'text-fg'}>{euro(cent)}</span>;
}

const zelle = 'border-b border-border-decor py-2 align-top';

function Posten({
  p,
  objekt,
  offen,
  onWechsel,
}: {
  p: AuszugPosten;
  objekt: string | null;
  offen: boolean;
  onWechsel: () => void;
}) {
  const aufklappbar = p.details.length > 0;
  return (
    <Fragment>
      <tr>
        <td className={`${zelle} pr-4`}>
          {aufklappbar ? (
            <button
              type="button"
              aria-expanded={offen}
              onClick={onWechsel}
              className="inline-flex min-h-6 cursor-pointer items-start gap-1.5 rounded-bedien text-left text-primary underline hover:no-underline"
            >
              {p.titel}
              <ChevronDown
                aria-hidden
                size={16}
                strokeWidth={1.75}
                className={`mt-1 shrink-0 ${offen ? 'rotate-180' : ''}`}
              />
            </button>
          ) : (
            p.titel
          )}
          {objekt || aufklappbar ? (
            <span className="block text-sm text-muted">
              {objekt}
              {objekt && aufklappbar ? ', ' : ''}
              {aufklappbar ? `${p.anzahl} Buchungen` : ''}
            </span>
          ) : null}
        </td>
        <Betrag cent={p.betragCent} />
      </tr>
      {offen
        ? p.details.map((d) => (
            <tr key={d.schluessel} className="text-sm">
              <td className={`${zelle} pr-4 pl-4 text-muted`}>{d.text}</td>
              <Betrag cent={d.betragCent} />
            </tr>
          ))
        : null}
    </Fragment>
  );
}

function Betrag({ cent }: { cent: number }) {
  return (
    <td className={`${zelle} tabular text-right whitespace-nowrap ${cent < 0 ? 'text-critical' : ''}`}>
      {euroMitVorzeichen(cent)}
    </td>
  );
}
