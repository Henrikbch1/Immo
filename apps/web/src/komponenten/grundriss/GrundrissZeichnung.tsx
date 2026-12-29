import {
  type Belegung,
  einrichtung,
  type Grundriss,
  type Lageplan,
  type Raum,
  type RaumArt,
  type Rechteck,
  type Stelle,
  type Tuer,
  zimmerVon,
} from '@immo/sim-core';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { type Marke, Marken } from './Marken.tsx';
import { MoebelZeichen } from './Moebel.tsx';
import { aufBlatt, lichtflecken, raumTeile, type Sonnenstand } from './sonne.ts';
import { Umgebung } from './Umgebung.tsx';
import './grundriss.css';

export const RAUM_NAME: Readonly<Record<RaumArt, string>> = {
  FLUR: 'Flur',
  WOHNEN: 'Wohnen',
  WOHNKUECHE: 'Wohnen, Küche',
  SCHLAFEN: 'Schlafen',
  ZIMMER: 'Zimmer',
  KUECHE: 'Küche',
  BAD: 'Bad',
  ABSTELL: 'Kammer',
};

/** Das Durchgangszimmer am Seitenflügel heißt überall Berliner Zimmer. */
export function raumName(r: Pick<Raum, 'id' | 'art'>): string {
  return r.id === 'berliner' ? 'Berliner Zimmer' : RAUM_NAME[r.art];
}

export function raumM2(r: Raum): number {
  return raumTeile(r).reduce((n, t) => n + t.b * t.t, 0) / 10_000;
}

const zahl = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** „12,6 m²“ */
export function formatRaum(m2: number): string {
  return `${zahl.format(m2)}\u00a0m²`;
}

const RAND = 50;
/** Breiterer Rand, wenn draußen etwas zu sehen ist: Garten, Bäume, Nachbarhaus, Gehweg. */
const RAND_DRAUSSEN = 170;

/** Maßstab der Zeichnung in cm je Pixel, damit Beschriftungen auf jedem Gerät gleich groß bleiben. */
export function useMassstab(b: number, t: number) {
  const ref = useRef<SVGSVGElement>(null);
  const [jePx, setJePx] = useState(b / 520);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const miss = ({ width, height }: { width: number; height: number }) => {
      if (width > 0 && height > 0) setJePx(Math.max(b / width, t / height));
    };
    // Einmal sofort: Der Beobachter meldet sich erst nach dem ersten Bild, bis dahin wären Marken und Schrift zu klein oder zu groß.
    miss(el.getBoundingClientRect());
    const beob = new ResizeObserver(([e]) => miss(e?.contentRect ?? { width: 0, height: 0 }));
    beob.observe(el);
    return () => beob.disconnect();
  }, [b, t]);
  return [ref, jePx] as const;
}

export function grenzen(g: Grundriss): Rechteck {
  const xs = g.umriss.map((p) => p[0]);
  const ys = g.umriss.map((p) => p[1]);
  const teile: Rechteck[] = [g.treppenhaus, ...(g.balkon ? [g.balkon] : [])];
  const x0 = Math.min(...xs, ...teile.map((t) => t.x));
  const y0 = Math.min(...ys, ...teile.map((t) => t.y));
  const x1 = Math.max(...xs, ...teile.map((t) => t.x + t.b));
  const y1 = Math.max(...ys, ...teile.map((t) => t.y + t.t));
  return { x: x0, y: y0, b: x1 - x0, t: y1 - y0 };
}

export interface GrundrissZeichnungProps {
  g: Grundriss;
  titel: string;
  sonne?: Sonnenstand | null;
  /** Hebt einen Raum hervor (Auswahl in der Liste). */
  hervor?: string | null;
  /** Leere Wohnungen zeigen nur Bad und Einbauküche. */
  belegung: Belegung;
  /** Umgebung in denselben Achsen; ohne sie steht der Grundriss allein. */
  lageplan?: Lageplan;
  /** Klick oder Tipp auf einen Raum. Nur als Abkürzung: Dieselbe Auswahl steht daneben als Liste für Tastatur und Vorlesen. */
  waehleRaum?: ((raum: string) => void) | undefined;
  /** Stellen des Rundgangs. */
  marken?: readonly Marke[];
  waehleMarke?: (stelle: Stelle) => void;
  className?: string;
}

