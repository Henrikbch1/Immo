import { X } from 'lucide-react';
import { type ReactNode, useEffect, useId, useRef } from 'react';

/**
 * Entscheidungsdialog (O-04, 03 §O-04): modal, Kopf, Inhalt, Fuß mit Knöpfen. Auf dem Handy eine Vollseite, ab
 * „mittel“ ein Blatt mit höchstens 880 px. Natives `<dialog>` mit `showModal`: Fokus hinein, Fokusfalle, Escape
 * schließt, der Fokus kehrt zum Auslöser zurück. Base UI ist im Workspace nicht eingerichtet; das native Element
 * liefert dieselben Eigenschaften ohne Abhängigkeit (wie `ErklaerKarte` und `KartenDialog`).
 * Der Inhalt wird nur gerendert, solange der Dialog offen ist.
 */
export function Dialog({
  offen,
  onSchliessen,
  titel,
  children,
  fuss,
}: {
  offen: boolean;
  onSchliessen: () => void;
  titel: string;
  children: ReactNode;
  /** Knöpfe und Grund für einen deaktivierten Primärknopf. */
  fuss?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const ausloeser = useRef<Element | null>(null);
  const titelId = useId();

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (offen && !d.open) {
      ausloeser.current = document.activeElement;
      d.showModal();
      // Ein Element mit `data-startfokus` bekommt den Fokus statt des ersten Knopfs (Prüfschritt O-05).
      d.querySelector<HTMLElement>('[data-startfokus]')?.focus();
    } else if (!offen && d.open) {
      d.close();
    }
  }, [offen]);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titelId}
      onClose={() => {
        onSchliessen();
        if (ausloeser.current instanceof HTMLElement) ausloeser.current.focus();
      }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none overflow-hidden border border-border-decor bg-raised p-0 text-fg backdrop:bg-fg/40 open:flex open:flex-col mittel:m-auto mittel:h-fit mittel:max-h-[85vh] mittel:max-w-[880px] mittel:rounded-blatt mittel:shadow-schwebend"
    >
      {offen ? (
        <>
          <div className="flex items-start justify-between gap-3 border-b border-border-decor px-5 py-3">
            <h2 id={titelId} className="m-0 text-xl font-semibold">
              {titel}
            </h2>
            <button
              type="button"
              onClick={() => ref.current?.close()}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-bedien border border-border-control px-3 hover:bg-surface"
            >
              <X aria-hidden size={18} />
              Schließen
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
          {fuss ? <div className="border-t border-border-decor bg-surface px-5 py-3">{fuss}</div> : null}
        </>
      ) : null}
    </dialog>
  );
}
