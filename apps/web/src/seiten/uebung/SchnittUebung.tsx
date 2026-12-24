import { LEKTION_TITEL } from '@immo/content';
import { uebungspaar } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { knopfPrimaer, textLinkZiel } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { neuerSeed } from '../../spiel/store.ts';
import { meldeUebung, uebungSpeicher } from '../../uebung/fortschritt.ts';
import { Vergleich } from '../lektion/Planschritte.tsx';
import { erklaerungZumPaar, uebungStand } from './ansicht.ts';

/**
 * Übung „Schnitt erkennen“: Runde für Runde zwei erzeugte Wohnungen mit gleicher Fläche. Welche besser geschnitten ist, misst der
 * Rechenkern an der Zeichnung, dieselbe Bewertung wie im Exposé.
 */
export function SchnittUebung() {
  useSeitentitel('Schnitt erkennen, Übung');
  const [seed] = useState(neuerSeed);
  const [runde, setRunde] = useState(1);
  const [fertig, setFertig] = useState(false);
  const { letzte } = uebungSpeicher.use();
  const titel = useRef<HTMLHeadingElement>(null);
  const paar = useMemo(() => uebungspaar(seed, runde), [seed, runde]);
  const [besser, schwaecher] = paar.besser === 'A' ? [paar.a, paar.b] : [paar.b, paar.a];

  useEffect(() => {
    if (runde > 1) titel.current?.focus();
  }, [runde]);

  return (
    <div className="max-w-4xl">
      <nav aria-label="Brotkrume" className="mb-2 text-sm">
        <Link to="/akademie" className={textLinkZiel}>
          Akademie
        </Link>
      </nav>
      <h1 className="mt-0 mb-1 text-3xl">Schnitt erkennen</h1>
      <p className="mt-0 max-w-prose text-lg text-muted">
        Achte auf Wege, Form der Zimmer, Flur und Licht. Wie das geht, zeigt die Lektion{' '}
        <Link to="/lektion/$id" params={{ id: 'l24' }} className="text-primary underline hover:no-underline">
          {LEKTION_TITEL.l24}
        </Link>
        .
      </p>
      <p aria-live="polite" className="mt-2 mb-0 min-h-6">
        {uebungStand(letzte)}
      </p>

      <section aria-labelledby="paar-titel" className="mt-4 border-t border-border-decor pt-4">
        <h2 id="paar-titel" ref={titel} tabIndex={-1} className="mt-0 mb-2 text-xl">
          Paar {runde}: {paar.flaecheM2x100 / 100}&nbsp;m², Baujahr {paar.baujahr}
        </h2>
        <Vergleich
          key={runde}
          frage="Welche Wohnung ist besser geschnitten?"
          a={paar.a}
          b={paar.b}
          richtig={paar.besser}
          erklaerung={erklaerungZumPaar(besser.schnitt, schwaecher.schnitt)}
          onBeantwortet={(richtig) => {
            meldeUebung(richtig);
            setFertig(true);
          }}
        />
        {fertig ? (
          <button
            type="button"
            className={`${knopfPrimaer} mt-4`}
            onClick={() => {
              setFertig(false);
              setRunde((n) => n + 1);
            }}
          >
            Nächstes Paar
          </button>
        ) : null}
      </section>
      <p className="mt-6 max-w-prose text-sm text-muted">
        Alle Wohnungen sind erfunden und werden auf deinem Gerät gezeichnet. Die Bewertung folgt Faustregeln
        und ist geschätzt.
      </p>
    </div>
  );
}
