/**
 * Linter der Kapitel (Z18 T2): prüft, was das Schema nicht ausdrücken kann. Jede Meldung beginnt mit der Kapitel-ID.
 * Regeln: ein bis zwei Lernziele (AK-S33-1), Szenario und Voraussetzungen existieren, keine Zyklen, Texte ohne
 * Gedankenstriche, Mittelpunkte und Sie-Anrede, Sorgfalt nur mit Prüfschritt-Bedingung, Quelle mit Stand.
 */
import type { Kapitel } from './schema/kapitel.ts';

const GEDANKENSTRICH = /[–—]/;
const MITTELPUNKT = / · /;
/** Einfache Prüfung auf die Sie-Anrede: großes „Sie“ als Wort und „Ihr“ in allen Formen. */
const SIE_ANREDE = /\b(Sie|Ihr|Ihre|Ihren|Ihrem|Ihrer|Ihres|Ihnen)\b/;
const FLOSKEL = /\b(spannende Reise|tauche ein|eintauchen|Abenteuer)\b/i;
/** Ratschlag oder Vorauswahl statt Frage (AK-O03-1, 03 S-35): Mentor und Lektionen beraten nicht. */
const RATSCHLAG = /\b(du solltest|solltest du|wir empfehlen|ich empfehle|empfehlenswert|am besten kaufst)\b/i;
/** Zahl und Einheit mit normalem statt geschütztem Leerzeichen (CLAUDE.md „UX-Regeln“). */
const EINHEIT_OHNE_NBSP = /\d (%|€|Euro|m²|Prozent\b)/;

/** Textregeln (CLAUDE.md „Text und Gestaltung“): liefert je Verstoß eine kurze Meldung. */
export function lintText(text: string): string[] {
  const m: string[] = [];
  if (GEDANKENSTRICH.test(text)) m.push('Gedankenstrich');
  if (MITTELPUNKT.test(text)) m.push('Mittelpunkt als Trenner');
  if (SIE_ANREDE.test(text)) m.push('Sie-Anrede statt du');
  if (FLOSKEL.test(text)) m.push('Floskel');
  return m;
}

/** Textregeln für neue Inhalte (Glossar, Lektionen, Mentor, Z20): zusätzlich geschütztes Leerzeichen vor Einheiten. */
export function lintInhalt(text: string): string[] {
  const m = lintText(text);
  if (EINHEIT_OHNE_NBSP.test(text)) m.push('Leerzeichen vor Einheit nicht geschützt');
  if (RATSCHLAG.test(text)) m.push('Ratschlag statt Frage');
  return m;
}

/** Alle Texte eines Kapitels mit Pfad, für die Textregeln. */
export function texteVon(k: Kapitel): Array<{ pfad: string; text: string }> {
  const t: Array<{ pfad: string; text: string }> = [
    { pfad: 'titel', text: k.titel },
    { pfad: 'beschreibung', text: k.beschreibung },
    { pfad: 'musterloesung.annahmen', text: k.musterloesung.annahmen },
  ];
  k.lernziele.forEach((z, i) => {
    t.push({ pfad: `lernziele.${i}.titel`, text: z.titel }, { pfad: `lernziele.${i}.text`, text: z.text });
  });
  k.musterloesung.schritte.forEach((s, i) => {
    t.push(
      { pfad: `schritte.${i}.titel`, text: s.titel },
      { pfad: `schritte.${i}.text`, text: s.text },
      { pfad: `schritte.${i}.kurz`, text: s.kurz },
    );
    for (const [j, z] of s.zahlen.entries()) t.push({ pfad: `schritte.${i}.zahlen.${j}`, text: z.titel });
  });
  for (const [i, f] of k.debriefFragen.entries()) t.push({ pfad: `debriefFragen.${i}`, text: f });
  return t;
}

function zyklus(kapitel: readonly Kapitel[]): string | null {
  const nach = new Map(kapitel.map((k) => [k.id, k.voraussetzungen]));
  const besucht = new Set<string>();
  const stapel = new Set<string>();
  const tiefe = (id: string): string | null => {
    if (stapel.has(id)) return id;
    if (besucht.has(id)) return null;
    besucht.add(id);
    stapel.add(id);
    for (const v of nach.get(id) ?? []) {
      const z = tiefe(v);
      if (z) return z;
    }
    stapel.delete(id);
    return null;
  };
  for (const k of kapitel) {
    const z = tiefe(k.id);
    if (z) return z;
  }
  return null;
}

export function lintKapitel(kapitel: readonly Kapitel[], szenarioIds: ReadonlySet<string>): string[] {
  const m: string[] = [];
  const ids = new Set<string>();
  const zielIds = new Set<string>();
  for (const k of kapitel) {
    const p = (text: string) => m.push(`${k.id}: ${text}`);
    if (ids.has(k.id)) p('Kapitel-ID doppelt');
    ids.add(k.id);
    if (k.nummer !== k.id) p(`nummer ${k.nummer} weicht von der ID ab`);
    if (k.lernziele.length < 1 || k.lernziele.length > 2) p('ein bis zwei Lernziele (AK-S33-1)');
    if (!szenarioIds.has(k.szenario)) p(`Szenario ${k.szenario} existiert nicht`);
    for (const z of k.lernziele) {
      if (zielIds.has(z.id)) p(`Lernziel ${z.id} kommt in mehreren Kapiteln vor`);
      zielIds.add(z.id);
      const pruef = z.bedingung.typ === 'PRUEFSCHRITTE_VOR_KAUF';
      if (z.sorgfalt !== pruef)
        p(`Lernziel ${z.id}: nur Sorgfaltsziele zählen Prüfschritte (sorgfalt muss ${pruef} sein)`);
    }
    if (k.dauerMinuten[0] > k.dauerMinuten[1]) p('Dauer: von liegt über bis');
    const stepIds = new Set<string>();
    for (const s of k.musterloesung.schritte) {
      if (stepIds.has(s.id)) p(`Schritt ${s.id} doppelt`);
      stepIds.add(s.id);
    }
    if (k.vorlauf && !k.voraussetzungen.includes(k.vorlauf.kapitel))
      p(`Vorlauf ${k.vorlauf.kapitel} ist keine Voraussetzung`);
    if (new Set(k.voraussetzungen).size !== k.voraussetzungen.length) p('Voraussetzung doppelt');
    for (const t of texteVon(k)) for (const f of lintText(t.text)) p(`${t.pfad}: ${f}`);
  }
  for (const k of kapitel) {
    for (const v of k.voraussetzungen) {
      if (!ids.has(v)) m.push(`${k.id}: Voraussetzung ${v} existiert nicht`);
      if (v === k.id) m.push(`${k.id}: Voraussetzung auf sich selbst`);
    }
    if (k.vorlauf && !ids.has(k.vorlauf.kapitel))
      m.push(`${k.id}: Vorlauf ${k.vorlauf.kapitel} existiert nicht`);
  }
  const z = zyklus(kapitel);
  if (z) m.push(`${z}: Zyklus in den Voraussetzungen`);
  return m;
}