/**
 * Grundriss als Zeichnung: Wände voll, Räume weiß, Möbel als feine Linien, draußen Garten, Bäume und Nachbarn in Farbe. Die Straße
 * liegt immer unten.
 */
export function GrundrissZeichnung({
  g,
  titel,
  sonne = null,
  hervor = null,
  belegung,
  lageplan,
  waehleRaum,
  marken,
  waehleMarke,
  className,
}: GrundrissZeichnungProps) {
  const id = useId();
  const box = grenzen(g);
  const rand = lageplan ? RAND_DRAUSSEN : RAND;
  const vb = { x: box.x - rand, y: box.y - rand, b: box.b + 2 * rand, t: box.t + 2 * rand + 74 };
  const moebel = einrichtung(g.moebel, belegung);
  const [ref, jePx] = useMassstab(vb.b, vb.t);
  // Etwa 13 Pixel; auf dem Handy bei großen Wohnungen weniger, sonst passt der Name nicht ins Zimmer.
  const schrift = Math.min(13 * jePx, 44);
  const flecken = sonne ? lichtflecken(g, sonne) : [];
  const hindernisse: Hindernis[] = [
    ...moebel,
    ...g.tueren.filter((t) => t.art !== 'OFFEN').map(schwenk),
    // Raumnamen weichen den Marken aus.
    ...(marken ?? []).map((m) => ({ x: m.x - 11 * jePx, y: m.y - 11 * jePx, b: 22 * jePx, t: 22 * jePx })),
  ];
  const umriss = `M${g.umriss.map((p) => p.join(' ')).join('L')}Z`;
  return (
    <svg
      ref={ref}
      viewBox={`${vb.x} ${vb.y} ${vb.b} ${vb.t}`}
      className={`grundriss ${className ?? ''}`}
      role="img"
      aria-label={titel}
    >
      <defs>
        <pattern id={`${id}-fliese`} width="36" height="36" patternUnits="userSpaceOnUse">
          <path d="M36 0H0V36" className="fliese" />
        </pattern>
        <pattern id={`${id}-diele`} width="200" height="24" patternUnits="userSpaceOnUse">
          <path d="M0 0H200M60 0V12M160 12V24M0 12H200" className="diele" />
        </pattern>
        {g.raeume.map((r) => (
          <clipPath key={r.id} id={`${id}-${r.id}`}>
            {raumTeile(r).map((t) => (
              <rect key={`${t.x}-${t.y}`} x={t.x} y={t.y} width={t.b} height={t.t} />
            ))}
          </clipPath>
        ))}
      </defs>

      {lageplan ? (
        <>
          <rect x={vb.x - vb.b} y={vb.y - vb.t} width={3 * vb.b} height={3 * vb.t} className="rasen" />
          <Umgebung plan={lageplan} aufgeschnitten />
        </>
      ) : null}
      <Treppenhaus r={g.treppenhaus} />
      {g.balkon ? <BalkonZeichen g={g} /> : null}
      <path d={umriss} className="wand" />
      {g.raeume.map((r) =>
        raumTeile(r).map((t) => (
          <rect key={`${r.id}-${t.x}-${t.y}`} x={t.x} y={t.y} width={t.b} height={t.t} className="boden" />
        )),
      )}
      {g.raeume.map((r) => (
        <rect
          key={r.id}
          x={r.x}
          y={r.y}
          width={r.b}
          height={r.t}
          fill={r.art === 'BAD' || r.art === 'KUECHE' ? `url(#${id}-fliese)` : 'none'}
        />
      ))}
      {hervor
        ? g.raeume
            .filter((r) => r.id === hervor)
            .flatMap((r) =>
              raumTeile(r).map((t) => (
                <rect key={`h-${t.x}-${t.y}`} x={t.x} y={t.y} width={t.b} height={t.t} className="hervor" />
              )),
            )
        : null}
      {g.fenster.map((f) => (
        <g key={`${f.raum}-${f.x}-${f.y}`}>
          <rect x={f.x} y={f.y} width={f.b} height={f.t} className="boden" />
          {f.lage === 'W' ? (
            <path
              d={`M${f.x} ${f.y}V${f.y + f.t}M${f.x + f.b} ${f.y}V${f.y + f.t}M${f.x} ${f.y + f.t * 0.38}H${f.x + f.b}M${f.x} ${f.y + f.t * 0.62}H${f.x + f.b}`}
              className="glas"
            />
          ) : (
            <path
              d={`M${f.x} ${f.y}H${f.x + f.b}M${f.x} ${f.y + f.t}H${f.x + f.b}M${f.x + f.b * 0.38} ${f.y}V${f.y + f.t}M${f.x + f.b * 0.62} ${f.y}V${f.y + f.t}`}
              className="glas"
            />
          )}
        </g>
      ))}
      <g className="moebelgruppe">
        {moebel.map((m) => (
          <MoebelZeichen key={`${m.raum}-${m.art}-${m.x}-${m.y}`} m={m} />
        ))}
      </g>
      {flecken.map((f, i) => (
        <polygon
          key={i}
          points={f.punkte.map((p) => p.map(Math.round).join(',')).join(' ')}
          clipPath={`url(#${id}-${f.raum})`}
          className="licht"
        />
      ))}
      {g.tueren.map((t) => (
        <TuerZeichen key={`${t.von}-${t.nach}-${t.x}-${t.y}`} t={t} />
      ))}
      {g.raeume.map((r) => (
        <Beschriftung key={r.id} r={r} hindernisse={hindernisse} schrift={schrift} nurName={!!marken} />
      ))}
      <text
        x={box.x + box.b / 2}
        y={box.y + box.t + 40 + schrift * 0.4}
        fontSize={schrift}
        textAnchor="middle"
        className="strasse"
      >
        Straße
      </text>
      {waehleRaum
        ? zimmerVon(g).flatMap((r) =>
            raumTeile(r).map((t) => (
              // biome-ignore lint/a11y/noStaticElementInteractions: Abkürzung mit der Maus, die Liste daneben ist bedienbar
              <rect
                key={`w-${r.id}-${t.x}-${t.y}`}
                x={t.x}
                y={t.y}
                width={t.b}
                height={t.t}
                className="waehlbar"
                onClick={() => waehleRaum(r.id)}
              />
            )),
          )
        : null}
      {marken ? <Marken marken={marken} jePx={jePx} waehle={waehleMarke} /> : null}
      <Nordpfeil g={g} x={vb.x + vb.b - 74} y={vb.y + vb.t - 58} schrift={schrift} />
    </svg>
  );
}

