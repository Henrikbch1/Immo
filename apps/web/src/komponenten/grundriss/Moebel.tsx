import type { Moebel as M } from '@immo/sim-core';

/**
 * Möbelsymbole von oben. Jedes Symbol wird für ein Möbel gezeichnet, das mit dem Rücken nach oben steht, und dann zur Wand gedreht:
 * `l` ist die Länge entlang der Wand, `t` die Tiefe in den Raum.
 */
export function MoebelZeichen({ m }: { m: M }) {
  const quer = m.wand === 'OBEN' || m.wand === 'UNTEN';
  const l = quer ? m.b : m.t;
  const t = quer ? m.t : m.b;
  const dreh = { OBEN: 0, RECHTS: 90, UNTEN: 180, LINKS: 270 }[m.wand];
  const cx = m.x + m.b / 2;
  const cy = m.y + m.t / 2;
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${dreh}) translate(${-l / 2} ${-t / 2})`}>
      <Zeichen art={m.art} l={l} t={t} />
    </g>
  );
}

function Kasten({ x = 0, y = 0, b, h, r = 2 }: { x?: number; y?: number; b: number; h: number; r?: number }) {
  return <rect x={x} y={y} width={b} height={h} rx={r} className="moebel" />;
}

function Zeichen({ art, l, t }: { art: M['art']; l: number; t: number }) {
  switch (art) {
    case 'DOPPELBETT':
      return (
        <>
          <Kasten b={l} h={t} r={4} />
          <Kasten x={10} y={10} b={l / 2 - 15} h={38} r={8} />
          <Kasten x={l / 2 + 5} y={10} b={l / 2 - 15} h={38} r={8} />
          <path d={`M0 72 H${l} M0 72 Q${l * 0.3} 100 ${l} 84`} className="moebel-linie" />
        </>
      );
    case 'BETT':
      // Das Einzelbett steht mit der langen Seite an der Wand.
      return (
        <>
          <Kasten b={l} h={t} r={4} />
          <Kasten x={8} y={12} b={36} h={t - 24} r={8} />
          <path d={`M66 0 V${t} M66 0 Q92 ${t * 0.4} 78 ${t}`} className="moebel-linie" />
        </>
      );
    case 'SCHRANK':
      return (
        <>
          <Kasten b={l} h={t} />
          <path d={`M0 0 L${l} ${t} M${l} 0 L0 ${t}`} className="moebel-linie" />
        </>
      );
    case 'REGAL':
      return (
        <>
          <Kasten b={l} h={t} />
          <path d={`M${l * 0.2} ${t - 10} H${l * 0.8}`} className="moebel-linie moebel-dick" />
        </>
      );
    case 'SCHREIBTISCH':
      return (
        <>
          <Kasten b={l} h={t} />
          <rect x={l / 2 - 22} y={t - 12} width={44} height={40} rx={16} className="moebel" />
        </>
      );
    case 'SOFA': {
      const plaetze = l > 200 ? 3 : 2;
      const innen = l - 36;
      return (
        <>
          <Kasten b={l} h={t} r={10} />
          <path d={`M18 ${t} V24 H${l - 18} V${t}`} className="moebel-linie" />
          {Array.from({ length: plaetze - 1 }, (_, i) => (
            <path key={i} d={`M${18 + (innen * (i + 1)) / plaetze} 24 V${t}`} className="moebel-linie" />
          ))}
        </>
      );
    }
    case 'COUCHTISCH':
      return <Kasten b={l} h={t} r={6} />;
    case 'ESSTISCH': {
      const lang = l > 100;
      const hoch = t > 100;
      const stuehle: [number, number][] = [];
      const oben = lang ? [l * 0.28, l * 0.72] : hoch ? [] : [l / 2];
      for (const x of oben) stuehle.push([x, -14], [x, t + 14]);
      const seitlich = hoch ? [t * 0.28, t * 0.72] : [];
      for (const y of seitlich) stuehle.push([-14, y], [l + 14, y]);
      return (
        <>
          {stuehle.map(([x, y]) => (
            <rect key={`${x}-${y}`} x={x - 20} y={y - 20} width={40} height={40} rx={10} className="moebel" />
          ))}
          <Kasten b={l} h={t} r={4} />
        </>
      );
    }
    case 'KUECHENZEILE': {
      // Kurze Zeile: Arbeitsplatte mit Kühlschrank.
      if (l <= 130)
        return (
          <>
            <Kasten b={l} h={t} />
            <path d={`M60 0V${t}M8 ${t - 8}H52`} className="moebel-linie" />
          </>
        );
      const spuele = l * 0.22;
      const herd = l * 0.68;
      return (
        <>
          <Kasten b={l} h={t} />
          <rect x={spuele - 24} y={12} width={48} height={36} rx={6} className="moebel" />
          {[-14, 14].flatMap((dx) =>
            [18, 43].map((y) => <circle key={`${dx}-${y}`} cx={herd + dx} cy={y} r={9} className="moebel" />),
          )}
        </>
      );
    }
    case 'WANNE':
      return (
        <>
          <Kasten b={l} h={t} />
          <rect x={8} y={8} width={l - 16} height={t - 16} rx={(t - 16) / 2.4} className="moebel" />
          <circle cx={26} cy={t / 2} r={4} className="moebel" />
        </>
      );
    case 'DUSCHE':
      return (
        <>
          <Kasten b={l} h={t} />
          <path d={`M0 0 L${l} ${t} M${l} 0 L0 ${t}`} className="moebel-linie" />
          <circle cx={l / 2} cy={t / 2} r={6} className="moebel" />
        </>
      );
    case 'WC':
      return (
        <>
          <Kasten b={l} h={16} r={3} />
          <ellipse cx={l / 2} cy={16 + (t - 16) / 2} rx={l / 2 - 2} ry={(t - 16) / 2} className="moebel" />
        </>
      );
    case 'WASCHTISCH':
      return (
        <>
          <Kasten b={l} h={t} r={6} />
          <ellipse cx={l / 2} cy={t / 2 + 3} rx={l / 2 - 10} ry={t / 2 - 10} className="moebel" />
        </>
      );
    case 'BALKONTISCH':
      return (
        <>
          <circle cx={l / 2} cy={t / 2} r={l / 2} className="moebel" />
          <rect x={-44} y={t / 2 - 18} width={36} height={36} rx={10} className="moebel" />
          <rect x={l + 8} y={t / 2 - 18} width={36} height={36} rx={10} className="moebel" />
        </>
      );
  }
}
