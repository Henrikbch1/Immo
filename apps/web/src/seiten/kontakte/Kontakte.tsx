import type { Spielstand } from '@immo/sim-core';
import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { type KontaktZeile, kontakteAnsicht, spielregeln } from './ansicht.ts';
import { KontaktEintrag } from './KontaktEintrag.tsx';

/** Kontakte (02 §2.7): dein Adressbuch mit Maklern, Bankberatern und Handwerkern. */
export function Kontakte() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Kontakte" laedt={ladezustand === 'laedt'} />;
  return <KontakteMitSpiel stand={stand} />;
}

function KontakteMitSpiel({ stand }: { stand: Spielstand }) {
  const welt = weltDerApp();
  const befehl = useBefehl();
  const id = useId();
  const [region, setRegion] = useState(stand.spieler.regionId);
  const [meldung, setMeldung] = useState('');
  const [fehler, setFehler] = useState('');
  const seite = useRef<HTMLDivElement>(null);
  const fokus = useRef<string | null>(null);
  const a = useMemo(() => kontakteAnsicht(stand, welt, region), [stand, welt, region]);

  // Ein neuer Kontakt wandert nach oben ins Adressbuch; der Fokus geht mit, statt mit dem alten Knopf zu verschwinden.
  useEffect(() => {
    const ziel = fokus.current;
    if (!ziel) return;
    fokus.current = null;
    seite.current?.querySelector<HTMLElement>(`[data-kontakt="${ziel}"]`)?.focus();
  }, [a]);

  const treffen = (k: KontaktZeile) => {
    if (!k.bekannt) fokus.current = k.id;
    const r = befehl({ typ: 'netzwerkPflegen', kontaktId: k.id });
    if (r.ok) {
      setFehler('');
      setMeldung(k.bekannt ? `Du hast ${k.name} getroffen.` : `Du hast ${k.name} kennengelernt.`);
    } else {
      fokus.current = null;
      setFehler(FEHLER_TEXTE[r.fehler.code]);
    }
  };

  return (
    <div ref={seite} className="max-w-5xl">
      <h1 className="mt-0 mb-1 text-3xl">Kontakte</h1>
      <p className="mt-0 mb-1 max-w-prose text-muted">
        Wer dich kennt, ruft dich an, bevor ein Objekt im Portal steht. Makler und Bankberater nennen dir{' '}
        <Begriff id="off-market-angebot">Angebote ohne Inserat</Begriff>, Handwerker machen dir bessere
        Preise. Dafür brauchst du Zeit, etwas Geld und am Ende gemeinsame Geschäfte.
      </p>
      <p className="tabular mt-2 mb-0">
        Du hast diesen Monat noch {a.apFrei} freie {a.apFrei === 1 ? 'Aktionspunkt' : 'Aktionspunkte'}.
      </p>
      <p role="status" aria-live="polite" className="mt-1 mb-2 min-h-6 text-sm">
        {meldung}
      </p>
      {fehler ? (
        <p role="alert" className="mt-0 mb-2 text-critical">
          Fehler: {fehler}
        </p>
      ) : null}

      <section aria-labelledby={`${id}-deine`}>
        <h2 id={`${id}-deine`} className="mt-0 mb-2 text-xl">
          Dein Adressbuch
        </h2>
        {a.bekannte.length === 0 ? (
          <div className="max-w-prose rounded-blatt border border-dashed border-border-control p-4">
            <p className="m-0 font-medium">Noch steht hier niemand</p>
            <p className="mt-1 mb-0 text-muted">
              Fang mit dem Makler der Region an, in der du kaufen willst. Bis zu seinem ersten Hinweis
              vergehen einige Monate. Ein Handwerker lohnt sich, sobald du dort ein Objekt hast.
            </p>
          </div>
        ) : (
          <ul className="m-0 list-none border-b border-border-decor p-0">
            {a.bekannte.map((k) => (
              <KontaktEintrag key={k.id} k={k} onTreffen={treffen} />
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby={`${id}-neue`} className="mt-10">
        <h2 id={`${id}-neue`} className="mt-0 mb-2 text-xl">
          Kennenlernen
        </h2>
        <div className="mb-4 max-w-xs">
          <label htmlFor={`${id}-region`} className="block text-sm font-medium">
            Region für Makler und Handwerker
          </label>
          <select
            id={`${id}-region`}
            className="mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-3"
            value={region}
            onChange={(e) => setRegion(e.target.value)}
          >
            {welt.regionen.map((r) => (
              <option key={r.id} value={r.id}>
                {r.name}
              </option>
            ))}
          </select>
        </div>
        {a.neue.length === 0 ? (
          <p className="text-muted">In dieser Region und bei den Banken kennst du schon alle.</p>
        ) : (
          <ul className="m-0 list-none border-b border-border-decor p-0">
            {a.neue.map((k) => (
              <KontaktEintrag key={k.id} k={k} onTreffen={treffen} />
            ))}
          </ul>
        )}
      </section>

      <details className="mt-8 max-w-prose">
        <summary className="min-h-11 cursor-pointer py-2 font-medium">
          So rechnet das Spiel mit Kontakten
        </summary>
        <ul className="mt-1 mb-0 space-y-2 pl-5">
          {spielregeln().map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </details>
    </div>
  );
}
