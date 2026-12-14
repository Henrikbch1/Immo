import { checkpointsVon, rueckblickAuf } from '@immo/sim-core';
import { useState } from 'react';
import {
  anlassText,
  type CheckpointZeile,
  checkpointZeilen,
  zeigeCheckpoints,
} from '../lernpfad/checkpoints.ts';
import { spielStore, useSpiel } from '../spiel/app.ts';
import { euro, monatLang } from '../spiel/texte.ts';
import { Dialog } from './Dialog.tsx';
import { knopfPrimaer, knopfUmriss } from './knopf.ts';

/**
 * Checkpoints des laufenden Spiels (03 S-03 und O-08, nur Lernmodus): je Entscheidungspunkt ein Knopf mit Ziel und Datum.
 * Das Zurückspringen fragt vorher nach und nennt, was verworfen wird; der verworfene Lauf bleibt als Rückblick.
 */
export function CheckpointListe({ max, ueberschriftId }: { max?: number; ueberschriftId: string }) {
  const { stand, keyframes, rueckblicke } = useSpiel();
  const [frage, setFrage] = useState<CheckpointZeile | null>(null);
  const [meldung, setMeldung] = useState('');
  if (!stand || !zeigeCheckpoints(stand)) return null;
  const zeilen = checkpointZeilen(keyframes).slice(0, max);
  const ziel = frage ? checkpointsVon(keyframes)[frage.nr] : undefined;
  const verworfen = stand && ziel ? rueckblickAuf(stand, ziel) : null;
  const anzahl = verworfen ? Object.values(verworfen.befehle).reduce((a, b) => a + b, 0) : 0;

  return (
    <section aria-labelledby={ueberschriftId} className="mb-8">
      <h2 id={ueberschriftId} className="mt-0 mb-1 text-xl">
        Checkpoints dieses Spiels
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        Im Lernmodus legt das Spiel vor jeder unumkehrbaren Entscheidung und zu Jahresbeginn einen Stand ab.
        Du kannst dorthin zurück, mit denselben Zahlen und demselben Zufall wie damals.
      </p>
      {meldung ? (
        <p role="status" className="mb-3 max-w-prose font-medium">
          {meldung}
        </p>
      ) : null}
      {zeilen.length === 0 ? (
        <p className="m-0 text-muted">
          Noch kein Checkpoint. Der erste entsteht vor deiner ersten unumkehrbaren Entscheidung.
        </p>
      ) : (
        <ul className="m-0 list-none border-t border-border-decor p-0">
          {zeilen.map((z) => (
            <li
              key={z.nr}
              className="flex flex-wrap items-center justify-between gap-3 border-b border-border-decor py-3"
            >
              <span>
                <span className="block font-medium">
                  {monatLang(z.monat)}, {z.anlass}
                </span>
                {z.objekt ? <span className="block text-sm text-muted">{z.objekt}</span> : null}
              </span>
              <button type="button" className={knopfUmriss} onClick={() => setFrage(z)}>
                {z.knopf}
              </button>
            </li>
          ))}
        </ul>
      )}
      {rueckblicke.length > 0 ? (
        <div className="mt-4">
          <h3 className="mt-0 mb-1 text-lg">Verworfene Läufe</h3>
          <ul className="m-0 list-none p-0 text-sm">
            {rueckblicke
              .map((r, i) => ({ r, nr: i }))
              .reverse()
              .map(({ r, nr }) => (
                // Die Liste wächst nur hinten; die laufende Nummer ist eindeutig und stabil.
                <li key={nr} className="py-1">
                  Zurück in den {monatLang(r.zielMonat)} ({anlassText(r.anlass)}), gespielt bis{' '}
                  {monatLang(r.verworfenBisMonat)}, Konto dann {euro(r.kontoCent, true)},{' '}
                  {Object.values(r.befehle).reduce((a, b) => a + b, 0)} Befehle.
                </li>
              ))}
          </ul>
        </div>
      ) : null}
      <Dialog
        offen={frage !== null}
        onSchliessen={() => setFrage(null)}
        titel={frage ? frage.knopf : ''}
        fuss={
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={knopfPrimaer}
              onClick={() => {
                if (!frage) return;
                const f = frage;
                setFrage(null);
                if (spielStore.zurueckZuCheckpoint(f.nr))
                  setMeldung(
                    `Du bist zurück im ${monatLang(f.monat)}, ${f.anlass}. Dein Rückblick ist gespeichert.`,
                  );
                else setMeldung('Dieser Checkpoint ist nicht mehr da.');
              }}
            >
              Zurück zum Entscheidungspunkt
            </button>
            <button type="button" className={knopfUmriss} onClick={() => setFrage(null)}>
              Abbrechen
            </button>
          </div>
        }
      >
        {frage && verworfen ? (
          <p className="m-0 max-w-prose">
            Du gehst zurück in den {monatLang(frage.monat)}, {frage.anlass}. Dein Spiel ist danach genau so
            wie damals. Was du seit damals getan hast ({anzahl === 1 ? '1 Befehl' : `${anzahl} Befehle`} bis{' '}
            {monatLang(verworfen.verworfenBisMonat)}), wird verworfen und bleibt als Rückblick erhalten.
            Tagebuch und Analyse gehen nicht verloren.
          </p>
        ) : null}
      </Dialog>
    </section>
  );
}
