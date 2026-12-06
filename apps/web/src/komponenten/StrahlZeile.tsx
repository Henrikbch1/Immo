/** Eine Beschriftung auf einer Skala: Anteil 0 bis 1 von links. */
export interface StrahlMarke {
  anteil: number;
  text: string;
  betont?: boolean;
}

/**
 * Beschriftungszeile über oder unter einer Skalengrafik (Zahlenstrahl, Mietband). Als HTML statt SVG-Text, damit die
 * Schrift auf schmalen Bildschirmen lesbar bleibt; am Rand bündig statt mittig, damit nichts abgeschnitten wird.
 */
export function StrahlZeile({ marken }: { marken: readonly StrahlMarke[] }) {
  return (
    <div aria-hidden className="relative h-5 text-sm">
      {marken.map((m) => {
        const pct = Math.min(100, Math.max(0, m.anteil * 100));
        const verschub = pct < 18 ? '0' : pct > 82 ? '-100%' : '-50%';
        return (
          <span
            key={m.text}
            className={`absolute top-0 whitespace-nowrap ${m.betont ? 'font-medium text-fg' : 'text-muted'}`}
            style={{ left: `${pct}%`, transform: `translateX(${verschub})` }}
          >
            {m.text}
          </span>
        );
      })}
    </div>
  );
}
