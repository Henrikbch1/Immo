import type { Spielstand } from '@immo/sim-core';
import { Link, useParams } from '@tanstack/react-router';
import { useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { knopfPrimaer, textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { objektName } from '../../spiel/namen.ts';
import { type WegAnsicht, wegAnsicht } from './ansicht.ts';
import { Hausgeld } from './Hausgeld.tsx';
import { Ruecklage } from './Ruecklage.tsx';
import { Versammlung } from './Versammlung.tsx';

/** Inhalt von S-25: Hausgeld mit Übersetzer, Rücklage, Wirtschaftsplan, Versammlung, Beschlüsse, Jahresabrechnungen. */
export function WegBereich({ stand, objektId }: { stand: Spielstand; objektId: string }) {
  const [meldung, setMeldung] = useState('');
  const [erklaerung, setErklaerung] = useState<string | null>(null);
  const a = wegAnsicht(stand, objektId);
  if (!a) return <WegLeer />;
  return (
    <div>
      <p role="status" aria-live="polite" className="mt-0 mb-2 min-h-6 text-sm">
        {meldung}
      </p>
      <Hausgeld a={a} onErklaeren={setErklaerung} />
      <Ruecklage a={a} onErklaeren={setErklaerung} />
      <Versammlung a={a} onFertig={setMeldung} />
      <Abrechnungen a={a} />
      <p className="mt-10 mb-0 max-w-prose">
        <Link
          to="/spiel/$spielId/bestand/$objektId/instandhaltung"
          params={{ spielId: SPIEL_ID, objektId: a.objektId } as never}
          className={textLinkZiel}
        >
          Bauteile, Maßnahmen und Versicherungen deiner Wohnung
        </Link>
      </p>
      <ErklaerKarte kennzahlen={a.kennzahlen} start={erklaerung} onClose={() => setErklaerung(null)} />
    </div>
  );
}

function Abrechnungen({ a }: { a: WegAnsicht }) {
  return (
    <section aria-labelledby="jahresabr-titel" className="mt-10">
      <h2 id="jahresabr-titel" className="mt-0 mb-1 text-xl">
        Jahresabrechnungen
      </h2>
      {a.abrechnungsJahre.length === 0 ? (
        <p className="m-0 max-w-prose text-muted">
          Die erste Jahresabrechnung der Gemeinschaft liegt im Dezember nach deinem Kauf vor.
        </p>
      ) : (
        <ul className="m-0 list-none p-0">
          {a.abrechnungsJahre.map((j) => (
            <li key={j}>
              <Link
                to="/spiel/$spielId/bestand/$objektId/abrechnung/$jahr"
                params={{ spielId: SPIEL_ID, objektId: a.objektId, jahr: String(j) } as never}
                className={textLinkZiel}
              >
                Abrechnung {j}: Gemeinschaft und Mieter
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Leerzustand: ohne Eigentumswohnung gibt es keine Gemeinschaft. */
export function WegLeer() {
  return (
    <div className="rounded-blatt border border-dashed border-border-control p-6">
      <p className="m-0 text-lg font-medium">Noch keine Gemeinschaft</p>
      <p className="mt-1 mb-0 max-w-prose text-muted">
        Der WEG-Bereich wird wichtig, sobald du eine Eigentumswohnung besitzt. Dann siehst du hier dein{' '}
        <Begriff id="hausgeld">Hausgeld</Begriff>, die <Begriff id="erhaltungsruecklage">Rücklage</Begriff>{' '}
        und die Beschlüsse der Eigentümerversammlung. Die Gemeinschaft entsteht mit dem{' '}
        <Begriff id="nutzen-lasten-wechsel">Übergang von Nutzen und Lasten</Begriff>.
      </p>
    </div>
  );
}

/** S-25 als eigene Seite, erreichbar aus dem Reiter „Kosten und Instandhaltung“. */
export function Weg() {
  const { objektId } = useParams({ strict: false }) as { objektId: string };
  const { stand, ladezustand } = useSpiel();
  return (
    <div className="max-w-5xl">
      <p className="mt-0 mb-1 text-sm">
        <ObjektLink objektId={objektId} reiter="kosten" className={textLinkZiel}>
          {stand ? objektName(stand, objektId) : 'Objekt'}
        </ObjektLink>
      </p>
      <h1 className="mt-0 mb-3 text-3xl wrap-anywhere">Eigentümergemeinschaft</h1>
      {stand ? (
        <WegBereich stand={stand} objektId={objektId} />
      ) : ladezustand === 'laedt' ? (
        <p className="text-muted">Dein Spielstand wird geladen.</p>
      ) : (
        <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
          Zum Bestand
        </Link>
      )}
    </div>
  );
}
