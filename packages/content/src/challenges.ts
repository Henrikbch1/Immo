/**
 * Die Challenges (`daten/challenges/*.json`, Z21 T5/T6): Schema, dann Linter. Eine Challenge startet aus ihrem Szenario
 * mit festem Seed, spielt den Vorlauf ab und setzt dann den Challenge-Lauf im Spielstand (`challengeStarten`).
 */
import { szenarioPerId } from '@immo/data';
import {
  challengeStarten,
  fuehreMusterAktionAus,
  type Spielstand,
  spielAusSzenario,
  type Welt,
} from '@immo/sim-core';
import c1 from '../daten/challenges/c1.json' with { type: 'json' };
import c2 from '../daten/challenges/c2.json' with { type: 'json' };
import c3 from '../daten/challenges/c3.json' with { type: 'json' };
import c4 from '../daten/challenges/c4.json' with { type: 'json' };
import c5 from '../daten/challenges/c5.json' with { type: 'json' };
import { MusterloesungFehler, spieleMusterloesung } from './abspielen.ts';
import { GLOSSAR } from './glossar.ts';
import { kapitelPerId } from './kapitel.ts';
import { lintInhalt } from './linter.ts';
import { Challenge, kernChallenge } from './schema/challenge.ts';

export class ChallengeInhaltFehler extends Error {
  readonly meldungen: string[];
  constructor(meldungen: string[]) {
    super(`Challenges verletzen den Vertrag:\n${meldungen.join('\n')}`);
    this.name = 'ChallengeInhaltFehler';
    this.meldungen = meldungen;
  }
}

/** Alle Texte einer Challenge mit Pfad, für die Textregeln. */
export function texteVonChallenge(c: Challenge): Array<{ pfad: string; text: string }> {
  const t = [
    { pfad: 'titel', text: c.titel },
    { pfad: 'aufgabe', text: c.aufgabe },
    { pfad: 'lage', text: c.lage },
    { pfad: 'musterloesung.annahmen', text: c.musterloesung.annahmen },
  ];
  for (const [i, a] of c.abschluss.entries()) t.push({ pfad: `abschluss.${i}`, text: a.text });
  for (const [i, s] of c.musterloesung.schritte.entries()) {
    t.push(
      { pfad: `schritte.${i}.titel`, text: s.titel },
      { pfad: `schritte.${i}.text`, text: s.text },
      { pfad: `schritte.${i}.kurz`, text: s.kurz },
    );
    for (const [j, z] of s.zahlen.entries()) t.push({ pfad: `schritte.${i}.zahlen.${j}`, text: z.titel });
  }
  return t;
}

/** Linter: Textregeln, Aufgabe in einem Satz, Dauer 10 bis 30 Minuten, Szenario mit festem Seed, Verweise vorhanden. */
export function lintChallenges(cs: readonly Challenge[]): string[] {
  const m: string[] = [];
  const begriffe = new Set(GLOSSAR.map((g) => g.id));
  const ids = new Set<string>();
  for (const c of cs) {
    if (ids.has(c.id)) m.push(`${c.id}: doppelte ID`);
    ids.add(c.id);
    for (const { pfad, text } of texteVonChallenge(c))
      for (const f of lintInhalt(text)) m.push(`${c.id}/${pfad}: ${f}`);
    if ((c.aufgabe.match(/[.!?](\s|$)/g) ?? []).length !== 1) m.push(`${c.id}/aufgabe: nicht genau ein Satz`);
    const [von, bis] = c.dauerMinuten;
    if (von < 10 || bis > 30 || von > bis) m.push(`${c.id}/dauerMinuten: außerhalb 10 bis 30`);
    const sz = szenarioPerId(c.szenario);
    if (!sz) m.push(`${c.id}/szenario: ${c.szenario} fehlt`);
    else if (!sz.seedFix) m.push(`${c.id}/szenario: ohne festen Seed`);
    if (c.vorlauf?.kapitel && !kapitelPerId(c.vorlauf.kapitel))
      m.push(`${c.id}/vorlauf: Kapitel ${c.vorlauf.kapitel} fehlt`);
    for (const b of c.begriffe) if (!begriffe.has(b)) m.push(`${c.id}/begriffe: ${b} fehlt im Glossar`);
  }
  return m;
}

function nummer(c: Challenge): number {
  return Number(c.id.slice(1));
}

export function ladeChallenges(dateien: readonly unknown[]): Challenge[] {
  const meldungen: string[] = [];
  const cs: Challenge[] = [];
  dateien.forEach((roh, i) => {
    const r = Challenge.safeParse(roh);
    if (r.success) cs.push(r.data);
    else for (const x of r.error.issues) meldungen.push(`datei[${i}]/${x.path.join('.')}: ${x.message}`);
  });
  if (meldungen.length === 0) meldungen.push(...lintChallenges(cs));
  if (meldungen.length > 0) throw new ChallengeInhaltFehler(meldungen);
  return cs.sort((a, b) => nummer(a) - nummer(b));
}

export const CHALLENGES: readonly Challenge[] = ladeChallenges([c1, c2, c3, c4, c5]);

export function challengePerId(id: string): Challenge | undefined {
  return CHALLENGES.find((c) => c.id === id);
}

/**
 * Neues Spiel für eine Challenge: Start aus dem Szenario mit seinem festen Seed, dann der Vorlauf (Musterlösung eines
 * Kapitels und weitere Aktionen), dann der Challenge-Lauf. Ab hier zählen die Entscheidungen.
 */
export function challengeSpiel(
  c: Challenge,
  welt: Welt | undefined,
  optionen: { ironman: boolean },
): Spielstand {
  const sz = szenarioPerId(c.szenario);
  if (!sz) throw new RangeError(`Szenario ${c.szenario} fehlt`);
  if (!sz.seedFix) throw new RangeError(`Szenario ${c.szenario} ohne festen Seed`);
  let s = spielAusSzenario(sz, welt, sz.seedFix);
  if (c.vorlauf?.kapitel) {
    const k = kapitelPerId(c.vorlauf.kapitel);
    if (!k) throw new RangeError(`Vorlauf ${c.vorlauf.kapitel} fehlt`);
    s = spieleMusterloesung(s, welt ?? null, k).stand;
  }
  for (const [i, a] of (c.vorlauf?.aktionen ?? []).entries()) {
    try {
      s = fuehreMusterAktionAus(s, welt ?? null, a).stand;
    } catch (e) {
      throw new MusterloesungFehler(c.id, `vorlauf.${i}`, e as Error);
    }
  }
  return challengeStarten(s, kernChallenge(c), { ironman: optionen.ironman, seedFix: sz.seedFix });
}
