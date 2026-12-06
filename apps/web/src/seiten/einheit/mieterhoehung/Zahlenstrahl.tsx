import { StrahlZeile } from '../../../komponenten/StrahlZeile.tsx';
import { euro } from '../../../spiel/texte.ts';
import { type GrenzenAnsicht, zahlenstrahlText } from './ansicht.ts';

const BREITE = 560;
const RAND = 12;

/**
 * Zahlenstrahl der Grenzen (S-22 Schritt 2): aktuelle Miete, Kappungsgrenze, Vergleichsmiete, darunter die
 * Textalternative als Liste. Das Maximum ist der kleinere der beiden Werte. Beschriftungen als HTML (lesbar auch mobil).
 */
export function Zahlenstrahl({ g }: { g: GrenzenAnsicht }) {
  const unten = Math.min(g.aktuellCent, g.kappungCent, g.vergleichsmieteCent);
  const oben = Math.max(g.aktuellCent, g.kappungCent, g.vergleichsmieteCent);
  const spanne = Math.max(1, oben - unten);
  const x = (cent: number) => RAND + ((cent - unten) / spanne) * (BREITE - 2 * RAND);
  const anteil = (cent: number) => x(cent) / BREITE;
  return (
    <figure className="m-0 max-w-xl">
      <StrahlZeile
        marken={[
          { anteil: anteil(g.aktuellCent), text: `aktuell ${euro(g.aktuellCent, true)}` },
          { anteil: anteil(g.vergleichsmieteCent), text: `Vergleich ${euro(g.vergleichsmieteCent, true)}` },
        ]}
      />
      <svg viewBox={`0 0 ${BREITE} 24`} role="img" aria-label={zahlenstrahlText(g)} className="block w-full">
        <line x1={x(unten)} x2={x(oben)} y1={12} y2={12} className="stroke-border-control" strokeWidth={2} />
        <line
          x1={x(g.aktuellCent)}
          x2={x(g.maximumCent)}
          y1={12}
          y2={12}
          className="stroke-primary"
          strokeWidth={5}
        />
        {[g.aktuellCent, g.kappungCent, g.vergleichsmieteCent].map((c, i) => (
          <circle key={i} cx={x(c)} cy={12} r={6} className="fill-surface stroke-fg" strokeWidth={2} />
        ))}
      </svg>
      <StrahlZeile
        marken={[{ anteil: anteil(g.kappungCent), text: `Kappung ${euro(g.kappungCent, true)}` }]}
      />
      <figcaption className="sr-only">{zahlenstrahlText(g)}</figcaption>
      <ul className="mt-3 mb-0 list-none p-0">
        <li>Aktuelle Miete: {euro(g.aktuellCent, true)}</li>
        <li>
          {g.kappungText}: {euro(g.kappungCent, true)}
        </li>
        <li>Vergleichsmiete: {euro(g.vergleichsmieteCent, true)}, geschätzt</li>
        <li className="font-medium">Zulässig höchstens: {euro(g.maximumCent, true)}</li>
      </ul>
    </figure>
  );
}
