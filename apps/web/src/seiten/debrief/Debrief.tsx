import { Link } from '@tanstack/react-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { FEHLER_TEXTE } from '../../spiel/texte.ts';
import { type JahresberichtSuche, neuestesAbschlussJahr } from '../berichte/ansicht.ts';
import { Kernzahlen } from '../berichte/Kernzahlen.tsx';
import { KARTEN_TITEL } from '../berichte/texte.ts';
import { VermoegensWasserfall } from '../berichte/VermoegensWasserfall.tsx';
import { Schlusspunkt } from '../cockpit/Schlusspunkt.tsx';
import { FehlerZeile } from '../instandhaltung/befehlMitFehler.tsx';
import { debriefAnsicht } from './ansicht.ts';
import { KarteGeplant, KartePassiert, KarteRaster } from './Karten.tsx';
import { KarteVorsatz } from './KarteVorsatz.tsx';
import { SchattenKarten } from './Schattenrechnung.tsx';

type Ende = null | 'pausiert' | 'uebersprungen' | 'gespeichert';

function Leer() {
  return (
    <div className="rounded-blatt border border-dashed border-border-control p-6">
      <p className="m-0 text-lg font-medium">Noch kein Rückblick</p>
      <p className="mt-1 mb-3 max-w-prose text-muted">
        Der Rückblick steht ab Januar bereit, wenn ein Jahr zu Ende ist. Er dauert drei bis fünf Minuten und
        lässt sich jederzeit überspringen oder später fortsetzen.
      </p>
      <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
        Zum Cockpit
      </Link>
    </div>
  );
}

const ENDE_TEXT: Record<Exclude<Ende, null>, { titel: string; text: string }> = {
  pausiert: {
    titel: 'Dein Rückblick wartet auf dich',
    text: 'Du kannst ihn im Jahresabschluss an derselben Stelle fortsetzen.',
  },
  uebersprungen: {
    titel: 'Rückblick übersprungen',
    text: 'Das ist in Ordnung. Du findest ihn im Jahresabschluss und im Jahresbericht jederzeit wieder.',
  },
  gespeichert: {
    titel: 'Vorsatz gespeichert',
    text: 'Er steht im nächsten Rückblick auf der Karte „Was war geplant?“.',
  },
};

/**
 * Debrief (S-36): fünf Karten nach dem After Action Review, immer überspringbar und fortsetzbar. Beim Kartenwechsel springt der
 * Fokus auf die Überschrift der neuen Karte. Keine Gesamtpunktzahl, keine Schuldzuweisung.
 */
