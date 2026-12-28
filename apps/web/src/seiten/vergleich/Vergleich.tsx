import type { Spielstand } from '@immo/sim-core';
import { Link, useNavigate } from '@tanstack/react-router';
import { Check } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { RESERVE_MONATE } from '../kauf/ansicht.ts';
import { type Annahmen, type Spalte, standardAnnahmen, vergleichAnsicht, type Zelle } from './ansicht.ts';
import { idsAus, mitIds, VERGLEICH_MAX, type VergleichSuche } from './suche.ts';

const NBSP = '\u00a0';
const FELD =
  'mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-2 text-fg fokus-am-rahmen';

/** Schmales Fenster: Dort passen neben der Beschriftung zwei Spalten, mehr stehen zur Wahl (S-15). */
const FRAGE = '(max-width: 839px)';
const istSchmal = () => typeof window.matchMedia === 'function' && window.matchMedia(FRAGE).matches;
function useSchmal(): boolean {
  const [schmal, setSchmal] = useState(istSchmal);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return;
    const m = window.matchMedia(FRAGE);
    const neu = () => setSchmal(m.matches);
    m.addEventListener('change', neu);
    return () => m.removeEventListener('change', neu);
  }, []);
  return schmal;
}

/** S-15 Vergleich: zwei bis vier Angebote nebeneinander, mit denselben Annahmen für alle. */
export function Vergleich({ suche }: { suche: VergleichSuche }) {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Angebote vergleichen" laedt={ladezustand === 'laedt'} />;
  return <VergleichMitSpiel stand={stand} suche={suche} />;
}

function VergleichMitSpiel({ stand, suche }: { stand: Spielstand; suche: VergleichSuche }) {
  const navigate = useNavigate();
  const welt = weltDerApp();
  const ids = idsAus(suche);
  const [annahmen, setAnnahmen] = useState<Annahmen>(() => standardAnnahmen(stand, welt));
  const nur = suche.nurUnterschiede === true;
  const [schmal] = useState(istSchmal);
  const a = useMemo(
    () => vergleichAnsicht(stand, welt, ids, annahmen, nur),
    [stand, welt, suche.ids, annahmen, nur],
  );
  const setze = (neu: VergleichSuche) =>
    void navigate({ to: '.', search: neu as never, replace: true, resetScroll: false });
  const entferne = (id: string) =>
    setze({ ...mitIds(ids.filter((x) => x !== id)), nurUnterschiede: suche.nurUnterschiede });

  return (
    <div className="max-w-5xl">
      <h1 className="mt-0 mb-1 text-3xl">Angebote vergleichen</h1>
      {a.spalten.length < 2 ? (
        <Leer anzahl={a.spalten.length} />
      ) : (
        <>
          <p className="mt-0 mb-5 max-w-prose text-muted">
            Alle Spalten rechnen mit demselben Eigenkapital, Zins und derselben Tilgung. Was du geprüft hast,
            zählt vor den Angaben im Exposé.
          </p>
          <details open={!schmal} className="mb-3 max-w-3xl">
            <summary className="min-h-11 cursor-pointer py-2 font-medium">
              Annahmen für alle: {annahmen.eigenkapital}
              {NBSP}€ Eigenkapital, {annahmen.zins}
              {NBSP}% Zins, {annahmen.tilgung}
              {NBSP}% Tilgung
            </summary>
            <div className="grid grid-cols-1 gap-4 mittel:grid-cols-3">
              <Zahlenfeld
                label="Eigenkapital"
                hinweis={`Vorbelegt mit deinem Konto ohne Reserve für ${RESERVE_MONATE} Monate und ohne Geld für laufende Käufe.`}
                einheit="€"
                wert={annahmen.eigenkapital}
                onChange={(eigenkapital) => setAnnahmen((v) => ({ ...v, eigenkapital }))}
                min={0}
                max={20_000_000}
              />
              <Zahlenfeld
                label="Sollzins"
                einheit="%"
                wert={annahmen.zins}
                onChange={(zins) => setAnnahmen((v) => ({ ...v, zins }))}
                min={0}
                max={15}
              />
              <Zahlenfeld
                label="Tilgung im ersten Jahr"
                einheit="%"
                wert={annahmen.tilgung}
                onChange={(tilgung) => setAnnahmen((v) => ({ ...v, tilgung }))}
                min={0.5}
                max={20}
              />
            </div>
          </details>
          <label className="mb-3 flex min-h-11 w-fit items-center gap-3">
            <input
              type="checkbox"
              className="size-5 shrink-0 accent-primary"
              checked={nur}
              onChange={(e) =>
                setze({ ...mitIds(ids), nurUnterschiede: e.target.checked ? true : undefined })
              }
            />
            Nur Unterschiede zeigen
          </label>
          <Tabelle ansicht={a} onEntferne={a.spalten.length > 2 ? entferne : null} />
          <p className="mt-4 mb-0 max-w-prose text-muted">
            Der beste Wert gilt je Zeile
            {a.spalten.length > 2 ? ` unter allen ${a.spalten.length} Angeboten` : ''}. Welches Angebot besser
            ist, entscheidest du, denn ein niedriger Preis kann einen teuren Mangel verdecken. Den Rechenweg
            zu jedem Angebot zeigt der Kalkulator.
          </p>
        </>
      )}
    </div>
  );
}

