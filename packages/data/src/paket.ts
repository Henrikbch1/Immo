/** Zusammenfuehrung der Rohdateien zu einem Datenpaket inkl. Referenzpruefung. */
import { z } from 'zod';
import {
  GlossarDatei,
  KennzahlenDatei,
  Manifest,
  ParameterDatei,
  QuellenDatei,
  RegelnDatei,
  RegionenDatei,
  Zeitreihe,
} from './schema.ts';

export interface RohExport {
  manifest: unknown;
  quellen: unknown;
  regionen: unknown;
  kennzahlen: unknown;
  regeln: unknown;
  parameter: unknown;
  zeitreihen: unknown[];
  glossar: unknown;
}

export const Datenpaket = z.object({
  version: z.string().min(1),
  manifest: Manifest,
  quellen: QuellenDatei,
  regionen: RegionenDatei,
  kennzahlen: KennzahlenDatei,
  regeln: RegelnDatei,
  parameter: ParameterDatei,
  zeitreihen: z.array(Zeitreihe),
  glossar: GlossarDatei,
});
export type Datenpaket = z.infer<typeof Datenpaket>;

export class DatenFehler extends Error {
  readonly meldungen: string[];
  constructor(meldungen: string[]) {
    super(`Datenvertrag verletzt:\n${meldungen.join('\n')}`);
    this.name = 'DatenFehler';
    this.meldungen = meldungen;
  }
}

/** Validiert alle Dateien (Zod), prueft Referenzen und liefert das Datenpaket. Wirft DatenFehler. */
export function baueDatenpaket(version: string, roh: RohExport): Datenpaket {
  const meldungen: string[] = [];
  const pruefe = <T extends z.ZodType>(name: string, schema: T, daten: unknown): z.infer<T> | undefined => {
    const r = schema.safeParse(daten);
    if (r.success) return r.data;
    for (const i of r.error.issues) meldungen.push(`${name}/${i.path.join('.')}: ${i.message}`);
    return undefined;
  };
  const manifest = pruefe('manifest', Manifest, roh.manifest);
  const quellen = pruefe('quellen', QuellenDatei, roh.quellen);
  const regionen = pruefe('regionen', RegionenDatei, roh.regionen);
  const kennzahlen = pruefe('kennzahlen', KennzahlenDatei, roh.kennzahlen);
  const regeln = pruefe('regeln', RegelnDatei, roh.regeln);
  const parameter = pruefe('parameter', ParameterDatei, roh.parameter);
  const zeitreihen = roh.zeitreihen.map((z, i) => pruefe(`zeitreihen[${i}]`, Zeitreihe, z));
  const glossar = pruefe('glossar', GlossarDatei, roh.glossar);

  if (
    !(manifest && quellen && regionen && kennzahlen && regeln && parameter && glossar) ||
    zeitreihen.some((z) => !z)
  ) {
    throw new DatenFehler(meldungen);
  }
  const zr = zeitreihen.filter((z) => z !== undefined);

  const quellIds = new Set(quellen.map((q) => q.quelle_id));
  const regionIds = new Set(regionen.map((r) => r.id));
  const einmalig = (name: string, ids: string[]) => {
    if (new Set(ids).size !== ids.length) meldungen.push(`${name}: doppelte IDs`);
  };
  einmalig('quellen', [...quellIds]);
  einmalig(
    'regionen',
    regionen.map((r) => r.id),
  );
  einmalig(
    'regeln',
    regeln.map((r) => r.regel_id),
  );
  einmalig(
    'parameter',
    parameter.map((p) => p.id),
  );
  for (const r of regionen) {
    if (r.parent_id !== null && !regionIds.has(r.parent_id))
      meldungen.push(`regionen ${r.id}: parent_id ${r.parent_id} unbekannt`);
  }
  for (const k of kennzahlen) {
    if (!regionIds.has(k.region_id))
      meldungen.push(`kennzahlen ${k.kennzahl}: region_id ${k.region_id} unbekannt`);
    if (!quellIds.has(k.quelle_id))
      meldungen.push(`kennzahlen ${k.kennzahl}: quelle_id ${k.quelle_id} unbekannt`);
  }
  for (const r of regeln) {
    if (!quellIds.has(r.quelle_id))
      meldungen.push(`regeln ${r.regel_id}: quelle_id ${r.quelle_id} unbekannt`);
  }
  for (const p of parameter) {
    for (const q of p.quellen)
      if (!quellIds.has(q)) meldungen.push(`parameter ${p.id}: quelle ${q} unbekannt`);
  }
  for (const z of zr) {
    if (!quellIds.has(z.quelle_id)) meldungen.push(`zeitreihen ${z.id}: quelle_id ${z.quelle_id} unbekannt`);
  }
  if (meldungen.length > 0) throw new DatenFehler(meldungen);

  return { version, manifest, quellen, regionen, kennzahlen, regeln, parameter, zeitreihen: zr, glossar };
}