export function Debrief({ suche }: { suche: JahresberichtSuche }) {
  const { stand, ladezustand } = useSpiel();
  const jahr = suche.jahr ?? (stand ? neuestesAbschlussJahr(stand) : null);
  const a = useMemo(() => (stand && jahr !== null ? debriefAnsicht(stand, jahr) : null), [stand, jahr]);
  const [pos, setPos] = useState<number | null>(null);
  const [ende, setEnde] = useState<Ende>(null);
  const [erkl, setErkl] = useState<string | null>(null);
  const titel = useRef<HTMLHeadingElement>(null);
  const bewegt = useRef(false);
  const befehl = useBefehl();
  const [fehler, setFehler] = useState('');

  const position = Math.min(pos ?? a?.startPosition ?? 0, (a?.karten.length ?? 1) - 1);
  useEffect(() => {
    if (bewegt.current) titel.current?.focus();
  }, [position, ende]);

  if (!stand || !a || jahr === null) {
    return (
      <div className="max-w-3xl">
        <h1 className="mt-0 mb-1 text-3xl">Rückblick</h1>
        {!stand && ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <Leer />
        )}
      </div>
    );
  }

  const karte = a.karten[position] ?? 0;
  const letzte = position === a.karten.length - 1;
  const gehe = (p: number) => {
    bewegt.current = true;
    setPos(p);
  };
  const beenden = (daten: Parameters<typeof befehl>[0], ok: Exclude<Ende, null>) => {
    const r = befehl(daten);
    if (r.ok) {
      bewegt.current = true;
      setFehler('');
      setEnde(ok);
    } else {
      setFehler(FEHLER_TEXTE[r.fehler.code]);
    }
  };

  if (ende) {
    return (
      <div className="max-w-3xl">
        <h1 ref={titel} tabIndex={-1} className="mt-0 mb-2 scroll-mt-20 text-3xl outline-none">
          {ENDE_TEXT[ende].titel}
        </h1>
        <p className="mt-0 mb-4 max-w-prose text-lg">{ENDE_TEXT[ende].text}</p>
        {ende !== 'pausiert' && stand ? <Schlusspunkt stand={stand} /> : null}
        <div className="flex flex-wrap gap-3">
          <Link
            to="/spiel/$spielId/jahresabschluss"
            params={{ spielId: SPIEL_ID }}
            search={{ jahr } as never}
            className={knopfPrimaer}
          >
            Zum Jahresabschluss
          </Link>
          <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={knopfUmriss}>
            Zum Cockpit
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[880px]">
      <h1 ref={titel} tabIndex={-1} className="mt-0 mb-1 scroll-mt-20 text-3xl outline-none">
        {KARTEN_TITEL[karte]}
      </h1>
      <p className="mt-0 mb-4 text-sm text-muted">
        Rückblick {a.jahr}, Karte {position + 1} von {a.karten.length}
      </p>
      <section aria-label={KARTEN_TITEL[karte]} className="mb-6 min-h-48">
        {karte === 0 ? (
          <div className="grid gap-8">
            <VermoegensWasserfall
              titel="Vom Anfangs- zum Endvermögen"
              zeilen={a.bericht.wasserfall}
              beschreibung={a.bericht.beschreibung}
            />
            <Kernzahlen zeilen={a.bericht.kennzahlen} onErklaerung={setErkl} />
            <p className="m-0 text-sm">
              <Link
                to="/spiel/$spielId/jahresbericht"
                params={{ spielId: SPIEL_ID }}
                search={{ jahr: a.jahr } as never}
                className={textLinkZiel}
              >
                Den ganzen Jahresbericht lesen
              </Link>
              {', '}
              <Link
                to="/spiel/$spielId/debrief/archiv"
                params={{ spielId: SPIEL_ID }}
                className={textLinkZiel}
              >
                frühere Rückblicke und Notizen im Archiv
              </Link>
            </p>
          </div>
        ) : null}
        {karte === 1 ? <KarteGeplant g={a.geplant} jahr={a.jahr} /> : null}
        {karte === 2 ? <KartePassiert chronik={a.chronik} /> : null}
        {karte === 3 ? (
          <>
            <KarteRaster raster={a.bericht.raster} />
            <SchattenKarten liste={a.schatten} />
          </>
        ) : null}
        {karte === 4 ? (
          <KarteVorsatz
            a={a}
            fehler={fehler}
            onSpeichern={(vorsatz) =>
              beenden({ typ: 'vorsatzSpeichern', jahr: a.jahr, vorsatz }, 'gespeichert')
            }
          />
        ) : null}
      </section>
      <FehlerZeile fehler={karte === 4 ? '' : fehler} />
      <div className="flex flex-wrap items-center gap-3 border-t border-border-decor pt-4">
        {position > 0 ? (
          <button type="button" className={knopfUmriss} onClick={() => gehe(position - 1)}>
            Zurück
          </button>
        ) : null}
        {!letzte ? (
          <button type="button" className={knopfPrimaer} onClick={() => gehe(position + 1)}>
            Nächste Karte
          </button>
        ) : null}
        <span className="grow" />
        <button
          type="button"
          className={knopfUmriss}
          onClick={() => beenden({ typ: 'debriefPausieren', jahr: a.jahr, karte }, 'pausiert')}
        >
          Später fortsetzen
        </button>
        <button
          type="button"
          className={knopfUmriss}
          onClick={() => beenden({ typ: 'debriefUeberspringen', jahr: a.jahr }, 'uebersprungen')}
        >
          Rückblick überspringen
        </button>
      </div>
      <ErklaerKarte kennzahlen={a.bericht.kennzahlenRecord} start={erkl} onClose={() => setErkl(null)} />
    </div>
  );
}