function Treppenhaus({ r }: { r: Rechteck }) {
  const hoch = r.t >= r.b;
  const stufen: string[] = [];
  const lauf = hoch ? r.t : r.b;
  const mitte = hoch ? r.x + r.b / 2 : r.y + r.t / 2;
  const n = Math.max(4, Math.floor((lauf * 0.55) / 28));
  for (let i = 0; i <= n; i++) {
    const p = lauf * 0.08 + i * 28;
    stufen.push(hoch ? `M${r.x + 8} ${r.y + p}H${r.x + r.b - 8}` : `M${r.x + p} ${r.y + 8}V${r.y + r.t - 8}`);
  }
  const ende = lauf * 0.08 + n * 28;
  stufen.push(
    hoch ? `M${mitte} ${r.y + lauf * 0.08}V${r.y + ende}` : `M${r.x + lauf * 0.08} ${mitte}H${r.x + ende}`,
  );
  return (
    <g className="treppenhaus">
      <rect x={r.x} y={r.y} width={r.b} height={r.t} />
      <path d={stufen.join('')} />
    </g>
  );
}

function BalkonZeichen({ g }: { g: Grundriss }) {
  const k = g.balkon;
  if (!k) return null;
  const dielen: string[] = [];
  for (let y = 20; y < k.t; y += 20) dielen.push(`M${k.x} ${k.y + y}H${k.x + k.b}`);
  return (
    <g className="balkon">
      <rect x={k.x} y={k.y} width={k.b} height={k.t} />
      <path d={dielen.join('')} />
      <rect x={k.x + 6} y={k.y + 6} width={k.b - 12} height={k.t - 12} className="gelaender" />
    </g>
  );
}

