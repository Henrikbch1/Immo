import { ereignisKatalogEintragVon, type Fehler, type Nachricht, type Spielstand } from '@immo/sim-core';
import { CircleCheck, CircleX } from 'lucide-react';
import { useId, useState } from 'react';
import { knopfPrimaer, knopfUmriss } from '../../komponenten/knopf.ts';
import { spielStore, useSpiel } from '../../spiel/app.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { AnnahmePruefschritt } from '../finanzierung/AnnahmePruefschritt.tsx';
import { entscheidungAnsicht } from '../finanzierung/entscheidungAnsicht.ts';
import { einzelKnopfText, optionBeschriftung } from './ansicht.ts';
import { Folgenvorschau } from './Folgenvorschau.tsx';

export function EntscheidungsOptionen({ n, stand }: { n: Nachricht; stand: Spielstand }) {
  const optionen = n.optionen ?? [];
  const [wahl, setWahl] = useState<string | null>(optionen.length === 1 ? (optionen[0] ?? null) : null);
  const [fehler, setFehler] = useState<Fehler | null>(null);
  const name = useId();
  const standardOption = ereignisKatalogEintragVon(weltDerApp(), n)?.frist.standardOption;

  if (n.status !== 'OFFEN') {
    return (
      <p className="mt-4 flex items-center gap-2 border-t border-border-decor pt-3">
        {n.status === 'ENTSCHIEDEN' ? (
          <>
            <CircleCheck aria-hidden size={18} className="text-positive" />
            Entschieden: {n.gewaehlt ? optionBeschriftung(weltDerApp(), n, n.gewaehlt) : ''}
          </>
        ) : (
          <>
            <CircleX aria-hidden size={18} className="text-critical" />
            Verpasst. Die Frist ist abgelaufen, ohne dass du entschieden hast.
          </>
        )}
      </p>
    );
  }

  // Ein Bankangebot nimmst du nur über den Prüfschritt an (AK-S17-5), nie mit einem Klick im Posteingang.
  if (n.code === 'BANK_ANTWORT' && optionen.includes('annehmen')) return <BankAngebot n={n} />;

  // Eine einzige Antwort ist keine Wahl: ein Knopf mit konkreter Handlung statt Radio und „Entscheiden“.
  const einzige = optionen.length === 1 ? (optionen[0] as string) : null;
  if (einzige !== null) {
    return (
      <div className="mt-4 max-w-prose border-t border-border-decor pt-3">
        <Folgenvorschau stand={stand} n={n} option={einzige} />
        <button
          type="button"
          className={knopfPrimaer}
          onClick={() =>
            setFehler(
              spielStore.fuehreAus({ typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: einzige }),
            )
          }
        >
          {einzelKnopfText(n, einzige, weltDerApp())}
        </button>
        {fehler ? (
          <p role="alert" className="mt-2 mb-0 text-sm text-critical">
            ✕ {FEHLER_TEXTE[fehler.code]}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <form
      className="mt-4 max-w-prose"
      onSubmit={(e) => {
        e.preventDefault();
        if (!wahl) {
          setFehler({ code: 'OPTION_UNBEKANNT', params: {} });
          return;
        }
        setFehler(spielStore.fuehreAus({ typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: wahl }));
      }}
    >
      <fieldset className="m-0 border-0 border-t border-border-decor p-0 pt-3">
        <legend className="float-left mb-2 w-full p-0 font-semibold">Deine Entscheidung</legend>
        <div className="clear-both grid gap-1">
          {optionen.map((o) => {
            const istStandard = o === standardOption;
            return (
              <label
                key={o}
                className="flex min-h-11 cursor-pointer items-start gap-3 rounded-bedien px-2 py-2 hover:bg-surface"
              >
                <input
                  type="radio"
                  name={name}
                  value={o}
                  checked={wahl === o}
                  onChange={() => {
                    setWahl(o);
                    setFehler(null);
                  }}
                  className="mt-1 size-4"
                />
                <span>
                  <span className="block font-medium">{optionBeschriftung(weltDerApp(), n, o)}</span>
                  {istStandard ? (
                    <span className="block text-sm text-muted">
                      Gilt, wenn du bis zur Frist nicht antwortest.
                    </span>
                  ) : null}
                  <Folgenvorschau stand={stand} n={n} option={o} />
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {fehler ? (
        <p role="alert" className="mt-2 mb-0 text-sm text-critical">
          ✕ {FEHLER_TEXTE[fehler.code]}
        </p>
      ) : null}
      <button type="submit" className={`${knopfPrimaer} mt-3`}>
        Entscheiden
      </button>
    </form>
  );
}

/** Bankangebot im Posteingang: Annehmen öffnet den Prüfschritt, Ablehnen wirkt sofort. */

function BankAngebot({ n }: { n: Nachricht }) {
  const { stand } = useSpiel();
  const [pruefen, setPruefen] = useState(false);
  const [fehler, setFehler] = useState<Fehler | null>(null);
  const dealId = String(n.params.dealId ?? '');
  const antragId = String(n.params.antragId ?? '');
  const karte = stand
    ? entscheidungAnsicht(stand, dealId).karten.find((k) => k.antragId === antragId)
    : undefined;
  return (
    <div className="mt-4 max-w-prose border-t border-border-decor pt-3">
      {karte?.zuSpaet ? <p className="mt-0 mb-3 font-medium">{karte.zuSpaet}</p> : null}
      <div className="flex flex-wrap gap-3">
        {karte?.annehmen ? (
          <button type="button" className={knopfPrimaer} onClick={() => setPruefen(true)}>
            Angebot prüfen und annehmen
          </button>
        ) : null}
        <button
          type="button"
          className={knopfUmriss}
          onClick={() =>
            setFehler(
              spielStore.fuehreAus({ typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: 'ablehnen' }),
            )
          }
        >
          Angebot ablehnen
        </button>
      </div>
      {fehler ? (
        <p role="alert" className="mt-2 mb-0 text-sm text-critical">
          ✕ {FEHLER_TEXTE[fehler.code]}
        </p>
      ) : null}
      {pruefen && stand ? (
        <AnnahmePruefschritt
          stand={stand}
          dealId={dealId}
          antragId={antragId}
          onSchliessen={() => setPruefen(false)}
        />
      ) : null}
    </div>
  );
}
