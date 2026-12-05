import type { UnterlagenId } from '@immo/sim-core';
import { CircleCheck, CircleDashed, CircleHelp } from 'lucide-react';
import { UNTERLAGEN_TEXT, type UnterlageZeile } from './ansicht.ts';

const STATUS_TEXT = { VORHANDEN: 'liegt vor', FEHLT: 'fehlt', AUS_PRUEFUNG: 'angefordert' } as const;

/** Schritt 3 (S-17): Checkliste. Fehlendes führt zur Rückfrage der Bank, nicht zur Sperre. */
export function SchrittUnterlagen({
  zeilen,
  gewaehlt,
  onUmschalten,
}: {
  zeilen: UnterlageZeile[];
  gewaehlt: readonly UnterlagenId[];
  onUmschalten: (id: UnterlagenId) => void;
}) {
  return (
    <div>
      <p className="mt-0 text-muted">
        Fehlt eine Unterlage, fragt die Bank nach und die Antwort verzögert sich um etwa einen Monat. Eine
        Sperre gibt es nicht.
      </p>
      <ul className="m-0 list-none p-0">
        {zeilen.map((u) => {
          const Icon =
            u.status === 'VORHANDEN' ? CircleCheck : u.status === 'AUS_PRUEFUNG' ? CircleHelp : CircleDashed;
          return (
            <li key={u.id} className="flex flex-wrap items-center gap-3 border-b border-border-decor py-2">
              {u.persoenlich ? (
                <label className="flex min-h-11 flex-1 items-center gap-3">
                  <input
                    type="checkbox"
                    checked={gewaehlt.includes(u.id)}
                    onChange={() => onUmschalten(u.id)}
                    className="size-5"
                  />
                  <span className="font-medium">{UNTERLAGEN_TEXT[u.id]}</span>
                </label>
              ) : (
                <span className="flex-1 font-medium">{UNTERLAGEN_TEXT[u.id]}</span>
              )}
              <span className="flex items-center gap-2 text-sm">
                <Icon aria-hidden size={18} strokeWidth={1.75} />
                {STATUS_TEXT[u.status]}
              </span>
              <span className="basis-full text-sm text-muted">{u.hinweis}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