function TuerZeichen({ t }: { t: Tuer }) {
  const w = t.lage === 'W';
  const breite = w ? t.b : t.t;
  const boden = <rect x={t.x} y={t.y} width={t.b} height={t.t} className="boden" />;
  if (t.art === 'OFFEN') return boden;
  // Ursprung am Band, Achse u entlang der Wand, v in Aufschlagrichtung.
  const blatt = (anfang: boolean, laenge: number) => {
    const u0 = anfang ? 0 : breite;
    const ru = anfang ? 1 : -1;
    const quer = t.auf === 1 ? (w ? t.y + t.t : t.x + t.b) : w ? t.y : t.x;
    const p = (u: number, v: number) => (w ? `${t.x + u} ${quer + v}` : `${quer + v} ${t.y + u}`);
    const v = laenge * t.auf;
    const drehsinn = ru * t.auf > 0 === w ? 0 : 1;
    return (
      <>
        <path d={`M${p(u0, 0)}L${p(u0, v)}`} className="blatt" />
        <path
          d={`M${p(u0, v)}A${laenge} ${laenge} 0 0 ${drehsinn} ${p(u0 + ru * laenge, 0)}`}
          className="bogen"
        />
      </>
    );
  };
  return (
    <g>
      {boden}
      {t.art === 'DOPPEL' ? (
        <>
          {blatt(true, breite / 2)}
          {blatt(false, breite / 2)}
        </>
      ) : (
        blatt(t.band === 'ANFANG', breite)
      )}
    </g>
  );
}

type Hindernis = Rechteck & { raum?: string };

/** Fläche, über die das Türblatt schwenkt. */
function schwenk(t: Tuer): Hindernis {
  const l = (t.lage === 'W' ? t.b : t.t) / (t.art === 'DOPPEL' ? 2 : 1);
  if (t.lage === 'W') return { x: t.x, b: t.b, y: t.auf === 1 ? t.y + t.t : t.y - l, t: l };
  return { y: t.y, t: t.t, x: t.auf === 1 ? t.x + t.b : t.x - l, b: l };
}

function verdeckt(x: number, y: number, b: number, h: number, hindernisse: readonly Hindernis[]): number {
  let n = 0;
  for (const m of hindernisse) {
    const ux = Math.min(x + b / 2, m.x + m.b) - Math.max(x - b / 2, m.x);
    const uy = Math.min(y + h / 2, m.y + m.t) - Math.max(y - h / 2, m.y);
    if (ux > 0 && uy > 0) n += ux * uy;
  }
  return n;
}

