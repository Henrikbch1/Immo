import type { LageplanBaum, LageplanHaus, Lageplan as Plan, Rechteck } from '@immo/sim-core';

type Punkte = readonly (readonly [number, number])[];

export function pfad(p: Punkte): string {
  return `M${p.map(([x, y]) => `${Math.round(x)} ${Math.round(y)}`).join('L')}Z`;
}

/**
 * Schatten eines Hauses: Grundfläche, um die Schattenlänge verschoben, und die Flächen dazwischen. Einzelne Pfade, weil sich
 * gegenläufige Teile in einem gemeinsamen Pfad aufheben würden.
 */
function schatten(umriss: Punkte, dx: number, dy: number): string[] {
  const teile = [pfad(umriss.map(([x, y]) => [x + dx, y + dy]))];
  umriss.forEach(([x, y], i) => {
    const [x2, y2] = umriss[(i + 1) % umriss.length] as [number, number];
    teile.push(
      pfad([
        [x, y],
        [x2, y2],
        [x2 + dx, y2 + dy],
        [x + dx, y + dy],
      ]),
    );
  });
  return teile;
}

/** Krone mit buckligem Rand, wie auf einem gezeichneten Lageplan. */
export function krone(x: number, y: number, r: number): string {
  const n = 9;
  const punkt = (i: number) => {
    const w = (i / n) * 2 * Math.PI + r;
    return `${Math.round(x + r * 0.9 * Math.cos(w))} ${Math.round(y + r * 0.9 * Math.sin(w))}`;
  };
  const bogen = Math.round(r * 0.36);
  let d = `M${punkt(0)}`;
  for (let i = 1; i <= n; i++) d += `A${bogen} ${bogen} 0 0 1 ${punkt(i)}`;
  return `${d}Z`;
}

function Baum({ b }: { b: LageplanBaum }) {
  return (
    <g className={`baum ton-${b.ton}`}>
      <path d={krone(b.x, b.y, b.r)} className="krone" />
      <path d={krone(b.x - b.r * 0.22, b.y - b.r * 0.24, b.r * 0.5)} className="baum-licht" />
    </g>
  );
}

/** Dach von oben: Farbe, bei Satteldächern eine Hälfte im Schatten und der First. */
function Dach({ h, dy }: { h: LageplanHaus; dy: number }) {
  const s = h.sattel;
  const quer = s ? s.b >= s.t : false;
  const dunkel: Rechteck | null = s
    ? quer
      ? { ...s, y: dy >= 0 ? s.y + s.t / 2 : s.y, t: s.t / 2 }
      : { ...s, x: s.x + s.b / 2, b: s.b / 2 }
    : null;
  return (
    <g>
      <path d={pfad(h.umriss)} className={`dach dach-${h.farbe.toLowerCase()}`} />
      {dunkel ? (
        <rect x={dunkel.x} y={dunkel.y} width={dunkel.b} height={dunkel.t} className="dach-schatten" />
      ) : null}
      {s ? (
        <path
          d={quer ? `M${s.x} ${s.y + s.t / 2}H${s.x + s.b}` : `M${s.x + s.b / 2} ${s.y}V${s.y + s.t}`}
          className="first"
        />
      ) : null}
      <path d={pfad(h.umriss)} className="kontur" />
    </g>
  );
}

/**
 * Alles rund um die Wohnung, von oben: Straße, Wege, Gärten, Häuser und Bäume. Liegt in denselben Achsen wie der Grundriss,
 * deshalb nutzen beide Zeichnungen dieselbe Umgebung. `schattenJeCm` ist der Schatten je Zentimeter Höhe.
 */
export function Umgebung({
  plan,
  schattenJeCm = [0, 0],
  aufgeschnitten = false,
}: {
  plan: Plan;
  schattenJeCm?: readonly [number, number];
  /** Im Grundriss ist das eigene Gebäude aufgeschnitten: ohne Dach. */
  aufgeschnitten?: boolean;
}) {
  const [dx, dy] = schattenJeCm;
  return (
    <g className="umgebung">
      {plan.wege.map((r) => (
        <rect key={`${r.x}-${r.y}`} x={r.x} y={r.y} width={r.b} height={r.t} className="weg" />
      ))}
      {plan.strassen.map((r) => (
        <g key={`${r.x}-${r.y}`}>
          <rect x={r.x} y={r.y} width={r.b} height={r.t} className="fahrbahn" />
          <path d={`M${r.x} ${r.y}H${r.x + r.b}M${r.x} ${r.y + r.t}H${r.x + r.b}`} className="bordstein" />
          <path d={`M${r.x} ${r.y + r.t / 2}H${r.x + r.b}`} className="mittellinie" />
        </g>
      ))}
      <path
        d={plan.grenzen.map(([a, b]) => `M${a[0]} ${a[1]}L${b[0]} ${b[1]}`).join('')}
        className="grenze"
      />
      {dx !== 0 || dy !== 0 ? (
        <g className="schatten">
          {plan.haeuser
            .flatMap((h) => schatten(h.umriss, dx * h.hoehe, dy * h.hoehe))
            .map((d, i) => (
              <path key={i} d={d} />
            ))}
          {plan.baeume.map((b) => (
            <circle
              key={`${b.x}-${b.y}`}
              cx={b.x + dx * b.r * 2.4}
              cy={b.y + dy * b.r * 2.4}
              r={b.r * 0.92}
            />
          ))}
        </g>
      ) : null}
      {plan.haeuser.map((h, i) =>
        aufgeschnitten && h.art !== 'NACHBAR' ? (
          <path key={i} d={pfad(h.umriss)} className="haus-offen" />
        ) : (
          <Dach key={i} h={h} dy={dy} />
        ),
      )}
      {plan.baeume.map((b) => (
        <Baum key={`${b.x}-${b.y}`} b={b} />
      ))}
    </g>
  );
}
