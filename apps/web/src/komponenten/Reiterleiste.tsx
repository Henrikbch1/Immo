import { type ReactNode, useRef } from 'react';

/** Reiter nach APG: Pfeiltasten, Home und Ende wechseln, nur der aktive Reiter ist im Tab-Ablauf. */
export function Reiterleiste<T extends string>({
  label,
  reiter,
  aktiv,
  onWaehlen,
  idPrefix,
  children,
}: {
  label: string;
  reiter: ReadonlyArray<{ id: T; titel: string }>;
  aktiv: T;
  onWaehlen: (id: T) => void;
  idPrefix: string;
  children: ReactNode;
}) {
  const knoepfe = useRef<Array<HTMLButtonElement | null>>([]);
  const taste = (e: React.KeyboardEvent, i: number) => {
    const n = reiter.length;
    const ziel =
      e.key === 'ArrowRight'
        ? (i + 1) % n
        : e.key === 'ArrowLeft'
          ? (i + n - 1) % n
          : e.key === 'Home'
            ? 0
            : e.key === 'End'
              ? n - 1
              : null;
    if (ziel === null) return;
    e.preventDefault();
    knoepfe.current[ziel]?.focus();
    onWaehlen((reiter[ziel] as { id: T }).id);
  };
  return (
    <>
      <div
        role="tablist"
        aria-label={label}
        className="flex gap-1 overflow-x-auto border-b border-border-decor"
      >
        {reiter.map((r, i) => (
          <button
            key={r.id}
            ref={(el) => {
              knoepfe.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`${idPrefix}-${r.id}`}
            aria-selected={r.id === aktiv}
            aria-controls={`${idPrefix}-panel`}
            tabIndex={r.id === aktiv ? 0 : -1}
            onClick={() => onWaehlen(r.id)}
            onKeyDown={(e) => taste(e, i)}
            className="min-h-11 shrink-0 whitespace-nowrap border-b-2 border-transparent px-3 aria-selected:border-primary aria-selected:font-semibold hover:bg-surface"
          >
            {r.titel}
          </button>
        ))}
      </div>
      <div role="tabpanel" id={`${idPrefix}-panel`} aria-labelledby={`${idPrefix}-${aktiv}`} className="pt-6">
        {children}
      </div>
    </>
  );
}
