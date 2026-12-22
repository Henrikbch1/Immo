import { type Rolle, type Spielstand, vergleich } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { useMemo, useState } from 'react';
import { Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { knopfUmriss } from '../../komponenten/knopf.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { objektName } from '../../spiel/namen.ts';
import { euro, FEHLER_TEXTE } from '../../spiel/texte.ts';
import { ROLLE_NAME, verwaltungAnsicht } from './ansicht.ts';
import { Vergleich } from './Vergleich.tsx';

/** Folgen in einem Satz; was sich nicht ändert, heißt „bleibt gleich“ statt „+0“. */
export function folgenText(apFreiDelta: number, kostenCent: number, fehlerDeltaBp: number): string {
  const zeit =
    apFreiDelta === 0
      ? 'Deine freien AP bleiben gleich'
      : `Du ${apFreiDelta > 0 ? 'gewinnst' : 'verlierst'} ${Math.abs(apFreiDelta)} AP im Monat`;
  const fehler =
    fehlerDeltaBp === 0
      ? 'die Fehlerrate je Abrechnungsposition bleibt gleich'
      : `die Fehlerrate je Abrechnungsposition ${fehlerDeltaBp < 0 ? 'sinkt' : 'steigt'} um ${formatZahl(Math.abs(fehlerDeltaBp) / 100, 1)} Prozentpunkte`;
  return `${zeit}, du zahlst ${euro(kostenCent, true)} im Monat, und ${fehler}.`;
}

/** Verwaltung selbst oder abgeben (O-04, K-17): Vergleich der Rollen, Beauftragen mit Folgenvorschau, Kündigen nach der Laufzeit. */
export function Delegation({ stand, objektId }: { stand: Spielstand; objektId: string }) {
  const befehl = useBefehl();
  const [rolle, setRolle] = useState<Rolle | null>(null);
  const [fehler, setFehler] = useState('');
  const [meldung, setMeldung] = useState('');
  const a = useMemo(() => verwaltungAnsicht(stand, objektId), [stand, objektId]);
  if (!a) return null;
  const v = rolle ? vergleich(stand, objektId, rolle) : null;
  const sende = (daten: Parameters<typeof befehl>[0], ok: string) => {
    const r = befehl(daten);
    if (r.ok) {
      setFehler('');
      setRolle(null);
      setMeldung(ok);
    } else setFehler(FEHLER_TEXTE[r.fehler.code]);
  };
  return (
    <section aria-labelledby="verwaltung-titel" className="mt-2 mb-10">
      <h2 id="verwaltung-titel" className="mt-0 mb-1 text-xl">
        Verwaltung: selbst oder abgeben
      </h2>
      <p className="mt-0 mb-2 max-w-prose text-muted">
        Du hast diesen Monat noch {a.apFrei} freie Aktionspunkte (AP). {a.hinweis}
      </p>
      <p role="status" aria-live="polite" className="mt-0 mb-2 min-h-6 text-sm">
        {meldung}
      </p>
      {a.vertrag ? (
        <p className="mt-0 mb-3 max-w-prose">
          Es arbeitet für dich: {a.vertrag.name}, seit {a.vertrag.seit}. Kündigen kannst du ab{' '}
          {a.vertrag.kuendbarAb}.{' '}
          {a.vertrag.kuendbar ? (
            <button
              type="button"
              className={knopfUmriss}
              onClick={() => sende({ typ: 'delegationKuendigen', objektId }, 'Verwaltung gekündigt.')}
            >
              Verwaltung kündigen
            </button>
          ) : null}
        </p>
      ) : null}
      {fehler && !rolle ? (
        <p role="alert" className="mt-0 mb-2 text-critical">
          Fehler: {fehler}
        </p>
      ) : null}
      <Vergleich
        zeilen={a.zeilen}
        vertragLaeuft={a.vertrag !== null}
        onWaehlen={(id) => setRolle(id as Rolle)}
      />
      <Entscheidungsdialog
        key={rolle ?? 'zu'}
        offen={rolle !== null}
        onSchliessen={() => setRolle(null)}
        titel={rolle ? `${ROLLE_NAME[rolle]} beauftragen` : 'Verwaltung beauftragen'}
        kopf={`${objektName(stand, objektId)}, Vertrag mit Mindestlaufzeit`}
        kontext={v ? folgenText(v.apFreiDelta, v.kostenMonatCent, v.fehlerrisikoDelta) : ''}
        optionen={
          rolle && v
            ? [
                {
                  id: rolle,
                  titel: ROLLE_NAME[rolle],
                  monatlich: euro(v.kostenMonatCent, true),
                  zeit: `${v.apFreiDelta >= 0 ? 'plus' : 'minus'} ${Math.abs(v.apFreiDelta)} AP im Monat (Spielmechanik)`,
                  risiko:
                    'Du gibst Kontrolle ab. Die Fehlerrate hängt von der Qualität des Dienstleisters ab.',
                  knopf: `${ROLLE_NAME[rolle]} beauftragen`,
                },
              ]
            : []
        }
        standardfolge="Alles bleibt bei dir."
        vorauswahl={rolle}
        onWaehlen={() =>
          rolle && sende({ typ: 'delegieren', objektId, rolle }, `${ROLLE_NAME[rolle]} beauftragt.`)
        }
        fehler={fehler || null}
      />
    </section>
  );
}
