import { euro } from '../../../spiel/texte.ts';
import { type GrenzenAnsicht, zahlenstrahlText } from './ansicht.ts';

const BREITE = 560;
const RAND = 24;

/**
 * Zahlenstrahl der Grenzen (S-22 Schritt 2): aktuelle Miete, Kappungsgrenze, Vergleichsmiete, darunter die
 * Textalternative als Liste. Das Maximum ist der kleinere der beiden Werte.
 */
export function Zahlenstrahl({ g }: { g: GrenzenAnsicht }) {
  const unten = Math.min(g.aktuellCent, g.kappungCent, g.vergleichsmieteCent);
  const oben = Math.max(g.aktuellCent, g.kappungCent, g.vergleichsmieteCent);
  const spanne = Math.max(1, oben - unten);
  const x = (cent: number) => RAND + ((cent - unten) / spanne) * (BREITE - 2 * RAND);
  const marken = [
    { name: 'aktuell', cent: g.aktuellCent },
    { name: 'Kappung', cent: g.kappungCent },
    { name: 'Vergleichsmiete', cent: g.vergleichsmieteCent },
  ];
  return (
    <figure className="m-0">
      <svg
        viewBox={`0 0 ${BREITE} 70`}
        role="img"
        aria-label={zahlenstrahlText(g)}
        className="w-full max-w-xl"
      >
        <line x1={x(unten)} x2={x(oben)} y1={30} y2={30} className="stroke-border-control" strokeWidth={2} />
        <line
          x1={x(g.aktuellCent)}
          x2={x(g.maximumCent)}
          y1={30}
          y2={30}
          className="stroke-primary"
          strokeWidth={5}
        />
        {marken.map((m, i) => (
          <g key={m.name}>
            <circle cx={x(m.cent)} cy={30} r={6} className="fill-surface stroke-fg" strokeWidth={2} />
            <text x={x(m.cent)} y={i % 2 === 0 ? 14 : 58} textAnchor="middle" className="fill-fg text-[12px]">
              {m.name}
            </text>
          </g>
        ))}
      </svg>
      <figcaption className="sr-only">{zahlenstrahlText(g)}</figcaption>
      <ul className="mt-2 mb-0 pl-5">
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
