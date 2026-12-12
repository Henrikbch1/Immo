/**
 * Harness-CLI (02 §4.1, Z16): `pnpm balance run --strategie flip --seeds 200 --jahre 20 [--out bericht.json]`.
 * `--gate` fährt das PR-Gate: flip und buy-hold-etw mit 200 Seeds über 20 Jahre, hochhebel (ein Lauf dauert ein Mehrfaches) mit
 * einem Zehntel der Seeds über 10 Jahre; `--strategie alle` fährt alle Bots.
 * Bandverletzung (R-01, R-02) ⇒ Exit 1. Die Laufzeit steht im Bericht; sie wird hier gemessen, nicht im Kern.
 */
import { writeFileSync } from 'node:fs';
import {
  aggregiere,
  BAENDER,
  pruefeBaender,
  pruefeKlumpen,
  STRATEGIEN,
  type StrategieId,
} from '../../packages/sim-core/src/index.ts';

export function laufe(args: string[]): number {
  const opt = (name: string, std: string) => {
    const i = args.indexOf(`--${name}`);
    return i >= 0 ? (args[i + 1] ?? std) : std;
  };
  const gate = args.includes('--gate');
  const seeds = Number(opt('seeds', gate ? '200' : '50'));
  const jahre = Number(opt('jahre', args.includes('--nightly') ? '15' : '20'));
  const nightly = args.includes('--nightly');
  const wahl = opt('strategie', gate ? 'gate' : nightly ? 'nightly' : 'flip');
  const liste: StrategieId[] =
    wahl === 'alle'
      ? [...STRATEGIEN]
      : wahl === 'gate'
        ? ['flip', 'buy-hold-etw', 'hochhebel']
        : wahl === 'nightly'
          ? ['buy-hold-etw', 'vorsichtig', 'streuung', 'mfh-klumpen', 'zufall']
          : [wahl as StrategieId];
  let verletzt = 0;
  let warnungen = 0;
  const bericht = [];
  const aggregate = new Map<StrategieId, ReturnType<typeof aggregiere>>();
  for (const st of liste) {
    const schwer = gate && st === 'hochhebel';
    const nSeeds = schwer ? Math.max(10, Math.round(seeds / 10)) : seeds;
    const nJahre = schwer ? Math.max(5, Math.round(jahre / 2)) : jahre;
    if (!STRATEGIEN.includes(st)) {
      console.error(`Unbekannte Strategie: ${st}`);
      return 2;
    }
    const t0 = process.hrtime.bigint();
    const a = aggregiere(st, nSeeds, nJahre);
    const dauerS = Number(process.hrtime.bigint() - t0) / 1e9;
    const pruef = pruefeBaender(a, BAENDER);
    aggregate.set(st, a);
    verletzt += pruef.filter((p) => !p.ok && p.band.blockiert).length;
    warnungen += pruef.filter((p) => !p.ok && !p.band.blockiert).length;
    bericht.push({ ...a, pruefsumme: undefined, dauerS, baender: pruef });
    console.log(
      `${st}: Mehrwert ggü. Nichtstun P10/P50/P90 = ${a.mehrwertBp.p10}/${a.mehrwertBp.p50}/${a.mehrwertBp.p90} bp des EK, Objekte P90 ${a.objekte.p90}, Invarianten verletzt ${a.invariantenVerletzt}, ${dauerS.toFixed(1)} s (${nSeeds} Seeds, ${nJahre} J.)`,
    );
    for (const p of pruef)
      console.log(`  ${p.ok ? 'ok' : p.band.blockiert ? 'VERLETZT' : 'WARNUNG'} ${p.band.id}: ${p.text}`);
  }
  const kl = aggregate.get('mfh-klumpen');
  const st = aggregate.get('streuung');
  if (kl && st) {
    const v = pruefeKlumpen(kl, st);
    if (!v.ok) warnungen += 1;
    console.log(`  ${v.ok ? 'ok' : 'WARNUNG'} ${v.id}: ${v.text}`);
  }
  if (warnungen > 0)
    console.log(`${warnungen} Warnung(en): Bandverletzung ohne Blockade, im Bericht begründen.`);
  const out = opt('out', '');
  if (out) writeFileSync(out, JSON.stringify(bericht, null, 2));
  return verletzt > 0 ? 1 : 0;
}
