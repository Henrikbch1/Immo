/** Vertrag der Politik-Ereignisse (Schema). Läuft in den Tests, nicht beim Start der App. */
import { z } from 'zod';
import { Monat } from './szenario.ts';

export const PolitikPhase = z.enum(['ANKUENDIGUNG', 'BESCHLUSS', 'INKRAFT', 'UEBERGANG', 'AUSLAUF']);

export const Politik = z
  .object({
    id: z.string().regex(/^[a-z0-9][a-z0-9-]{2,39}$/),
    titel: z.string().min(5),
    bereich: z.string().min(2),
    gebiet: z.string().min(2),
    phasen: z
      .array(
        z.object({
          phase: PolitikPhase,
          monat: Monat,
          text: z.string().min(10),
          quelle: z.string().min(5),
          status: z.enum(['BELEGT', 'ABGELEITET', 'GESCHAETZT']),
        }),
      )
      .min(1),
  })
  .superRefine((p, ctx) => {
    const reihenfolge = PolitikPhase.options;
    for (let i = 1; i < p.phasen.length; i++) {
      const a = p.phasen[i - 1];
      const b = p.phasen[i];
      if (a && b && (b.monat < a.monat || reihenfolge.indexOf(b.phase) <= reihenfolge.indexOf(a.phase)))
        ctx.addIssue({ code: 'custom', path: ['phasen', i], message: 'Phasen nicht in Reihenfolge' });
    }
    for (const [i, ph] of p.phasen.entries())
      if (ph.phase === 'ANKUENDIGUNG' && /beschlossen(?!\s+ist\s+noch\s+nichts)/i.test(ph.text))
        ctx.addIssue({
          code: 'custom',
          path: ['phasen', i, 'text'],
          message: 'Ankündigung behauptet einen Beschluss',
        });
  });
export type Politik = z.infer<typeof Politik>;
