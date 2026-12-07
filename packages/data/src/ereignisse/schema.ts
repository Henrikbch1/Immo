/**
 * Schema des Ereigniskatalogs (02 §2.15, Z11 T4). Ereignisse sind Daten: Auslöser, Bedingung, Optionen mit Folgenvorschau,
 * Frist und Standardfolge. Bedingungen sind strukturierte Ausdrücke, nie Text oder Code; Befehle stehen als Name mit
 * Platzhaltern (`$mv`), die Zuordnung zu `sim-core` prüft der Linter gegen eine übergebene Befehlsliste.
 */
import { z } from 'zod';
import { Status } from '../schema.ts';

/** Feldpfad wie `mv.rueckstandCent`: Kontextname, dann ein bis drei Segmente. */
export const Feldpfad = z
  .string()
  .regex(/^[a-z][A-Za-z0-9]*(\.[A-Za-z][A-Za-z0-9]*){1,3}$/, 'Feldpfad wie mv.rueckstandCent erwartet');
const Skalar = z.union([z.string(), z.number(), z.boolean()]);

export type Bedingung =
  | { op: 'gleich'; feld: string; wert: string | number | boolean }
  | { op: 'mindestens'; feld: string; wert: number }
  | { op: 'hoechstens'; feld: string; wert: number }
  | { op: 'und' | 'oder'; teile: Bedingung[] }
  | { op: 'nicht'; teil: Bedingung };

export const Bedingung: z.ZodType<Bedingung> = z.lazy(() =>
  z.discriminatedUnion('op', [
    z.object({ op: z.literal('gleich'), feld: Feldpfad, wert: Skalar }).strict(),
    z.object({ op: z.literal('mindestens'), feld: Feldpfad, wert: z.number() }).strict(),
    z.object({ op: z.literal('hoechstens'), feld: Feldpfad, wert: z.number() }).strict(),
    z.object({ op: z.enum(['und', 'oder']), teile: z.array(Bedingung).min(1) }).strict(),
    z.object({ op: z.literal('nicht'), teil: Bedingung }).strict(),
  ]),
);

export const KATALOG_KATEGORIEN = [
  'VERMIETUNG',
  'GEBAEUDE',
  'WEG',
  'VERSICHERUNG',
  'BETRIEB',
  'MARKT',
  'PERSON',
  'POLITIK',
  'STEUER',
] as const;
export const KatalogKategorie = z.enum(KATALOG_KATEGORIEN);

/**
 * Auslöser: `HAZARD` würfelt mit einer Rate je Monat, `ZUSTAND` prüft die Bedingung deterministisch, `TIMER` feuert zu einem
 * Termin, `KETTE` folgt einer Option, `EXTERN` kommt von einem Automaten aus Z7 bis Z10 (Katalog liefert Text und Optionen),
 * `POLITIK` aus dem Regelwerk (ab P5).
 */
export const AUSLOESER_TYPEN = ['HAZARD', 'ZUSTAND', 'TIMER', 'KETTE', 'EXTERN', 'POLITIK'] as const;

const Rate = z
  .object({
    /** Registry-Parameter der Rate in Basispunkten je Monat (`events.rate.<id>` oder ein Fachparameter). */
    param: z.string().min(1),
    /** Spanne der Unsicherheit in bp je Monat (von, bis); Pflicht, weil jede Rate eine Annahme ist. */
    spanne: z
      .object({ von: z.number().int().min(0), bis: z.number().int().min(0) })
      .strict()
      .optional(),
    /** Felder, deren Wert die Rate skaliert (Faktor aus der Welt, nie aus dem Zufall). */
    faktoren: z.array(Feldpfad).optional(),
  })
  .strict();

export const Ausloeser = z
  .object({
    typ: z.enum(AUSLOESER_TYPEN),
    bedingung: Bedingung.optional(),
    rate: Rate.optional(),
    cooldownMonate: z.number().int().min(0).default(0),
    einmalig: z.boolean().default(false),
    /** `KETTE`: Katalog-ID des Ereignisses, dessen Option dieses Ereignis auslöst. */
    nach: z.string().optional(),
    /** `EXTERN`: Nachrichten-Codes der Automaten, die dieser Eintrag beschreibt. */
    codes: z.array(z.string().min(1)).optional(),
    /** `TIMER`: Monat im Jahr (1 bis 12), in dem das Ereignis fällig ist. */
    monatImJahr: z.number().int().min(1).max(12).optional(),
  })
  .strict();

export const Option = z
  .object({
    id: z.string().regex(/^[a-z][A-Za-z0-9]*$/, 'Options-ID in camelCase'),
    bedingung: Bedingung.optional(),
    kosten: z
      .object({
        /** Aktionspunkte (Zeit des Spielers); 0, wenn die Option keine Zeit kostet. */
        ap: z.number().min(0),
        /** Registry-Parameter eines festen Geldbetrags in Cent. */
        geldParam: z.string().optional(),
      })
      .strict(),
    /** Befehl in `sim-core`; `keine` entscheidet nur die Nachricht. Argumente: `$name` aus dem Kontext oder Literale. */
    befehl: z.object({ typ: z.string().min(1), args: z.array(z.string()) }).strict(),
    folgenvorschau: z
      .object({
        erwartung: z.array(z.string().min(1)).min(1, 'Folgenvorschau fehlt'),
        /** Die Folge ist unsicher und die Vorschau zeigt eine Bandbreite statt eines Werts. */
        spanne: z.boolean(),
      })
      .strict(),
    /** Katalog-ID eines Folgeereignisses, das diese Option auslöst (Kette). */
    kette: z.string().optional(),
  })
  .strict();

export const Ereignis = z
  .object({
    id: z.string().regex(/^E-[A-Z0-9]+(-[a-z0-9]+)+$/, 'ID wie E-01-zahlungsverzug erwartet'),
    kategorie: KatalogKategorie,
    schema: z.literal(1),
    ausloeser: Ausloeser,
    /** Kontextnamen der Instanz (`mv`, `einheit`, `objekt`, …); `$name` in Befehlen verweist darauf. */
    kontext: z.array(z.string().regex(/^[a-z][A-Za-z0-9]*$/)).min(1),
    /** Zusätzliche Werte, die der Auslöser der Instanz mitgibt (z. B. `stundungMonate`); `$name` in Befehlen darf sie nutzen. */
    params: z.array(z.string().regex(/^[a-z][A-Za-z0-9]*$/)).optional(),
    stoppt: z.boolean(),
    text: z
      .object({
        titel: z.string().min(1),
        koerper: z.string().min(1),
        lerntext: z.string().min(1).optional(),
        wikilinks: z.array(z.string().min(1)).optional(),
      })
      .strict(),
    optionen: z.array(Option).min(1),
    frist: z
      .object({
        monate: z.number().int().min(0),
        standardOption: z.string().min(1),
      })
      .strict(),
    status: Status,
    quelle: z.string().min(1).optional(),
    luecke: z
      .string()
      .regex(/^(LR|L)-\d+/, 'Lückenverweis wie LR-37')
      .optional(),
    /** Höchstens so viele offene Instanzen dieses Eintrags je Objekt (Standard 1). */
    maxOffen: z.number().int().min(1).optional(),
    phase: z.string().min(1),
  })
  .strict();

export type Ereignis = z.infer<typeof Ereignis>;
export type EreignisOption = z.infer<typeof Option>;
export type EreignisAusloeser = z.infer<typeof Ausloeser>;
export const KatalogDatei = z.array(Ereignis);
