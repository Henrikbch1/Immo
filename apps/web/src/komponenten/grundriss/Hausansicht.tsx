import type { Fenster, HausBild, HausBildWohnung, Stelle } from '@immo/sim-core';
import { useMassstab } from './GrundrissZeichnung.tsx';
import { type Marke, Marken } from './Marken.tsx';
import { krone } from './Umgebung.tsx';
import './grundriss.css';

const GESCHOSS = 290;
const SOCKEL = 60;
const RAND = 230;
/** Höhe des Bildes auf dem Bildschirm in Pixeln, höchstens. */
const HOECHSTENS = 420;

/** Höhe des Fußbodens über der Straße; y wächst nach unten. */
const boden = (etage: number) => -(SOCKEL + etage * GESCHOSS);

/** „EG“, „5. OG“ */
export function etageKurz(etage: number): string {
  return etage === 0 ? 'EG' : `${etage}.\u00a0OG`;
}

/** „1. OG links“; liegt nur eine Wohnung im Geschoss, entfällt die Seite. */
export function lageText(
  h: Pick<HausBild, 'wohnungen'>,
  w: Pick<HausBildWohnung, 'etage' | 'stapel'>,
): string {
  const zweiSeiten = h.wohnungen.some((x) => x.stapel === 1);
  return `${etageKurz(w.etage)}${zweiSeiten ? (w.stapel === 0 ? ' links' : ' rechts') : ''}`;
}

export interface HausansichtProps {
  h: HausBild;
  bewohnt: (nr: number) => boolean;
  /** Ohne Auswahl sind die Wohnungen keine Knöpfe. */
  gewaehlt?: number;
  waehle?: (nr: number) => void;
  /** Stellen des Rundgangs; die Lage kennt die Zeichnung selbst. */
  marken?: readonly Omit<Marke, 'x' | 'y'>[];
  waehleMarke?: (stelle: Stelle) => void;
}

/**
 * Das Haus von der Straße aus. Fenster und Balkone sitzen dort, wo der Grundriss sie hat. Hinter Vorhängen wohnt jemand, leere
 * Wohnungen haben kahle Fenster und tragen das Wort „leer“. Die Wohnungen sind Knöpfe über der Zeichnung.
 */
