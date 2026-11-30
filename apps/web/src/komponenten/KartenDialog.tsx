import { X } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';

/**
 * Vollbild-Dialog für die große Karte. Natives `<dialog>` mit `showModal`: Escape schließt, der Fokus
 * bleibt im Dialog und kehrt beim Schließen zum Auslöser zurück.
 */
export function KartenDialog({
  offen,
  onSchliessen,
  titel,
  children,
}: {
  offen: boolean;
  onSchliessen: () => void;
  titel: string;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const ausloeser = useRef<Element | null>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (offen && !d.open) {
      ausloeser.current = document.activeElement;
      d.showModal();
    } else if (!offen && d.open) {
      d.close();
    }
  }, [offen]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="karten-dialog-titel"
      onClose={() => {
        onSchliessen();
        if (ausloeser.current instanceof HTMLElement) ausloeser.current.focus();
      }}
      className="m-auto h-[calc(100dvh-1rem)] max-h-none w-[calc(100vw-1rem)] max-w-none overflow-hidden rounded-blatt border border-border-control bg-raised p-0 text-fg backdrop:bg-black/60 open:flex open:flex-col"
    >
      {offen ? (
        <>
          <div className="flex items-center justify-between gap-3 border-b border-border-decor px-4 py-2">
            <h2 id="karten-dialog-titel" className="m-0 text-xl font-semibold">
              {titel}
            </h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="inline-flex min-h-11 items-center gap-2 rounded-bedien border border-border-control px-3 hover:bg-surface"
            >
              <X aria-hidden size={18} />
              Schließen
            </button>
          </div>
          {children}
        </>
      ) : null}
    </dialog>
  );
}
