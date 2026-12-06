/**
 * Regelauflöser (02 §2.14, INV-28): alle Regeln, die am Stichtag gelten und deren ARS-Präfix passt; das längste Präfix
 * gewinnt, bei Gleichstand die höhere `prio`, dann das jüngere `gueltigAb`, zuletzt die kleinere Id (damit das
 * Ergebnis nicht von der Reihenfolge der Liste abhängt). Ohne Treffer greift die Bundesregel, sonst der Parameter.
 */
import type { MonthIndex } from '../kern/kalender.ts';
import { parameter } from '../parameter/parameter.ts';
import type { RegelParameterId } from './parameter.ts';
import type { RegelHerkunft, RegelStatisch, RegelThema, RegelTreffer } from './typen.ts';

function gilt(r: RegelStatisch, thema: RegelThema, ars: string, stichtag: MonthIndex): number {
  if (r.thema !== thema || r.gueltigAb > stichtag) return -1;
  if (r.gueltigBis !== undefined && stichtag >= r.gueltigBis) return -1;
  let laenge = -1;
  for (const p of r.arsPraefixe) if (ars.startsWith(p) && p.length > laenge) laenge = p.length;
  return laenge;
}

function bester(
  regeln: readonly RegelStatisch[],
  thema: RegelThema,
  ars: string,
  stichtag: MonthIndex,
): RegelStatisch | undefined {
  let best: RegelStatisch | undefined;
  let bestLaenge = -1;
  for (const r of regeln) {
    const laenge = gilt(r, thema, ars, stichtag);
    if (laenge < 0) continue;
    const besser =
      best === undefined ||
      laenge > bestLaenge ||
      (laenge === bestLaenge &&
        (r.prio > best.prio ||
          (r.prio === best.prio &&
            (r.gueltigAb > best.gueltigAb || (r.gueltigAb === best.gueltigAb && r.id < best.id)))));
    if (besser) {
      best = r;
      bestLaenge = laenge;
    }
  }
  return best;
}

function treffer(r: RegelStatisch, herkunft: RegelHerkunft, ars: string): RegelTreffer {
  const ebene = herkunft === 'BUND' ? 'Bundesregel' : 'Regel';
  return {
    thema: r.thema,
    wert: r.wert,
    einheit: r.einheit,
    herkunft,
    regelId: r.id,
    paramRef: r.id,
    quelle: r.quelle,
    status: r.status,
    stand: r.stand,
    ...(r.konflikt !== undefined ? { konflikt: r.konflikt } : {}),
    erklaerung: `${ebene} ${r.id} für ${ars}: ${r.quelle} (Stand ${r.stand}).${r.konflikt !== undefined ? ` Konflikt: ${r.konflikt}` : ''}`,
  };
}

export function regelAufloesen(
  regeln: readonly RegelStatisch[],
  bundesregeln: readonly RegelStatisch[],
  thema: RegelThema,
  ars: string,
  stichtag: MonthIndex,
): RegelTreffer {
  const region = bester(regeln, thema, ars, stichtag);
  if (region) return treffer(region, 'REGION', ars);
  const bund = bester(bundesregeln, thema, ars, stichtag);
  if (bund) return treffer(bund, 'BUND', ars);
  const id = `rules.default.${thema}` as RegelParameterId;
  const p = parameter(id);
  return {
    thema,
    wert: p.wert,
    einheit: p.einheit === 'bp' ? 'bp' : p.einheit === 'jahre' ? 'jahre' : 'flag',
    herkunft: 'DEFAULT',
    regelId: id,
    paramRef: id,
    quelle: p.quelle,
    status: p.status,
    stand: p.stand,
    erklaerung: `Keine Regel für ${ars}, Rückfall auf ${id} (${p.status}, Stand ${p.stand}).`,
  };
}