export function Hausansicht({ h, bewohnt, gewaehlt, waehle, marken, waehleMarke }: HausansichtProps) {
  const xs = h.umriss.map((p) => p[0]);
  const x0 = Math.min(...xs);
  const x1 = Math.max(...xs);
  const eigen = h.lageplan.haeuser.find((q) => q.art === 'EIGEN');
  const dach = eigen?.sattel ? Math.min(430, Math.max(260, eigen.sattel.t * 0.34)) : 0;
  const traufe = boden(h.geschosse) - 10;
  const oben = traufe - Math.max(dach, 40) - 130;
  const vb = { x: x0 - RAND, y: oben, b: x1 - x0 + 2 * RAND, t: -oben + 120 };
  const [ref, jePx] = useMassstab(vb.b, vb.t);
  const treppe = h.treppenhaus.x + h.treppenhaus.b / 2;
  const dachfarbe = eigen?.farbe.toLowerCase() ?? 'ziegel';
  const nebenan = h.lageplan.bebauung !== 'OFFEN';
  const lage: Partial<Record<Stelle, { x: number; y: number }>> = {
    DACH: { x: (x0 + x1) / 2, y: traufe - Math.max(dach, 40) / 2 },
    FASSADE: { x: x0 + 45, y: boden(1) + 10 },
    UMGEBUNG: { x: x1 + RAND / 2, y: 55 },
  };
  const prozent = (n: number, von: number) => `${(100 * n) / von}%`;

  return (
    <div
      className="relative mx-auto w-full"
      style={{ aspectRatio: `${vb.b} / ${vb.t}`, maxWidth: Math.round((HOECHSTENS * vb.b) / vb.t) }}
    >
      <svg
        ref={ref}
        viewBox={`${vb.x} ${vb.y} ${vb.b} ${vb.t}`}
        className="hausansicht block h-full w-full"
        aria-hidden="true"
      >
        <rect x={vb.x} y={vb.y} width={vb.b} height={vb.t} className="himmel" />
        {nebenan ? (
          <>
            <Nachbar x={vb.x} b={RAND} hoehe={-traufe - 60} nr={h.fassade + 2} />
            <Nachbar x={x1} b={RAND} hoehe={-traufe + 90} nr={h.fassade + 4} />
          </>
        ) : (
          <>
            <Strassenbaum x={x0 - RAND * 0.52} hoehe={Math.min(620, -traufe * 0.75)} ton={2} />
            <Strassenbaum x={x1 + RAND * 0.5} hoehe={Math.min(520, -traufe * 0.6)} ton={1} />
          </>
        )}
        {dach > 0 ? (
          <Satteldach x0={x0 - 25} x1={x1 + 25} traufe={traufe} hoehe={dach} farbe={dachfarbe} />
        ) : (
          <rect
            x={x0 - 12}
            y={traufe - 40}
            width={x1 - x0 + 24}
            height={44}
            className={`dach-${dachfarbe} strich`}
          />
        )}
        <rect x={x0} y={traufe} width={x1 - x0} height={-traufe} className={`wand-${h.fassade + 1} strich`} />
        <rect x={x0} y={-SOCKEL} width={x1 - x0} height={SOCKEL} className="sockel" />
        {/* Gesimse trennen die Geschosse, im Altbau kräftiger. */}
        <path
          d={Array.from({ length: h.geschosse - 1 }, (_, i) => `M${x0} ${boden(i + 1)}H${x1}`).join('')}
          className={h.klasse === 'ALTBAU' ? 'gesims altbau' : 'gesims'}
        />
        <Eingang x={treppe} geschosse={h.geschosse} />
        {h.nebenraeume ? <Nebenraeume h={h} /> : null}
        {h.wohnungen.map((w) => (
          <Wohnungsfront key={w.nr} w={w} bewohnt={bewohnt(w.nr)} altbau={h.klasse === 'ALTBAU'} />
        ))}
        <rect x={vb.x} y={0} width={vb.b} height={120} className="gehweg" />
        <path d={`M${vb.x} 0H${vb.x + vb.b}`} className="strich" />
        {h.wohnungen
          .filter((w) => !bewohnt(w.nr))
          .map((w) => {
            const [a, b] = breite(w);
            const schrift = 13 * jePx;
            const lang = schrift * 2.5;
            const x = (a + b) / 2;
            const y = boden(w.etage) - 30;
            return (
              <g key={w.nr} className="leer-schild">
                <rect
                  x={x - lang / 2}
                  y={y - schrift * 1.05}
                  width={lang}
                  height={schrift * 1.4}
                  rx={jePx * 2}
                />
                <text x={x} y={y} fontSize={schrift} textAnchor="middle">
                  leer
                </text>
              </g>
            );
          })}
        {marken ? (
          <Marken
            marken={marken.flatMap((m) => {
              const l = lage[m.stelle];
              return l ? [{ ...m, ...l }] : [];
            })}
            jePx={jePx}
            waehle={waehleMarke}
          />
        ) : null}
      </svg>
      {(waehle ? h.wohnungen : []).map((w) => {
        const [a, b] = breite(w);
        return (
          <button
            key={w.nr}
            type="button"
            aria-pressed={gewaehlt === w.nr}
            aria-label={`Wohnung ${w.nr}, ${lageText(h, w)}, ${bewohnt(w.nr) ? 'vermietet' : 'leer'}`}
            onClick={() => waehle?.(w.nr)}
            className="wohnungsknopf"
            style={{
              left: prozent(a - vb.x, vb.b),
              width: prozent(b - a, vb.b),
              top: prozent(boden(w.etage) - GESCHOSS - vb.y, vb.t),
              height: prozent(GESCHOSS, vb.t),
            }}
          />
        );
      })}
    </div>
  );
}

function breite(w: HausBildWohnung): [number, number] {
  const xs = w.grundriss.umriss.map((p) => p[0]);
  return [Math.min(...xs), Math.max(...xs)];
}

function Wohnungsfront({ w, bewohnt, altbau }: { w: HausBildWohnung; bewohnt: boolean; altbau: boolean }) {
  const f = boden(w.etage);
  const k = w.grundriss.balkon?.seite === 'STRASSE' ? w.grundriss.balkon : null;
  return (
    <g>
      {w.grundriss.fenster
        .filter((q) => q.seite === 'STRASSE')
        .map((q) => (
          <FensterVonAussen key={q.x} q={q} f={f} bewohnt={bewohnt} altbau={altbau} />
        ))}
      {k ? (
        <g className="balkonfront">
          <rect x={k.x} y={f - 100} width={k.b} height={96} className="bruestung" />
          <path
            d={Array.from(
              { length: Math.floor(k.b / 24) },
              (_, i) => `M${k.x + (i + 1) * 24} ${f - 98}V${f - 6}`,
            ).join('')}
          />
          <rect x={k.x - 6} y={f - 6} width={k.b + 12} height={16} className="platte" />
        </g>
      ) : null}
    </g>
  );
}

