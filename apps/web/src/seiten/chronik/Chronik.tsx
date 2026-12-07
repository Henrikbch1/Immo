import { Link, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import {
  CHRONIK_TYPEN,
  type ChronikEintrag,
  type ChronikSuche,
  chronikEintraege,
  filtereChronik,
  gruppiereNachMonat,
  lockerung,
  TYP_NAME,
} from './ansicht.ts';
import { ChronikDetail } from './ChronikDetail.tsx';
import { ChronikListe } from './ChronikListe.tsx';

const FELD = 'min-h-11 rounded-bedien border border-border-control bg-raised px-2';

/** Chronik (S-10): Entscheidungen, Ereignisse und Statuswechsel nach Monaten, mit Suche und Filtern. */
export function Chronik({ suche, objektFest }: { suche: ChronikSuche; objektFest?: string }) {
  const { stand, ladezustand } = useSpiel();
  const navigiere = useNavigate();
  const [gewaehlt, setGewaehlt] = useState<ChronikEintrag | null>(null);
  const filter: ChronikSuche = objektFest ? { ...suche, objekt: objektFest } : suche;
  const alle = useMemo(() => (stand ? chronikEintraege(stand) : []), [stand]);
  const treffer = useMemo(() => filtereChronik(alle, filter), [alle, filter]);
  const gruppen = useMemo(() => gruppiereNachMonat(treffer), [treffer]);
  const setze = (neu: ChronikSuche) =>
    void navigiere({ to: '/spiel/$spielId/chronik', params: { spielId: SPIEL_ID }, search: neu as never });

  return (
    <div className="max-w-6xl">
      {objektFest ? null : <h1 className="mt-0 mb-1 text-3xl">Chronik</h1>}
      {!stand ? (
        ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <Link to="/neu" className={knopfPrimaer}>
            Neues Spiel
          </Link>
        )
      ) : alle.length === 0 ? (
        <div className="rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch nichts passiert</p>
          <p className="mt-1 mb-0 max-w-prose text-muted">
            Hier steht, wann etwas passiert ist und was du entschieden hast: Käufe, Kredite, Einzüge, Auszüge,
            Sanierungen und jede Entscheidung. Sie füllt sich, sobald du spielst.
          </p>
        </div>
      ) : (
        <>
          {objektFest ? null : (
            <form
              aria-label="Chronik filtern"
              className="mb-4 flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const f = new FormData(e.currentTarget);
                const text = (k: string) => String(f.get(k) ?? '').trim();
                setze({
                  ...(text('typ') ? { typ: text('typ') as never } : {}),
                  ...(text('von') ? { von: Number(text('von')) } : {}),
                  ...(text('bis') ? { bis: Number(text('bis')) } : {}),
                  ...(text('suche') ? { suche: text('suche') } : {}),
                });
              }}
            >
              <label className="flex flex-col text-sm">
                Suche
                <input name="suche" type="search" defaultValue={suche.suche ?? ''} className={FELD} />
              </label>
              <label className="flex flex-col text-sm">
                Art
                <select name="typ" defaultValue={suche.typ ?? ''} className={FELD}>
                  <option value="">Alle</option>
                  {CHRONIK_TYPEN.map((t) => (
                    <option key={t} value={t}>
                      {TYP_NAME[t]}
                    </option>
                  ))}
                </select>
              </label>
              <label className="flex flex-col text-sm">
                Von Jahr
                <input
                  name="von"
                  inputMode="numeric"
                  defaultValue={suche.von ?? ''}
                  className={`${FELD} w-24`}
                />
              </label>
              <label className="flex flex-col text-sm">
                Bis Jahr
                <input
                  name="bis"
                  inputMode="numeric"
                  defaultValue={suche.bis ?? ''}
                  className={`${FELD} w-24`}
                />
              </label>
              <button type="submit" className={knopfPrimaer}>
                Filtern
              </button>
              <button type="button" className={knopfUmriss} onClick={() => setze({})}>
                Zurücksetzen
              </button>
            </form>
          )}
          {treffer.length === 0 ? (
            <div className="rounded-blatt border border-dashed border-border-control p-6">
              <p className="m-0 text-lg font-medium">Kein Eintrag passt</p>
              <p className="mt-1 mb-0 max-w-prose text-muted">
                {lockerung(alle, filter) ?? 'Probiere einen anderen Suchbegriff.'}
              </p>
            </div>
          ) : (
            <div className="grid gap-6 erweitert:grid-cols-[1fr_22rem]">
              <ChronikListe gruppen={gruppen} gewaehlt={gewaehlt?.id ?? null} onWaehlen={setGewaehlt} />
              <div className="erweitert:sticky erweitert:top-4 erweitert:self-start">
                <ChronikDetail eintrag={gewaehlt} />
              </div>
            </div>
          )}
          {objektFest ? (
            <p className="mt-4 mb-0">
              <Link
                to="/spiel/$spielId/chronik"
                params={{ spielId: SPIEL_ID }}
                search={{ objekt: objektFest } as never}
                className={textLinkZiel}
              >
                Ganze Chronik öffnen
              </Link>
            </p>
          ) : null}
        </>
      )}
    </div>
  );
}
