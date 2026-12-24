/**
 * Mikro-Lektion (03 S-35, Z20 T3): zwei bis vier Minuten, Schritte aus Daten. Rechnungen rufen nur Kernfunktionen aus
 * einer festen Liste (`KernFunktion`), die Lektion rechnet nichts selbst. Alle Schritte teilen einen Fall: das Beispiel
 * der Lektion oder, auf Wunsch, die eigenen Zahlen aus dem Spiel. Ein Regler ändert ein Feld dieses Falls.
 * Zeichnungen (`PLAN`, `SUCHBILD`, `VERGLEICH`) kommen aus dem Grundriss-Generator: Die Daten nennen nur Fläche, Baujahr und
 * Kennung. Was am Schnitt gut oder schlecht ist, misst `bewerteSchnitt`, nicht die Lektion.
 * Texte dürfen Glossar-Links als `[[begriff-id|Wort]]` enthalten.
 */
import { z } from 'zod';
import { BegriffId, LektionId, Stand, VaultLink, WebQuelle } from './glossar.ts';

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

/** Bereiche der Akademie (13 §4 Paket 6) in der Reihenfolge der Seite. */
export const LektionBereich = z.enum([
  'RECHNEN',
  'WOHNUNG',
  'LAGE',
  'VERMIETEN',
  'UNTERLAGEN',
  'FINANZIEREN',
]);
export type LektionBereich = z.infer<typeof LektionBereich>;

/** Beispielwohnung aus dem Generator; dieselben Angaben ergeben immer dieselbe Zeichnung. */
export const PlanBeispiel = z.object({
  id: z.string().regex(/^p\d+$/, 'Kennung p0, p1, …'),
  flaecheM2x100: z.number().int().min(2_500).max(15_000),
  baujahr: z.number().int().min(1870).max(2026),
  bremen: z.literal(true).optional(),
});
export type PlanBeispiel = z.infer<typeof PlanBeispiel>;

/** Woran sich zwei Wohnungen unterscheiden: ein Merkmal des Schnitts, der ganze Schnitt oder die Zahl der Zimmer. */
export const VergleichKriterium = z.enum([
  'GESAMT',
  'ZIMMER',
  'FORM',
  'WEGE',
  'LICHT',
  'FLUR',
  'BAD',
  'BALKON',
  'MOEBEL',
]);
export type VergleichKriterium = z.infer<typeof VergleichKriterium>;

/** Was im Suchbild zu finden ist; die Lösung misst `sucheRaeume` in der Zeichnung. */
export const SuchZiel = z.enum(['GEFANGEN', 'DUNKEL', 'SCHLAUCH']);
export type SuchZiel = z.infer<typeof SuchZiel>;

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
  /** Merkliste: kurze Punkte mit Erklärung. */
  z.object({
    art: z.literal('LISTE'),
    titel: z.string().min(3),
    punkte: z
      .array(z.object({ titel: z.string().min(3), text: z.string().min(10).max(240) }))
      .min(2)
      .max(7),
  }),
  z.object({
    art: z.literal('TABELLE'),
    titel: z.string().min(3),
    kopf: z.array(z.string().min(1)).min(2).max(4),
    zeilen: z
      .array(z.array(z.string().min(1)))
      .min(2)
      .max(8),
    text: Text.optional(),
  }),
  z.object({
    art: z.literal('PLAN'),
    titel: z.string().min(3),
    plan: PlanBeispiel,
    text: Text,
    /** Raum, den die Zeichnung hervorhebt. */
    hervor: z.string().optional(),
    /** Uhrzeit wählbar, die Zeichnung zeigt die Sonne auf dem Boden. */
    sonne: z.literal(true).optional(),
    /** Was am Schnitt auffällt, darunter als Liste. */
    befunde: z.literal(true).optional(),
  }),
  z.object({
    art: z.literal('SUCHBILD'),
    frage: z.string().min(10),
    plan: PlanBeispiel,
    suche: SuchZiel,
    erklaerung: Text,
  }),
  z.object({
    art: z.literal('VERGLEICH'),
    frage: z.string().min(10),
    a: PlanBeispiel,
    b: PlanBeispiel,
    richtig: z.enum(['A', 'B']),
    kriterium: VergleichKriterium,
    erklaerung: Text,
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
  nummer: z.number().int().min(1).max(99),
  bereich: LektionBereich,
  titel: z.string().min(5),
  /** Kernaussage aus Recherche 14 §6, ein Satz. */
  kernaussage: z.string().min(20),
  minuten: z.number().int().min(2).max(4),
  /** Abweichungen vom Beispielfall der Akademie (`BEISPIEL_FALL`), etwa ein höherer Zins. */
  fall: z.partialRecord(FallFeld, z.number().int()).optional(),
  schritte: z.array(LektionSchritt).min(3).max(8),
  begriffe: z.array(BegriffId).min(1),
  quelle: z.object({
    /** Vault und Web dürfen einzeln leer sein, nicht beide. */
    vault: z.array(VaultLink),
    web: z.array(WebQuelle).optional(),
    recherche: z.string().min(3),
    stand: Stand,
    /** Die Vault-Notiz nennt keinen Stand der Quelle; `stand` ist dann der Stand des Vault-Eintrags. */
    undatiert: z.literal(true).optional(),
    /** Was in der Lektion Faustregel oder eigene Einschätzung ist, als Satz für die Fußzeile. */
    geschaetzt: z.string().min(10).max(300).optional(),
  }),
});
export type Lektion = z.infer<typeof Lektion>;
