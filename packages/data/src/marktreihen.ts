/**
 * Marktreihen für die historischen Szenarien (Z19 T1, 05 §5): Bauzins, Verbraucherpreise, Bestandsmieten und
 * Häuserpreisindex, geholt mit `tools/zeitreihen-bundesbank.mjs` von der Zeitreihen-Datenbank der Deutschen Bundesbank.
 * Werte sind ganzzahlig: Zinsen in Basispunkten, Indizes mal 100. Jede Reihe trägt Quelle, Stand, Lizenz und Status.
 */
import { z } from 'zod';
import bauzins10 from '../zeitreihen/bauzins10.json' with { type: 'json' };
import miete from '../zeitreihen/miete.json' with { type: 'json' };
import preis from '../zeitreihen/preis.json' with { type: 'json' };
import vpi from '../zeitreihen/vpi.json' with { type: 'json' };

const IsoDatum = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const Periode = z.string().regex(/^\d{4}-(0[1-9]|1[0-2]|Q[1-4])$/, 'Periode als JJJJ-MM oder JJJJ-Qn');

export const MarktReiheId = z.enum(['bauzins10', 'vpi', 'miete', 'preis']);
export type MarktReiheId = z.infer<typeof MarktReiheId>;

export const MarktReihe = z
  .object({
    id: MarktReiheId,
    schema: z.literal(1),
    titel: z.string().min(3),
    einheit: z.enum(['bp', 'index100']),
    frequenz: z.enum(['monat', 'quartal']),
    status: z.enum(['BELEGT', 'ABGELEITET', 'GESCHAETZT']),
    quelle: z.object({
      herausgeber: z.string().min(1),
      reihe: z.string().min(1),
      kurz: z.string().min(1),
      url: z.string().url(),
      lizenz: z.string().min(1),
      abgerufen_am: IsoDatum,
      stand: IsoDatum,
    }),
    hinweis: z.string().optional(),
    vorlaeufig: z.array(Periode).optional(),
    punkte: z.array(z.tuple([Periode, z.number().int().positive()])).min(1),
  })
  .superRefine((r, ctx) => {
    const quartal = r.frequenz === 'quartal';
    let vorher = '';
    for (const [i, [p]] of r.punkte.entries()) {
      if (p.includes('Q') !== quartal)
        ctx.addIssue({
          code: 'custom',
          path: ['punkte', i],
          message: `Periode ${p} passt nicht zu ${r.frequenz}`,
        });
      if (p <= vorher)
        ctx.addIssue({ code: 'custom', path: ['punkte', i], message: `Periode ${p} nicht aufsteigend` });
      vorher = p;
    }
  });
export type MarktReihe = z.infer<typeof MarktReihe>;

export class MarktReihenFehler extends Error {
  readonly meldungen: string[];
  constructor(meldungen: string[]) {
    super(`Marktreihe verletzt den Vertrag:\n${meldungen.join('\n')}`);
    this.name = 'MarktReihenFehler';
    this.meldungen = meldungen;
  }
}

export function ladeMarktReihe(roh: unknown): MarktReihe {
  const r = MarktReihe.safeParse(roh);
  if (r.success) return r.data;
  throw new MarktReihenFehler(r.error.issues.map((x) => `${x.path.join('.') || '(Datei)'}: ${x.message}`));
}

/** Alle Reihen des Datenpakets, geprüft. Fehlt eine Datei, fehlt die Reihe (Leerzustand der Szenarien). */
export const MARKTREIHEN: Readonly<Record<MarktReiheId, MarktReihe>> = {
  bauzins10: ladeMarktReihe(bauzins10),
  vpi: ladeMarktReihe(vpi),
  miete: ladeMarktReihe(miete),
  preis: ladeMarktReihe(preis),
};

/** Datenstand der Reihen: das älteste `stand` aller Reihen (ISO-Datum). */
export function marktreihenStand(
  reihen: Partial<Record<MarktReiheId, MarktReihe>> = MARKTREIHEN,
): string | null {
  const staende = Object.values(reihen).map((r) => r.quelle.stand);
  return staende.sort()[0] ?? null;
}
