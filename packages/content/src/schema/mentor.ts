/**
 * Mentor v1 (03 O-03, Z20 T6): vorgefertigte, fachlich geprüfte Textbausteine mit Auslöser-Thema. Der Mentor erklärt
 * und fragt, er wählt nie eine Option vor (AK-O03-1). Jeder Baustein trägt Quelle und Prüfdatum (AK-O03-5).
 */
import { z } from 'zod';
import { LektionId, Stand, VaultLink } from './glossar.ts';

export const ThemaId = z.enum([
  'KAUF_OHNE_RESERVE',
  'BINDUNG_OHNE_ANSCHLUSS',
  'FRUEHWARNUNG',
  'MIETERHOEHUNG_ZULAESSIG',
]);
export type ThemaId = z.infer<typeof ThemaId>;

/** Was der Mentor je Hilfestufe tut (03 O-03 Tabelle „Kalibrierung“). */
export const Reaktion = z.enum(['HINWEIS_PRUEFFRAGEN', 'HINWEIS', 'AUS']);
export type Reaktion = z.infer<typeof Reaktion>;

/** Bereich der App, auf den ein Verweis zeigt (Pfad unter `/spiel/$spielId/`). */
export const BereichPfad = z.string().regex(/^[a-z][a-z0-9/-]*$/, 'Pfad unter /spiel/$spielId/');

const Pruefdatum = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Prüfdatum JJJJ-MM-TT');

const MentorQuelle = z.object({
  vault: z.array(VaultLink).min(1),
  /** Stand der Fachaussage laut Vault. */
  stand: Stand,
  /** Die Vault-Notiz nennt keinen Stand der Quelle; `stand` ist dann der Stand des Vault-Eintrags. */
  undatiert: z.literal(true).optional(),
  /** Tag der Prüfung des Textes gegen den Vault. */
  geprueft: Pruefdatum,
});

export const MentorPrueffrage = z.object({
  frage: z.string().min(10).max(160),
  /** Wo die Antwort steht, als Satz; auf Wunsch aufgeklappt. */
  antwort: z.string().min(10).max(300),
  ziel: z.object({ pfad: BereichPfad, beschriftung: z.string().min(3).max(40) }).optional(),
});

export const MentorThema = z.object({
  id: ThemaId,
  titel: z.string().min(5).max(60),
  /** Der Hinweis selbst, höchstens drei Sätze, Glossar-Links `[[id|Wort]]` erlaubt. */
  hinweis: z.string().min(20).max(360),
  /** Antwort auf „Warum zeigst du mir das?“: der Auslöser in Worten. */
  warum: z.string().min(20).max(300),
  pruefFragen: z.array(MentorPrueffrage).min(2).max(3),
  lektion: LektionId.optional(),
  reaktion: z.object({ lernmodus: Reaktion, standard: Reaktion, profi: Reaktion }),
  quelle: MentorQuelle,
});
export type MentorThema = z.infer<typeof MentorThema>;

/** „Was kann ich hier tun?“ je Bereich (Panel-Block 1). */
export const MentorKontext = z.object({
  bereich: z.string().regex(/^[a-z]+$/),
  punkte: z
    .array(z.object({ text: z.string().min(10).max(160), ziel: BereichPfad.optional() }))
    .min(3)
    .max(5),
  lektion: LektionId.optional(),
});
export type MentorKontext = z.infer<typeof MentorKontext>;

/** Dämpfung (03 O-03): Zahlen der Gestaltung, Status DESIGN. */
export const MentorDaempfung = z.object({
  status: z.literal('DESIGN'),
  quelle: z.string().min(5),
  jeBesuch: z.number().int().min(1).max(1),
  jeMonat: z.number().int().min(1).max(5),
  /** Ein Thema, das so oft ohne Folgeproblem erledigt wurde, zeigt im Standard keinen Hinweis mehr. */
  kompetenz: z.number().int().min(1).max(10),
  /** „Kauf ohne Reserve“ gilt so viele Monate nach dem Nutzen-Lasten-Wechsel. */
  kaufFensterMonate: z.number().int().min(1).max(12),
  /** „Bindungsende ohne Anschluss“ ab so vielen Monaten vor dem Bindungsende. */
  bindungVorlaufMonate: z.number().int().min(1).max(36),
});
export type MentorDaempfung = z.infer<typeof MentorDaempfung>;
