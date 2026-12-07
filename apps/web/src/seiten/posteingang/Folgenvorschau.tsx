import type { Nachricht, Spielstand } from '@immo/sim-core';
import { memo } from 'react';
import { euro } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { folgeAnsicht, optionFolge } from './ansicht.ts';

/**
 * Folge einer Antwort vor der Wahl (K-17, O-04): was passiert, was es kostet, ob das Ergebnis unsicher ist und ob du es bis
 * „Weiter“ zurücknehmen kannst. Katalog-Ereignisse nennen die Erwartung als Liste; ältere Nachrichten haben einen Satz.
 * Nichts davon steht nur in einer Farbe: Unsicheres und Unmögliches sind Sätze.
 */
export const Folgenvorschau = memo(function Folgenvorschau({
  stand,
  n,
  option,
}: {
  stand: Spielstand;
  n: Nachricht;
  option: string;
}) {
  const welt = weltDerApp();
  const f = folgeAnsicht(stand, welt, n, option);
  if (!f) {
    const text = optionFolge(stand, welt, n, option);
    return text ? <span className="mb-2 block text-sm text-muted">{text}</span> : null;
  }
  return (
    <span className="mb-2 block text-sm text-muted">
      {f.gehtNicht ? <span className="block text-critical">Geht im Moment nicht. {f.gehtNicht}</span> : null}
      {f.erwartung.length > 0 ? (
        <ul className="m-0 list-none p-0">
          {f.erwartung.map((zeile) => (
            <li key={zeile}>{zeile}</li>
          ))}
        </ul>
      ) : null}
      {f.deckung ? (
        <span className="block">
          Nach deinem Stand: {f.deckung.text}
          {f.deckung.leistungCent > 0 ? ` Erwartete Leistung ${euro(f.deckung.leistungCent, true)}.` : ''}
        </span>
      ) : null}
      {f.spanne ? (
        <span className="block">Wie es ausgeht, ist unsicher. Die Folge kann abweichen.</span>
      ) : null}
      {f.kostenCent !== null ? (
        <span className="block">Kostet sofort {euro(f.kostenCent, true)}.</span>
      ) : null}
      {f.rueckgaengig ? <span className="block">Bis „Weiter“ kannst du es zurücknehmen.</span> : null}
    </span>
  );
});
