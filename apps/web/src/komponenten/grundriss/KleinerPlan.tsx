import type { PlanAngebot } from '@immo/sim-core';
import { useKleinbild } from './kleinbild.ts';

/** Kleine Zeichnung mit Zimmerzahl für Listen. Der Platz steht von Anfang an fest, damit beim Nachladen nichts springt. */
export function KleinerPlan({
  seed,
  angebot,
  className = '',
}: {
  seed: string;
  angebot: PlanAngebot;
  className?: string;
}) {
  const bild = useKleinbild(seed, angebot);
  return (
    <span className={`block w-20 shrink-0 text-center ${className}`}>
      <svg viewBox={bild?.viewBox ?? '0 0 1 1'} className="mx-auto block size-18" aria-hidden="true">
        {bild ? (
          <>
            {bild.balkon ? (
              <path
                d={bild.balkon}
                className="fill-surface stroke-border-control"
                strokeWidth={1}
                vectorEffect="non-scaling-stroke"
              />
            ) : null}
            <path d={bild.tusche} className="fill-fg" />
            <path d={bild.offen} className="fill-raised" />
            <path d={bild.glas} className="stroke-fg" strokeWidth={1} vectorEffect="non-scaling-stroke" />
          </>
        ) : null}
      </svg>
      <span className="mt-1 block min-h-5 text-sm leading-5 text-muted">{bild?.text}</span>
    </span>
  );
}
