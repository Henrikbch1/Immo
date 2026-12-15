/**
 * Mentor v1 (03 O-03, Z20 T6): Themen, Kontext je Bereich und Dämpfung, geprüft gegen Schema und Linter. Der Linter
 * verbietet Ratschläge („du solltest“, „wir empfehlen“) und Sie-Anrede (AK-O03-1); Quelle und Prüfdatum sind Pflicht
 * im Schema (AK-O03-5).
 */

import type { z } from 'zod';
import daempfungRoh from '../daten/mentor/daempfung.json' with { type: 'json' };
import kontextRoh from '../daten/mentor/kontext.json' with { type: 'json' };
import themenRoh from '../daten/mentor/themen.json' with { type: 'json' };
import { begriffPerId, InhaltFehler } from './glossar.ts';
import { klartext, LINK, lektionPerId } from './lektionen.ts';
import { lintInhalt } from './linter.ts';
import {
  MentorDaempfung,
  MentorKontext,
  MentorThema,
  type ThemaId,
  ThemaId as ThemaIds,
} from './schema/mentor.ts';

function texteVon(t: MentorThema): Array<{ pfad: string; text: string }> {
  return [
    { pfad: 'titel', text: t.titel },
    { pfad: 'hinweis', text: t.hinweis },
    { pfad: 'warum', text: t.warum },
    ...t.pruefFragen.flatMap((f, i) => [
      { pfad: `pruefFragen.${i}.frage`, text: f.frage },
      { pfad: `pruefFragen.${i}.antwort`, text: f.antwort },
    ]),
  ];
}

const SAETZE = /[.!?](\s|$)/g;

export function lintMentor(themen: readonly MentorThema[], kontext: readonly MentorKontext[]): string[] {
  const m: string[] = [];
  const gesehen = new Set<string>();
  for (const t of themen) {
    const p = (x: string) => m.push(`${t.id}: ${x}`);
    if (gesehen.has(t.id)) p('Thema doppelt');
    gesehen.add(t.id);
    if ((t.hinweis.match(SAETZE) ?? []).length > 3) p('hinweis: höchstens drei Sätze');
    for (const f of t.pruefFragen) if (!f.frage.endsWith('?')) p(`Prüffrage ohne Fragezeichen: ${f.frage}`);
    if (t.lektion && !lektionPerId(t.lektion)) p(`Lektion ${t.lektion} fehlt`);
    for (const x of texteVon(t)) {
      for (const l of x.text.matchAll(LINK))
        if (!begriffPerId(l[1] ?? '')) p(`${x.pfad}: Begriff ${l[1]} fehlt`);
      for (const f of lintInhalt(klartext(x.text))) p(`${x.pfad}: ${f}`);
    }
  }
  for (const id of ThemaIds.options) if (!gesehen.has(id)) m.push(`${id}: Text fehlt`);
  for (const k of kontext) {
    if (k.lektion && !lektionPerId(k.lektion)) m.push(`kontext ${k.bereich}: Lektion ${k.lektion} fehlt`);
    for (const pkt of k.punkte) for (const f of lintInhalt(pkt.text)) m.push(`kontext ${k.bereich}: ${f}`);
  }
  if (!kontext.some((k) => k.bereich === 'allgemein')) m.push('kontext: Bereich „allgemein“ fehlt');
  return m;
}

function lade<T>(name: string, schema: z.ZodType<T>, daten: readonly unknown[], meldungen: string[]): T[] {
  const aus: T[] = [];
  for (const [i, d] of daten.entries()) {
    const r = schema.safeParse(d);
    if (r.success) aus.push(r.data);
    else
      for (const x of r.error.issues)
        meldungen.push(`${name}[${i}]/${x.path.map(String).join('.')}: ${x.message}`);
  }
  return aus;
}

export function ladeMentor(
  themenDaten: readonly unknown[],
  kontextDaten: readonly unknown[],
  daempfungDaten: unknown,
) {
  const meldungen: string[] = [];
  const themen = lade('thema', MentorThema, themenDaten, meldungen);
  const kontext = lade('kontext', MentorKontext, kontextDaten, meldungen);
  const [daempfung] = lade('daempfung', MentorDaempfung, [daempfungDaten], meldungen);
  meldungen.push(...lintMentor(themen, kontext));
  if (meldungen.length > 0 || !daempfung) throw new InhaltFehler('Mentor', meldungen);
  return {
    themen: Object.fromEntries(themen.map((t) => [t.id, t])) as Readonly<Record<ThemaId, MentorThema>>,
    kontext,
    daempfung,
  };
}

export const MENTOR = ladeMentor(themenRoh, kontextRoh, daempfungRoh);

/** Kontext „Was kann ich hier tun?“ für einen Bereich, sonst der allgemeine. */
export function mentorKontext(bereich: string | null): MentorKontext {
  return (
    MENTOR.kontext.find((k) => k.bereich === bereich) ??
    (MENTOR.kontext.find((k) => k.bereich === 'allgemein') as MentorKontext)
  );
}