function FensterVonAussen({
  q,
  f,
  bewohnt,
  altbau,
}: {
  q: Fenster;
  f: number;
  bewohnt: boolean;
  altbau: boolean;
}) {
  const oben = f - (altbau ? 245 : 228);
  const unten = f - (q.art === 'BALKONTUER' ? 6 : 88);
  const hoehe = unten - oben;
  const fluegel = Math.max(1, Math.round(q.b / 80));
  const stoff = Math.min(34, q.b * 0.2);
  return (
    <g className="fensterfront">
      {altbau ? <path d={`M${q.x - 14} ${oben - 14}H${q.x + q.b + 14}`} className="verdachung" /> : null}
      <rect x={q.x} y={oben} width={q.b} height={hoehe} className={bewohnt ? 'scheibe' : 'scheibe kahl'} />
      {bewohnt ? (
        <path
          d={`M${q.x} ${oben}h${stoff}q${-stoff * 0.2} ${hoehe * 0.6} ${-stoff * 0.5} ${hoehe}h${-stoff * 0.5}ZM${q.x + q.b} ${oben}h${-stoff}q${stoff * 0.2} ${hoehe * 0.6} ${stoff * 0.5} ${hoehe}h${stoff * 0.5}Z`}
          className="vorhang"
        />
      ) : null}
      <path
        d={Array.from(
          { length: fluegel - 1 },
          (_, i) => `M${q.x + ((i + 1) * q.b) / fluegel} ${oben}V${unten}`,
        ).join('')}
        className="sprosse"
      />
      <rect x={q.x} y={oben} width={q.b} height={hoehe} className="sprosse" />
      {q.art === 'FENSTER' ? (
        <path d={`M${q.x - 8} ${unten + 4}H${q.x + q.b + 8}`} className="fensterbank" />
      ) : null}
    </g>
  );
}

/** Haustür und darüber die Fenster des Treppenhauses auf halber Höhe zwischen den Geschossen. */
function Eingang({ x, geschosse }: { x: number; geschosse: number }) {
  return (
    <g>
      <rect x={x - 80} y={-14} width={160} height={14} className="stufe" />
      <rect x={x - 58} y={-244} width={116} height={230} className="haustuer" />
      <rect x={x - 38} y={-220} width={76} height={74} className="scheibe" />
      <circle cx={x + 40} cy={-118} r={6} className="klinke" />
      {Array.from({ length: geschosse - 1 }, (_, i) => (
        <g key={i} className="fensterfront">
          <rect x={x - 40} y={boden(i + 1) - 105} width={80} height={110} className="scheibe" />
          <rect x={x - 40} y={boden(i + 1) - 105} width={80} height={110} className="sprosse" />
        </g>
      ))}
    </g>
  );
}

/** Erdgeschoss rechts ohne Wohnung: Tore zu Keller- und Fahrradräumen. */
function Nebenraeume({ h }: { h: HausBild }) {
  const drueber = h.wohnungen.find((w) => w.stapel === 1);
  if (!drueber) return null;
  const [a, b] = breite(drueber);
  const tore = Math.max(1, Math.min(3, Math.floor((b - a) / 360)));
  const abstand = (b - a) / tore;
  return (
    <g>
      {Array.from({ length: tore }, (_, i) => {
        const x = a + abstand * (i + 0.5) - 110;
        return (
          <g key={i} className="tor">
            <rect x={x} y={-226} width={220} height={226} />
            <path d={`M${x + 110} -226V0M${x} -170H${x + 220}M${x} -114H${x + 220}M${x} -58H${x + 220}`} />
          </g>
        );
      })}
    </g>
  );
}

function Satteldach({
  x0,
  x1,
  traufe,
  hoehe,
  farbe,
}: {
  x0: number;
  x1: number;
  traufe: number;
  hoehe: number;
  farbe: string;
}) {
  const reihen = Math.floor(hoehe / 46);
  return (
    <g>
      <rect x={x1 - 190} y={traufe - hoehe - 70} width={62} height={120} className="kamin" />
      <rect x={x0} y={traufe - hoehe} width={x1 - x0} height={hoehe} className={`dach-${farbe} strich`} />
      <path
        d={Array.from({ length: reihen }, (_, i) => `M${x0} ${traufe - (i + 0.8) * 46}H${x1}`).join('')}
        className="ziegelreihe"
      />
    </g>
  );
}

function Nachbar({ x, b, hoehe, nr }: { x: number; b: number; hoehe: number; nr: number }) {
  const geschosse = Math.max(2, Math.floor((hoehe - 40) / GESCHOSS));
  return (
    <g className="nachbarhaus">
      <rect
        x={x - 4}
        y={-hoehe - 170}
        width={b + 8}
        height={180}
        className={`dach-${nr % 2 ? 'schiefer' : 'rot'} strich`}
      />
      <rect x={x - 4} y={-hoehe} width={b + 8} height={hoehe} className={`wand-${(nr % 6) + 1} strich`} />
      {Array.from({ length: geschosse }, (_, i) => (
        <rect
          key={i}
          x={x + b / 2 - 48}
          y={-hoehe + 60 + (i * (hoehe - 60)) / geschosse}
          width={96}
          height={140}
          className="scheibe strich"
        />
      ))}
    </g>
  );
}

function Strassenbaum({ x, hoehe, ton }: { x: number; hoehe: number; ton: 1 | 2 }) {
  const r = Math.min(170, hoehe * 0.34);
  return (
    <g className={`baum ton-${ton}`}>
      <rect x={x - 11} y={-hoehe + r} width={22} height={hoehe - r} className="stamm" />
      <path d={krone(x, -hoehe + r, r)} className="krone" />
      <path d={krone(x - r * 0.25, -hoehe + r * 0.72, r * 0.5)} className="baum-licht" />
    </g>
  );
}
