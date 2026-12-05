import type { Vorschau } from '@immo/sim-core';
import { TriangleAlert } from 'lucide-react';
import { type ReactNode, useId } from 'react';
import { Dialog } from './Dialog.tsx';
import { knopfPrimaer, knopfUmriss } from './knopf.ts';
import { VorherNachher } from './VorherNachher.tsx';

export interface OffenerPunkt {
  text: string;
  /** Link „Jetzt nachholen“ oder ähnlich; nie blockierend. */
  aktion?: ReactNode;
}

/**
 * Prüfschritt O-05 für teure oder unumkehrbare Aktionen: Titel als Frage, Zusammenfassung, Folgen, offene Punkte.
 * Der Standardfokus liegt auf „Zurück zur Bearbeitung“, Enter löst die Aktion nie aus (AK-O05-1). Kein Ja oder Nein,
 * keine Bestätigungs-Checkbox. Der Prüfschritt erscheint einmal pro Aktion (AK-O05-3).
 */
export function Pruefschritt({
  offen,
  onSchliessen,
  frage,
  zusammenfassung,
  vorschau,
  offenePunkte,
  aktionText,
  onBestaetigen,
  fehler,
  erwartung,
}: {
  offen: boolean;
  onSchliessen: () => void;
  frage: string;
  zusammenfassung: string[];
  vorschau?: Vorschau | null;
  offenePunkte: OffenerPunkt[];
  /** Konkreter Knopftext mit Betrag, z. B. „Kaufvertrag über 189.000 € beurkunden“. */
  aktionText: string;
  onBestaetigen: () => void;
  fehler?: string | null;
  /** Freiwillige Notiz, was du erwartest (Kauf-Review, Z8). Fehlt die Angabe, gibt es kein Feld. */
  erwartung?: { wert: string; onChange: (v: string) => void };
}) {
  const erwartungId = useId();
  return (
    <Dialog
      offen={offen}
      onSchliessen={onSchliessen}
      titel={frage}
      fuss={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <button type="button" data-startfokus className={knopfUmriss} onClick={onSchliessen}>
            Zurück zur Bearbeitung
          </button>
          <button type="button" className={knopfPrimaer} onClick={onBestaetigen}>
            {aktionText}
          </button>
        </div>
      }
    >
      <ul className="m-0 mb-4 list-none space-y-1 p-0">
        {zusammenfassung.map((z) => (
          <li key={z} className="tabular">
            {z}
          </li>
        ))}
      </ul>
      <section aria-labelledby="offene-punkte" className="mt-4">
        <h3 id="offene-punkte" className="mt-0 mb-1 text-base font-semibold">
          Offene Punkte
        </h3>
        {offenePunkte.length === 0 ? (
          <p className="m-0 text-muted">Die Prüfung hat keine offenen Punkte ergeben.</p>
        ) : (
          <ul className="m-0 list-none space-y-2 p-0">
            {offenePunkte.map((p) => (
              <li key={p.text} className="flex items-start gap-2">
                <TriangleAlert
                  aria-hidden
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-warning"
                />
                <span>
                  <span className="font-medium">Risiko:</span> {p.text} {p.aktion}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      {vorschau?.ok ? (
        <div className="mt-4">
          <VorherNachher vorschau={vorschau} />
        </div>
      ) : null}
      {erwartung ? (
        <div className="mt-4">
          <label htmlFor={erwartungId} className="block text-sm font-medium">
            Erwartung notieren (freiwillig)
          </label>
          <input
            id={erwartungId}
            type="text"
            value={erwartung.wert}
            onChange={(e) => erwartung.onChange(e.target.value)}
            placeholder="z. B. Die Wohnung bringt nach Zinsen 100 € im Monat."
            className="mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-3"
          />
        </div>
      ) : null}
      {fehler ? (
        <p role="alert" className="mt-4 mb-0 font-medium text-critical">
          {fehler}
        </p>
      ) : null}
    </Dialog>
  );
}