/** Name und Größe dort, wo sie am wenigsten Möbel und Türen verdecken. */
function Beschriftung({
  r,
  hindernisse,
  schrift: normal,
  nurName = false,
}: {
  r: Raum;
  hindernisse: readonly Hindernis[];
  schrift: number;
  /** Ohne Quadratmeter, damit neben den Marken Platz bleibt. */
  nurName?: boolean;
}) {
  const name = raumName(r);
  const m2 = nurName ? '' : formatRaum(raumM2(r));
  // Bei L-Form der größte Teil.
  const feld = raumTeile(r).reduce((a, b) => (b.b * b.t > a.b * a.t ? b : a));
  // Fette Namen laufen breiter als die Zahl darunter.
  const breiteBei = (groesse: number) => Math.max(name.length * 0.58, m2.length * 0.5) * groesse;
  // Knapp zu breit: etwas kleiner schreiben, statt in die Wand zu ragen.
  const passend = (normal * (feld.b - 12)) / breiteBei(normal);
  const schrift = passend < normal && passend >= normal * 0.75 ? passend : normal;
  const lang = breiteBei(schrift);
  const einzeilig = `${name} ${m2}`.trim();
  const flach = nurName || feld.t < schrift * 2.6;
  const passtQuer = lang <= feld.b - 10;
  const hochkant = !passtQuer && feld.t > lang + 10;
  const b = flach ? einzeilig.length * schrift * 0.52 : lang;
  const h = flach ? schrift * 1.2 : schrift * 2.4;
  if (hochkant) {
    const x = feld.x + feld.b / 2;
    const text = feld.t > einzeilig.length * schrift * 0.52 + 10 ? einzeilig : name;
    const l = text.length * schrift * 0.52;
    let y = feld.y + feld.t / 2;
    let last = Number.POSITIVE_INFINITY;
    for (let i = 0; i <= 12; i++) {
      const versuch = feld.y + l / 2 + 5 + ((feld.t - l - 10) * i) / 12;
      const v = verdeckt(x, versuch, schrift, l, hindernisse) + Math.abs(versuch - feld.y - feld.t / 2);
      if (v < last) {
        y = versuch;
        last = v;
      }
    }
    return (
      <text
        fontSize={schrift}
        textAnchor="middle"
        className="raumname"
        transform={`translate(${x + schrift * 0.35} ${y}) rotate(-90)`}
      >
        {text}
      </text>
    );
  }
  if (!passtQuer) return null;
  if (flach && b > feld.b - 6) {
    return (
      <text
        x={feld.x + feld.b / 2}
        y={feld.y + feld.t / 2 + schrift * 0.35}
        fontSize={schrift}
        textAnchor="middle"
        className="raumname"
      >
        {name}
      </text>
    );
  }
  let beste = { x: feld.x + feld.b / 2, y: feld.y + feld.t / 2, last: Number.POSITIVE_INFINITY };
  for (let i = 0; i <= 8; i++)
    for (let j = 0; j <= 8; j++) {
      const x = feld.x + b / 2 + 6 + ((feld.b - b - 12) * i) / 8;
      const y = feld.y + h / 2 + 4 + ((feld.t - h - 8) * j) / 8;
      let last = verdeckt(x, y, b, h, hindernisse);
      last += (Math.abs(x - feld.x - feld.b / 2) + Math.abs(y - feld.y - feld.t / 2)) * 4;
      if (last < beste.last) beste = { x, y, last };
    }
  return flach ? (
    <text
      x={beste.x}
      y={beste.y + schrift * 0.35}
      fontSize={schrift}
      textAnchor="middle"
      className="raumname"
    >
      {einzeilig}
    </text>
  ) : (
    <text x={beste.x} y={beste.y - schrift * 0.2} fontSize={schrift} textAnchor="middle" className="raumname">
      {name}
      <tspan x={beste.x} dy={schrift * 1.2} className="raumgroesse">
        {m2}
      </tspan>
    </text>
  );
}

export function Nordpfeil({
  g,
  x,
  y,
  schrift,
}: {
  g: Pick<Grundriss, 'strasse'>;
  x: number;
  y: number;
  schrift: number;
}) {
  const [vx, vy] = aufBlatt(0, g.strasse);
  const winkel = (Math.atan2(vx, -vy) * 180) / Math.PI;
  return (
    <g transform={`translate(${x} ${y})`} className="nordpfeil">
      <g transform={`rotate(${winkel})`}>
        <path d="M0 -26L9 14L0 6L-9 14Z" />
        <path d="M0 -26V6L-9 14Z" className="halb" />
      </g>
      <text x={vx * 38} y={vy * 38 + schrift * 0.35} fontSize={schrift} textAnchor="middle">
        N
      </text>
    </g>
  );
}
