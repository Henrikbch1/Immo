/** Vertrag der Marktreihen (Schema). Läuft in den Tests, nicht beim Start der App. */
import { z } from 'zod';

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
