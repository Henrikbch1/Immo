import type { ParameterStatus } from '@immo/sim-core';
import { X } from 'lucide-react';
import { useEffect, useRef } from 'react';

/** Inhalt der Erklär-Karte für einen Regionalwert: Aussage, Rechenweg, Herkunft. */
export interface Herkunft {
  titel: string;
  wert: string;
  aussage?: string;
  rechenweg?: readonly string[];
  status: ParameterStatus;
  quelle: string;
  stand: string;
  gueltig?: string;
  hinweis?: string;
}

const STATUS_TEXT: Readonly<Record<ParameterStatus, string>> = {
  BELEGT: 'belegt, aus der genannten Quelle übernommen',
  ABGELEITET: 'abgeleitet, aus belegten Werten berechnet',
  GESCHÄTZT: 'geschätzt, noch nicht an einer Primärquelle geprüft',
  DESIGN: 'Spielannahme',
};

/**
 * Erklär-Karte für Regionalwerte (O-01, einfache Form). Natives <dialog>: Fokus hinein und zurück zum
 * Auslöser, Esc schließt.
 */
export function HerkunftKarte({ herkunft, onClose }: { herkunft: Herkunft | null; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (herkunft && !d.open) d.showModal();
    else if (!herkunft && d.open) d.close();
  }, [herkunft]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="herkunft-titel"
      onClose={onClose}
      className="fixed inset-x-0 bottom-0 top-auto m-0 max-h-[85vh] w-full max-w-none overflow-y-auto rounded-t-blatt border border-border-decor bg-raised p-0 text-fg shadow-schwebend backdrop:bg-fg/30 mittel:inset-0 mittel:m-auto mittel:max-w-[440px] mittel:rounded-blatt"
    >
      {herkunft ? (
        <div className="p-5">
          <div className="flex items-start justify-between gap-3">
            <h2 id="herkunft-titel" className="m-0 text-lg font-semibold">
              {herkunft.titel}
            </h2>
            <button
              type="button"
              aria-label="Erklärung schließen"
              onClick={() => ref.current?.close()}
              className="-m-2 rounded-bedien p-2 text-muted hover:text-fg"
            >
              <X aria-hidden size={20} />
            </button>
          </div>
          <p className="tabular mt-2 mb-0 text-2xl font-semibold">{herkunft.wert}</p>
          {herkunft.aussage ? <p className="mt-2">{herkunft.aussage}</p> : null}
          {herkunft.rechenweg?.length ? (
            <>
              <h3 className="mt-4 mb-1 text-base font-semibold">Rechenweg</h3>
              <ol className="m-0 list-none p-0">
                {herkunft.rechenweg.map((s) => (
                  <li key={s} className="tabular border-b border-border-decor py-1 last:border-b-0">
                    {s}
                  </li>
                ))}
              </ol>
            </>
          ) : null}
          <h3 className="mt-4 mb-1 text-base font-semibold">Grundlage</h3>
          <dl className="m-0 grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-sm">
            <dt className="text-muted">Herkunft</dt>
            <dd className="m-0">{STATUS_TEXT[herkunft.status]}</dd>
            <dt className="text-muted">Quelle</dt>
            <dd className="m-0 break-words">{herkunft.quelle}</dd>
            <dt className="text-muted">Stand</dt>
            <dd className="m-0">{herkunft.stand}</dd>
            {herkunft.gueltig ? (
              <>
                <dt className="text-muted">Gültig</dt>
                <dd className="m-0">{herkunft.gueltig}</dd>
              </>
            ) : null}
          </dl>
          {herkunft.hinweis ? <p className="mb-0 text-sm text-muted">{herkunft.hinweis}</p> : null}
        </div>
      ) : null}
    </dialog>
  );
}
