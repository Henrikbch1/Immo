/** Vertrag der Unterlagen-Texte (Z25 T6). Läuft in den Tests, nicht beim Start der App. */
import { DOKUMENT_ARTEN, EXPOSE_BAUSTEINE, type StellenUrteil } from '@immo/sim-core';
import { z } from 'zod';
import { Stand, VaultLink } from './glossar.ts';

const Status = z.enum(['BELEGT', 'ABGELEITET', 'GESCHÄTZT', 'DESIGN']);
const Tag = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Prüfdatum JJJJ-MM-TT');
/** Immer mindestens drei, damit sich zwei Stapel nicht gleich lesen (`dokument.varianten`). */
const Fassungen = z.array(z.string().min(10).max(320)).min(3);

export const TextQuelle = z.object({
  vault: z.array(VaultLink).min(1),
  /** Paragrafen, auf die sich die Texte stützen. */
  recht: z.string().min(5).optional(),
  stand: Stand,
  geprueft: Tag,
});

const Aufloesung = z.string().min(15).max(420);
const Aufloesungen = z.object({
  WICHTIG: Aufloesung.optional(),
  STIMMT: Aufloesung.optional(),
  GUT_ZU_WISSEN: Aufloesung.optional(),
  HARMLOS: Aufloesung.optional(),
} satisfies Record<StellenUrteil, z.ZodType>);

export const StellenText = z.object({
  /** Stelle ohne Nummer, zum Beispiel `MIETVERTRAG.EINHEIT`. */
  id: z.string().regex(/^[A-Z_]+\.[A-Z_]+$/),
  titel: z.string().min(3).max(60),
  /** Klingen nach Dokument, also ohne du. Alle nennen dieselben Angaben. */
  fassungen: Fassungen,
  /** Was die Stelle wert ist, je möglichem Urteil. Spricht dich an. */
  aufloesung: Aufloesungen,
  /** Fehlt: Quelle und Status des Dokuments. */
  quelle: TextQuelle.optional(),
  status: Status.optional(),
});
export type StellenText = z.infer<typeof StellenText>;

export const DokumentText = z.object({
  art: z.enum(DOKUMENT_ARTEN),
  titel: z.string().min(5).max(60),
  kopf: z.string().min(5).max(120).optional(),
  /** Abweichend beim Mehrfamilienhaus. */
  titelHaus: z.string().min(5).max(60).optional(),
  kopfHaus: z.string().min(5).max(120).optional(),
  status: Status,
  quelle: TextQuelle,
  stellen: z.array(StellenText),
});
export type DokumentText = z.infer<typeof DokumentText>;

export const ExposeTexte = z.object({
  status: Status,
  quelle: z.string().min(10),
  geprueft: Tag,
  bausteine: z.record(
    z.enum(EXPOSE_BAUSTEINE),
    z.object({
      fassungen: Fassungen,
      /** Lernmodus: was die Formulierung verschweigt und womit du es prüfst. */
      erklaerung: z.string().min(20).max(300),
    }),
  ),
});
export type ExposeTexte = z.infer<typeof ExposeTexte>;
