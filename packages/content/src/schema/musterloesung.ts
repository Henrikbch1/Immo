/**
 * Musterlösung (01 §11): Schritte mit Erklärtext und einer Aktion, die der Kern auf den Spielstand anwendet. Die Zahlen
 * kommen aus dem Replay (`zahlen`), der Text enthält keine Fachzahlen. Eine Musterlösung ist ein Beispiel unter den
 * Annahmen des Szenarios, keine Empfehlung.
 */
import type { MusterAktion } from '@immo/sim-core';
import { z } from 'zod';

export const Aktion = z.discriminatedUnion('aktion', [
  z.object({ aktion: z.literal('HAUSHALT_BESTAETIGEN') }),
  z.object({ aktion: z.literal('ANGEBOT_WAEHLEN') }),
  z.object({ aktion: z.literal('BESICHTIGEN') }),
  z.object({ aktion: z.literal('UNTERLAGEN_ANFORDERN') }),
  z.object({ aktion: z.literal('KAUFANGEBOT') }),
  z.object({
    aktion: z.literal('KREDIT_ANFRAGEN'),
    beleihungBp: z.number().int().min(1).max(10_000),
    zinsbindungJahre: z.union([z.literal(5), z.literal(10), z.literal(15), z.literal(20)]),
    tilgungBp: z.number().int().min(100).max(1_000),
  }),
  z.object({ aktion: z.literal('KREDIT_ANNEHMEN') }),
  z.object({ aktion: z.literal('BEURKUNDEN') }),
  z.object({ aktion: z.literal('INSERIEREN') }),
  z.object({ aktion: z.literal('BEWERBER_PRUEFEN') }),
  z.object({ aktion: z.literal('MIETVERTRAG_SCHLIESSEN') }),
  z.object({ aktion: z.literal('NKA_ERSTELLEN') }),
  z.object({ aktion: z.literal('NKA_VERSENDEN') }),
  z.object({ aktion: z.literal('STEUER_ABGEBEN') }),
  z.object({ aktion: z.literal('MIETERHOEHUNG_VERLANGEN') }),
  z.object({ aktion: z.literal('ANSCHLUSS_WAEHLEN') }),
  z.object({ aktion: z.literal('GEGENANGEBOT_ANNEHMEN') }),
  z.object({ aktion: z.literal('GUTACHTEN_BEAUFTRAGEN') }),
  z.object({ aktion: z.literal('LEBENSHALTUNG_AENDERN'), faktorBp: z.number().int().min(5_000).max(30_000) }),
  z.object({
    aktion: z.literal('WARTEN'),
    bis: z.enum([
      'KREDITANTWORT',
      'NOTARTERMIN',
      'UEBERGABE',
      'BEWERBER',
      'PRUEFUNG',
      'MIETBEGINN',
      'NKA_FAELLIG',
      'NKA_ZUGANG',
      'STEUERBESCHEID',
      'ERHOEHUNG_ANTWORT',
      'ERHOEHUNG_WIRKSAM',
      'ANSCHLUSS_FENSTER',
      'ANSCHLUSS_WIRKT',
      'GUTACHTEN',
      'CHALLENGE_ENDE',
    ]),
    hoechstensMonate: z.number().int().min(1).max(84),
  }),
]) satisfies z.ZodType<MusterAktion>;

/** Eine Zahl des Schritts: der Schlüssel kommt aus dem Ergebnis des Kerns (`MusterZahlen`), die Beschriftung aus dem Inhalt. */
export const SchrittZahl = z.object({
  schluessel: z.string().regex(/^[a-zA-Z]+$/),
  titel: z.string().min(2),
  einheit: z.enum(['EURO', 'BP', 'MONATE', 'JAHRE']),
  /** Worauf sich der Wert bezieht; ohne Angabe einmalig. */
  zeit: z.enum(['MONAT', 'JAHR', 'EINMALIG']).optional(),
});

export const Schritt = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  titel: z.string().min(3),
  /** Vorgerechnet beim ersten Auftreten (03 §3.8.3). */
  text: z.string().min(10),
  /** Verkürzt beim zweiten Auftreten. */
  kurz: z.string().min(5),
  aktion: Aktion,
  zahlen: z.array(SchrittZahl).max(4),
  /** Sorgfaltsschritte (Besichtigung, Unterlagen) bleiben auch bei ausgeblendeter Hilfe als Merkzeile stehen. */
});
export type Schritt = z.infer<typeof Schritt>;

export const Musterloesung = z.object({
  /** Satz, der die Annahmen nennt („unter diesen Annahmen“). */
  annahmen: z.string().min(20),
  schritte: z.array(Schritt).min(1).max(14),
});
export type Musterloesung = z.infer<typeof Musterloesung>;
