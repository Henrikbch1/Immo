/**
 * Mentor v1 (03 O-03, Z20 T6): Themen, Kontext je Bereich und Dämpfung. Schema und Linter liegen in `mentorPruefung.ts` und
 * laufen in den Tests, nicht bei jedem Start (P-03): Der Linter verbietet Ratschläge („du solltest“, „wir empfehlen“) und
 * Sie-Anrede (AK-O03-1); Quelle und Prüfdatum sind Pflicht im Schema (AK-O03-5).
 */
import daempfungRoh from '../daten/mentor/daempfung.json' with { type: 'json' };
import kontextRoh from '../daten/mentor/kontext.json' with { type: 'json' };
import themenRoh from '../daten/mentor/themen.json' with { type: 'json' };
import type { MentorDaempfung, MentorKontext, MentorThema, ThemaId } from './schema/mentor.ts';

export const MENTOR = {
  themen: Object.fromEntries((themenRoh as MentorThema[]).map((t) => [t.id, t])) as Readonly<
    Record<ThemaId, MentorThema>
  >,
  kontext: kontextRoh as MentorKontext[],
  daempfung: daempfungRoh as MentorDaempfung,
};

/** Kontext „Was kann ich hier tun?“ für einen Bereich, sonst der allgemeine. */
export function mentorKontext(bereich: string | null): MentorKontext {
  return (
    MENTOR.kontext.find((k) => k.bereich === bereich) ??
    (MENTOR.kontext.find((k) => k.bereich === 'allgemein') as MentorKontext)
  );
}
