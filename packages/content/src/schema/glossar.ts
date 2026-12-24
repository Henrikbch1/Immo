/**
 * Glossar (03 S-34, Z20 T1): ein Begriff mit Kurzdefinition (ein bis drei Sätze), optionaler Formel mit Beispiel,
 * Rechtsgrundlage, Stand, verwandten Begriffen, Lektion und Vault-Quelle. Ein Glossar, eine Quelle: diese Datei.
 */
import { z } from 'zod';

export const BegriffId = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Begriff-ID in Kleinbuchstaben mit Bindestrich');
export const LektionId = z.string().regex(/^l(0[1-9]|[1-9]\d)$/, 'Lektions-ID l01 bis l99');
/** Stand als JJJJ-MM oder JJJJ-MM-TT. */
export const Stand = z.string().regex(/^\d{4}-\d{2}(-\d{2})?$/, 'Stand als JJJJ-MM oder JJJJ-MM-TT');
/** Vault-Verweis als Wikilink. */
export const VaultLink = z.string().regex(/^\[\[[^\]]+\]\]$/, 'Vault-Verweis als [[Notiz]]');

/** Quelle außerhalb des Vaults: amtliche Statistik, Gesetz oder Recherche. */
export const WebQuelle = z.object({
  titel: z.string().min(5),
  url: z.url({ protocol: /^https$/ }),
  stand: Stand,
  /** Nur aus einem Suchauszug bekannt, die Seite selbst war nicht abrufbar. */
  auszug: z.literal(true).optional(),
});
export type WebQuelle = z.infer<typeof WebQuelle>;

export const Begriff = z.object({
  id: BegriffId,
  wort: z.string().min(2),
  synonyme: z.array(z.string().min(2)),
  kurz: z.string().min(20).max(400),
  formel: z.object({ text: z.string().min(3), beispiel: z.string().min(3) }).optional(),
  rechtsgrundlage: z.string().min(3).optional(),
  stand: Stand,
  /** Fehlt: BELEGT. ABGELEITET oder GESCHÄTZT, wenn die Aussage über die Vault-Notiz hinausgeht (Fachprüfung Z20). */
  status: z.enum(['ABGELEITET', 'GESCHÄTZT']).optional(),
  /** Die Vault-Notiz nennt keinen Stand der Quelle; `stand` ist dann der Stand des Vault-Eintrags. */
  quelleUndatiert: z.literal(true).optional(),
  verwandt: z.array(BegriffId),
  lektion: LektionId.optional(),
  /** Leer nur, wenn `web` die Quelle nennt oder der Begriff eine Faustregel ist (`status` GESCHÄTZT). */
  vault: z.array(VaultLink),
  web: z.array(WebQuelle).optional(),
});
export type Begriff = z.infer<typeof Begriff>;
export type BegriffId = z.infer<typeof BegriffId>;
export type LektionId = z.infer<typeof LektionId>;