function Tabelle({
  ansicht,
  onEntferne,
}: {
  ansicht: ReturnType<typeof vergleichAnsicht>;
  onEntferne: ((id: string) => void) | null;
}) {
  const schmal = useSchmal();
  const [paar, setPaar] = useState<[number, number]>([0, 1]);
  const n = ansicht.spalten.length;
  const waehlbar = schmal && n > 2;
  const gleicherOrt = new Set(ansicht.spalten.map((s) => s.region)).size === 1;
  // Nach dem Entfernen kann ein Platz auf eine Spalte zeigen, die es nicht mehr gibt.
  const p0 = Math.min(paar[0], n - 1);
  const p1 = Math.min(paar[1], n - 1);
  const plaetze = waehlbar ? [p0, p1 === p0 ? (p0 + 1) % n : p1] : ansicht.spalten.map((_, i) => i);
  const waehle = (platz: 0 | 1, i: number) =>
    setPaar(() => {
      const anderer = plaetze[platz === 0 ? 1 : 0] as number;
      // Wer dieselbe Spalte wählt, tauscht die beiden.
      const neu = anderer === i ? (plaetze[platz] as number) : anderer;
      return platz === 0 ? [i, neu] : [neu, i];
    });
  return (
    <>
      {waehlbar ? (
        <div className="mb-3 grid grid-cols-2 gap-3">
          {([0, 1] as const).map((platz) => (
            <label key={platz} className="block min-w-0 text-sm font-medium">
              {platz === 0 ? 'Linke Spalte' : 'Rechte Spalte'}
              <select
                className={FELD}
                value={plaetze[platz]}
                onChange={(e) => waehle(platz, Number(e.target.value))}
              >
                {ansicht.spalten.map((s, i) => (
                  <option key={s.id} value={i}>
                    {s.titel}
                    {gleicherOrt ? '' : `, ${s.region}`}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      ) : null}
      <table className="tabular w-full table-fixed border-collapse">
        <caption className="sr-only">Angebote im Vergleich</caption>
        <colgroup>
          <col className="w-[32%] erweitert:w-[24%]" />
          {plaetze.map((i) => (
            <col key={i} />
          ))}
        </colgroup>
        {/* Bleibt beim Scrollen unter der App-Leiste stehen, sonst ist unten nicht zu sehen, welche Spalte welches Objekt ist. */}
        <thead className="sticky top-14 z-10 bg-raised align-top shadow-[0_1px_0_var(--border-control)] mittel:top-[76px]">
          <tr>
            <td />
            {plaetze.map((i) => (
              <Kopf key={i} s={ansicht.spalten[i] as Spalte} />
            ))}
          </tr>
        </thead>
        <tbody>
          <tr className="align-top">
            <th scope="row" className="py-2 pr-2 text-left font-normal text-muted">
              Weiter mit
            </th>
            {plaetze.map((i) => (
              <Wege key={i} s={ansicht.spalten[i] as Spalte} onEntferne={onEntferne} />
            ))}
          </tr>
        </tbody>
        {ansicht.gruppen.map((g) => (
          <tbody key={g.titel}>
            <tr>
              <th
                scope="rowgroup"
                colSpan={plaetze.length + 1}
                className="border-b border-border-control pt-5 pb-1 text-left font-display text-lg font-semibold"
              >
                {g.titel}
              </th>
            </tr>
            {g.zeilen.map((z) => (
              <tr key={z.name} className="align-top">
                <th
                  scope="row"
                  className="border-b border-border-decor py-2 pr-2 text-left font-normal break-words hyphens-auto"
                >
                  {z.name}
                  {z.geschaetzt ? <span className="block text-sm text-muted">geschätzt</span> : null}
                  {z.hinweis ? (
                    <span className="block text-sm text-muted max-erweitert:sr-only">{z.hinweis}</span>
                  ) : null}
                </th>
                {plaetze.map((i) => (
                  <Wert key={i} z={z.zellen[i] as Zelle} bestText={z.bestText ?? 'bester Wert'} />
                ))}
              </tr>
            ))}
          </tbody>
        ))}
      </table>
      {ansicht.gruppen.length === 0 ? (
        <p className="mt-3">Diese Angebote unterscheiden sich in keiner Zeile.</p>
      ) : null}
    </>
  );
}

function Kopf({ s }: { s: Spalte }) {
  const params = { spielId: SPIEL_ID, angebotId: s.id } as { spielId: string };
  return (
    <th scope="col" className="px-2 py-2 text-left font-normal">
      <Link to="/spiel/$spielId/markt/$angebotId" params={params} className={`${textLink} font-semibold`}>
        {s.titel}
      </Link>
      <span className="block text-muted">{s.region}</span>
      {s.aktiv ? null : <span className="block font-medium">nicht mehr zu haben</span>}
    </th>
  );
}

function Wege({ s, onEntferne }: { s: Spalte; onEntferne: ((id: string) => void) | null }) {
  return (
    <td className="px-2 pb-2">
      <Link
        to="/rechner/kalkulator"
        search={{ spiel: SPIEL_ID, angebot: s.id } as never}
        className={`${textLink} flex min-h-11 w-fit items-center`}
        aria-label={`Im Kalkulator rechnen: ${s.titel}, ${s.region}`}
      >
        Kalkulator
      </Link>
      {onEntferne ? (
        <button
          type="button"
          className={`${knopfUmriss} text-sm`}
          aria-label={`Aus dem Vergleich nehmen: ${s.titel}, ${s.region}`}
          onClick={() => onEntferne(s.id)}
        >
          Entfernen
        </button>
      ) : null}
    </td>
  );
}

function Wert({ z, bestText }: { z: Zelle; bestText: string }) {
  return (
    <td className={`border-b border-border-decor px-2 py-2 ${z.best ? 'font-semibold' : ''}`}>
      <span className={z.minus ? 'text-critical' : ''}>{z.text}</span>
      {z.best ? (
        <span
          className={`flex items-center gap-1 text-sm font-normal ${z.minus ? 'text-muted' : 'text-positive'}`}
        >
          {z.minus ? null : <Check aria-hidden size={14} strokeWidth={2.25} />}
          {bestText}
        </span>
      ) : null}
    </td>
  );
}

function Leer({ anzahl }: { anzahl: number }) {
  return (
    <div className="mt-4 rounded-blatt border border-dashed border-border-control p-6">
      <p className="m-0 text-lg font-medium">
        {anzahl === 1 ? 'Es fehlt ein zweites Angebot' : 'Noch nichts zu vergleichen'}
      </p>
      <p className="mt-1 mb-4 max-w-prose text-muted">
        Merke dir im Markt zwei bis {VERGLEICH_MAX === 4 ? 'vier' : VERGLEICH_MAX} Angebote mit dem Stern. Auf
        der Merkliste wählst du sie aus.
      </p>
      <div className="flex flex-wrap gap-3">
        <Link to="/spiel/$spielId/markt/merkliste" params={{ spielId: SPIEL_ID }} className={knopfUmriss}>
          Zur Merkliste
        </Link>
        <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfUmriss}>
          Zum Markt
        </Link>
      </div>
    </div>
  );
}
