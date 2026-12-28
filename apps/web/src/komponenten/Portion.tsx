import { formatZahl } from '@immo/ui';
import { useRef, useState } from 'react';
import { knopfUmriss } from './knopf.ts';

/** Zeilen je Portion langer Listen (Markt, Einheiten, Kalender). Auf dem Handy sind das etwa acht Bildschirme. */
export const PORTION = 25;

/** Wie viele Einträge eine Liste gerade zeigt; `start` für die Rückkehr auf eine schon weiter geöffnete Liste. */
export function usePortion(gesamt: number, start: number = PORTION) {
  const [offen, setOffen] = useState(start);
  return { sichtbar: Math.min(offen, gesamt), mehr: () => setOffen((n) => Math.max(n, PORTION) + PORTION) };
}

/**
 * Ende einer Portion: wie viel zu sehen ist und ein Knopf für die nächste. Passt alles in eine Portion, steht hier nichts.
 * Nach der letzten Portion verschwindet der Knopf; der Fokus geht dann auf den Satz, statt verloren zu gehen.
 */
export function PortionsEnde({
  sichtbar,
  gesamt,
  was,
  onMehr,
}: {
  sichtbar: number;
  gesamt: number;
  /** Was gezählt wird, im Dativ Plural: „Angeboten“. */
  was: string;
  onMehr: () => void;
}) {
  const satz = useRef<HTMLParagraphElement>(null);
  if (gesamt <= PORTION) return null;
  const rest = gesamt - sichtbar;
  return (
    <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      {rest > 0 ? (
        <button
          type="button"
          className={knopfUmriss}
          onClick={() => {
            if (rest <= PORTION) satz.current?.focus();
            onMehr();
          }}
        >
          {rest <= PORTION ? `Restliche ${rest} anzeigen` : `Weitere ${PORTION} anzeigen`}
        </button>
      ) : null}
      <p ref={satz} tabIndex={-1} role="status" className="tabular m-0 text-sm text-muted outline-none">
        {rest > 0
          ? `${formatZahl(sichtbar)} von ${formatZahl(gesamt)} ${was} zu sehen.`
          : `Alle ${formatZahl(gesamt)} sind zu sehen.`}
      </p>
    </div>
  );
}
