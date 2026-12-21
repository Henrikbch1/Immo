/**
 * Mikro-Lektion (03 S-35, Z20 T3): zwei bis vier Minuten, Schritte aus Daten. Rechnungen rufen nur Kernfunktionen aus
 * einer festen Liste (`KernFunktion`), die Lektion rechnet nichts selbst. Alle Schritte teilen einen Fall: das Beispiel
 * der Lektion oder, auf Wunsch, die eigenen Zahlen aus dem Spiel. Ein Regler ändert ein Feld dieses Falls.
 * Texte dürfen Glossar-Links als `[[begriff-id|Wort]]` enthalten.
 */
import { z } from 'zod';
import { BegriffId, LektionId, Stand, VaultLink } from './glossar.ts';

/** Felder des Falls: Beträge in ganzen Euro, Fläche in m², Sätze in Basispunkten. */
export const FallFeld = z.enum([
  'kaufpreis',
  'mieteMonat',
  'flaeche',
  'nichtUmlagefaehigMonat',
  'eigenkapital',
  'zinsBp',
  'tilgungBp',
  'anschlusszinsBp',
  'leerstandMonate',
  'ueberschussJahr',
  'einkommenJahr',
]);
export type FallFeld = z.infer<typeof FallFeld>;

export const KernFunktion = z.enum([
  'BIERDECKEL',
  'NETTORENDITE',
  'KAUFNEBENKOSTEN',
  'KASKADE',
  'RATE',
  'RESTSCHULD',
  'ANSCHLUSS',
  'HEBEL',
  'BANK_MINDESTRENDITE',
  'BELEIHUNG',
  'LEERSTAND',
  'RECHTSFORM',
]);
export type KernFunktion = z.infer<typeof KernFunktion>;

const Text = z.string().min(10).max(600);

export const LektionSchritt = z.discriminatedUnion('art', [
  z.object({ art: z.literal('TEXT'), text: Text }),
  z.object({
    art: z.literal('REGLER'),
    feld: FallFeld,
    beschriftung: z.string().min(3),
    spanne: z.tuple([z.number().int(), z.number().int()]),
    schritt: z.number().int().positive(),
    text: Text.optional(),
  }),
  z.object({
    art: z.literal('RECHNUNG'),
    funktion: KernFunktion,
    titel: z.string().min(3),
    text: Text.optional(),
  }),
  z.object({
    art: z.literal('FRAGE'),
    frage: z.string().min(10),
    antworten: z.array(z.string().min(1)).min(2).max(4),
    richtig: z.number().int().min(0),
    erklaerung: Text,
  }),
]);
export type LektionSchritt = z.infer<typeof LektionSchritt>;

export const Lektion = z.object({
  id: LektionId,
  nummer: z.number().int().min(1).max(29),
  titel: z.string().min(5),
  /** Kernaussage aus Recherche 14 §6, ein Satz. */
  kernaussage: z.string().min(20),
  minuten: z.number().int().min(2).max(4),
  /** Abweichungen vom Beispielfall der Akademie (`BEISPIEL_FALL`), etwa ein höherer Zins. */
  fall: z.partialRecord(FallFeld, z.number().int()).optional(),
  schritte: z.array(LektionSchritt).min(3).max(7),
  begriffe: z.array(BegriffId).min(1),
  quelle: z.object({
    vault: z.array(VaultLink).min(1),
    recherche: z.string().min(3),
    stand: Stand,
    /** Die Vault-Notiz nennt keinen Stand der Quelle; `stand` ist dann der Stand des Vault-Eintrags. */
    undatiert: z.literal(true).optional(),
  }),
});
export type Lektion = z.infer<typeof Lektion>;
