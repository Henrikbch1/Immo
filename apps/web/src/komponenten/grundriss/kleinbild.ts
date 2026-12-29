/**
 * Kleine Zeichnung zu einem Angebot für Listen (Z28 T7): bei einer Wohnung der Grundriss, bei einem Haus die Straßenseite. Ein Plan
 * kostet einige Millisekunden, darum entstehen die Bilder nacheinander, wenn der Browser nichts zu tun hat, und nur für Zeilen,
 * die gerade zu sehen sind. Gerechnet wird je Angebot einmal.
 */
import { type HausBild, type ObjektBild, type PlanAngebot, type Rechteck, zimmerVon } from '@immo/sim-core';
import { useEffect, useState } from 'react';
import { planAus } from './PlanAnsicht.tsx';

export interface Kleinbild {
  viewBox: string;
  /** Wände, Fassade und Dach: gefüllt in Tusche. */
  tusche: string;
  /** Räume, Fenster und Türen: aus der Tusche ausgeschnitten. */
  offen: string;
  /** Scheiben in den Fenstern der Wohnung, bei Häusern leer. */
  glas: string;
  /** Balkon als Umriss, bei Häusern leer. */
  balkon: string;
  /** „3 Zimmer“ oder „4 Geschosse“. */
  text: string;
}

const GESCHOSS = 290;
const SOCKEL = 60;

const kasten = (r: Rechteck) => `M${r.x} ${r.y}h${r.b}v${r.t}h${-r.b}Z`;
const zug = (p: readonly (readonly [number, number])[]) => `M${p.map((q) => q.join(' ')).join('L')}Z`;

/** Quadrat um die Zeichnung, damit alle Bilder gleich groß im Raster sitzen. */
function quadrat(x0: number, y0: number, x1: number, y1: number): string {
  const seite = Math.max(x1 - x0, y1 - y0) * 1.04;
  return [(x0 + x1 - seite) / 2, (y0 + y1 - seite) / 2, seite, seite].map(Math.round).join(' ');
}

function wohnung({ grundriss: g }: ObjektBild): Kleinbild {
  const xs = g.umriss.map((p) => p[0]);
  const ys = g.umriss.map((p) => p[1]);
  const k = g.balkon;
  const n = zimmerVon(g).length;
  return {
    viewBox: quadrat(
      Math.min(...xs, k?.x ?? 0),
      Math.min(...ys, k?.y ?? 0),
      Math.max(...xs, k ? k.x + k.b : 0),
      Math.max(...ys, k ? k.y + k.t : 0),
    ),
    tusche: zug(g.umriss),
    offen: [...g.raeume.flatMap((r) => [r, ...(r.dazu ?? [])]), ...g.tueren, ...g.fenster]
      .map(kasten)
      .join(''),
    glas: g.fenster
      .map((f) => (f.lage === 'W' ? `M${f.x} ${f.y + f.t / 2}h${f.b}` : `M${f.x + f.b / 2} ${f.y}v${f.t}`))
      .join(''),
    balkon: k ? kasten(k) : '',
    text: `${n}\u00a0Zimmer`,
  };
}

function haus(h: HausBild): Kleinbild {
  const xs = h.umriss.map((p) => p[0]);
  const [x0, x1] = [Math.min(...xs), Math.max(...xs)];
  const traufe = -(SOCKEL + h.geschosse * GESCHOSS) - 10;
  const sattel = h.lageplan.haeuser.find((q) => q.art === 'EIGEN')?.sattel;
  const first = traufe - (sattel ? Math.min(430, Math.max(260, sattel.t * 0.34)) : 40);
  const mitte = h.treppenhaus.x + h.treppenhaus.b / 2;
  const dach: [number, number][] = sattel
    ? [
        [x0 - 25, traufe],
        [x0 + 120, first],
        [x1 - 120, first],
        [x1 + 25, traufe],
      ]
    : [
        [x0 - 12, traufe],
        [x0 - 12, first],
        [x1 + 12, first],
        [x1 + 12, traufe],
      ];
  const fenster = h.wohnungen.flatMap((w) =>
    w.grundriss.fenster
      .filter((f) => f.seite === 'STRASSE')
      .map((f) => ({ x: f.x, y: -(SOCKEL + w.etage * GESCHOSS) - 235, b: f.b, t: 150 })),
  );
  return {
    viewBox: quadrat(x0, first, x1, 0),
    tusche: `${zug(dach)}${kasten({ x: x0, y: traufe, b: x1 - x0, t: -traufe })}`,
    offen: [...fenster, { x: mitte - 55, y: -240, b: 110, t: 240 }].map(kasten).join(''),
    glas: '',
    balkon: '',
    text: h.geschosse === 1 ? '1\u00a0Geschoss' : `${h.geschosse}\u00a0Geschosse`,
  };
}

export function kleinbildAus(seed: string, a: PlanAngebot): Kleinbild {
  const p = planAus(seed, a);
  return p.art === 'MFH' ? haus(p.bild) : wohnung(p.bild);
}

const fertig = new Map<string, Kleinbild>();
type Auftrag = { schluessel: string; seed: string; angebot: PlanAngebot; melde: (b: Kleinbild) => void };
let schlange: Auftrag[] = [];
let laeuft = false;

type Frist = { timeRemaining: () => number };
const inRuhe = (f: (frist: Frist) => void) =>
  typeof requestIdleCallback === 'function'
    ? requestIdleCallback(f, { timeout: 500 })
    : setTimeout(() => f({ timeRemaining: () => 0 }), 16);

function arbeite(frist: Frist): void {
  do {
    const a = schlange.shift();
    if (!a) break;
    const bild = fertig.get(a.schluessel) ?? kleinbildAus(a.seed, a.angebot);
    fertig.set(a.schluessel, bild);
    a.melde(bild);
  } while (frist.timeRemaining() > 12);
  laeuft = schlange.length > 0;
  if (laeuft) inRuhe(arbeite);
}

/** Das Bild zum Angebot, `null` bis es gezeichnet ist. Verlässt die Zeile den Bildschirm vorher, entfällt der Auftrag. */
export function useKleinbild(seed: string, angebot: PlanAngebot): Kleinbild | null {
  const schluessel = `${seed}|${angebot.id}`;
  const [bild, setBild] = useState<{ schluessel: string; b: Kleinbild } | null>(null);
  const da = fertig.get(schluessel) ?? (bild?.schluessel === schluessel ? bild.b : null);
  const offen = da === null;
  // Der Schlüssel steht für Seed und Angebot, das Exposé eines Angebots ändert sich nie.
  useEffect(() => {
    if (!offen) return;
    const auftrag: Auftrag = {
      schluessel,
      seed,
      angebot,
      melde: (b) => setBild({ schluessel, b }),
    };
    schlange.push(auftrag);
    if (!laeuft) {
      laeuft = true;
      inRuhe(arbeite);
    }
    return () => {
      schlange = schlange.filter((x) => x !== auftrag);
    };
  }, [schluessel, offen]);
  return da;
}
