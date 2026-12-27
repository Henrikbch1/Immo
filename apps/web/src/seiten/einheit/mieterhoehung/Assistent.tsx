import type { Spielstand, Welt } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';
import { knopfPrimaer, knopfUmriss, textLink } from '../../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../../shell/navigation.ts';
import { useBefehl } from '../../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../../spiel/texte.ts';
import { begrenzterBetrag, erhoehungMoeglich, erhoehungsAnsicht } from './ansicht.ts';
import { SchrittBetrag, SchrittGrenzen, SchrittVersand, SchrittWege } from './Schritte.tsx';

const SCHRITTE = ['Rechtsgrundlage', 'Grenzen', 'Betrag und Folgen', 'Versand'] as const;

/** S-22 Mieterhöhungs-Assistent: vier Schritte, der Schritt steht in der URL (Deep-Link, Zurück-Taste). */
export function Assistent({
  stand,
  welt,
  mvId,
  schritt,
  zurueckZu,
  zuSchritt,
}: {
  stand: Spielstand;
  welt: Welt;
  mvId: string;
  schritt: 1 | 2 | 3 | 4;
  zurueckZu: { objektId: string; einheitId: string };
  zuSchritt: (n: 1 | 2 | 3 | 4) => void;
}) {
  const a = erhoehungsAnsicht(stand, welt, mvId);
  const [eingabe, setEingabe] = useState('');
  const [fehler, setFehler] = useState('');
  const [vorgemerkt, setVorgemerkt] = useState(false);
  const befehl = useBefehl();
  const betrag = begrenzterBetrag(eingabe, a) ?? a.maximumCent ?? a.aktuelleMieteCent;
  const geht = erhoehungMoeglich(a);

  const vormerken = () => {
    const r = befehl({
      typ: 'mieterhoehungVormerken',
      mvId,
      betragCent: betrag,
      grundlage: a.weg ?? 'VERGLEICHSMIETE_558',
    });
    if (r.ok) setVorgemerkt(true);
    else setFehler(FEHLER_TEXTE[r.fehler.code]);
  };

  return (
    <section aria-labelledby="assistent-titel">
      <h2 id="assistent-titel" className="mt-0 mb-1 text-2xl">
        Mieterhöhung, Schritt {schritt} von 4: {SCHRITTE[schritt - 1]}
      </h2>
      {a.fruehestensText ? (
        <p className="mt-0 mb-3 font-medium">
          {a.fruehestensText}{' '}
          <Link
            to="/spiel/$spielId/kalender"
            params={{ spielId: SPIEL_ID }}
            search={{ art: 'MIETE' } as never}
            className={textLink}
          >
            Im Kalender ansehen
          </Link>
        </p>
      ) : null}
      {schritt === 1 ? <SchrittWege a={a} /> : null}
      {schritt === 2 ? <SchrittGrenzen a={a} /> : null}
      {schritt === 3 ? (
        <SchrittBetrag a={a} eingabe={eingabe} setEingabe={setEingabe} betrag={betrag} geht={geht} />
      ) : null}
      {schritt === 4 ? (
        <SchrittVersand a={a} betrag={betrag} geht={geht} vorgemerkt={vorgemerkt} onVormerken={vormerken} />
      ) : null}
      {fehler ? (
        <p role="alert" className="mt-2 mb-0 text-critical">
          ✕ {fehler}
        </p>
      ) : null}
      <div className="mt-5 flex flex-wrap gap-3">
        {schritt > 1 ? (
          <button type="button" className={knopfUmriss} onClick={() => zuSchritt((schritt - 1) as 1 | 2 | 3)}>
            Zurück
          </button>
        ) : (
          <Link
            to="/spiel/$spielId/bestand/$objektId/einheit/$einheitId"
            params={{ spielId: SPIEL_ID, ...zurueckZu }}
            className={knopfUmriss}
          >
            Abbrechen
          </Link>
        )}
        {schritt < 4 ? (
          <button
            type="button"
            className={knopfPrimaer}
            aria-disabled={schritt >= 2 && !geht}
            onClick={() => {
              if (schritt >= 2 && !geht) return;
              zuSchritt((schritt + 1) as 2 | 3 | 4);
            }}
          >
            Weiter: {SCHRITTE[schritt as 1 | 2 | 3]}
          </button>
        ) : null}
      </div>
      <p className="mt-6 mb-0 text-sm text-muted">Vereinfachte Spielregel, keine Rechtsberatung.</p>
      <p className="mt-1 mb-0 text-sm">
        <Link to="/uebung/mieterhoehung" className={textLink}>
          Mieterhöhungen in der Akademie üben
        </Link>
      </p>
    </section>
  );
}
