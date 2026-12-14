import { SZENARIEN } from '@immo/data';
import type { SzenarioDaten } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { KAPITEL } from './kapitel.ts';
import { KapitelFehler, ladeKapitel } from './lader.ts';
import { lintKapitel, texteVon } from './linter.ts';
import type { Kapitel } from './schema/kapitel.ts';

const IDS = new Set(SZENARIEN.map((s) => s.id));
const roh = (k: Kapitel): unknown => JSON.parse(JSON.stringify(k));
const mit = (id: string, f: (k: Kapitel) => void): Kapitel[] =>
  KAPITEL.map((k) => {
    const c = roh(k) as Kapitel;
    if (c.id === id) f(c);
    return c;
  });

describe('Kapitel der Daten', () => {
  it('sind gültig, linterfrei und nach Nummer sortiert', () => {
    expect(lintKapitel(KAPITEL, IDS)).toEqual([]);
    expect(KAPITEL.map((k) => k.id)).toEqual(['K1', 'K2', 'K3', 'K4', 'K5']);
  });

  it('jedes Kapitel hat ein bis zwei Lernziele, höchstens drei Debrief-Fragen und eine Quelle mit Stand (AK-S33-1)', () => {
    for (const k of KAPITEL) {
      expect(k.lernziele.length).toBeGreaterThanOrEqual(1);
      expect(k.lernziele.length).toBeLessThanOrEqual(2);
      expect(k.debriefFragen.length).toBeLessThanOrEqual(3);
      expect(k.quelle.stand).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('die Lernziele der Szenarien sind die Lernziele der Kapitel', () => {
    for (const k of KAPITEL) {
      const sz = SZENARIEN.find((s) => s.id === k.szenario);
      expect([...(sz?.lernziele ?? [])].sort()).toEqual(k.lernziele.map((z) => z.id).sort());
    }
  });

  it('die Szenario-Dateien passen strukturell zum Kern (Typprüfung)', () => {
    const daten: readonly SzenarioDaten[] = SZENARIEN;
    expect(daten).toHaveLength(SZENARIEN.length);
  });

  it('Zahlen in der Musterlösung stehen nicht im Text (sie kommen aus dem Kern)', () => {
    for (const k of KAPITEL)
      for (const s of k.musterloesung.schritte) {
        expect(s.text).not.toMatch(/\d/);
        expect(s.kurz).not.toMatch(/\d/);
      }
  });
});

describe('Linter', () => {
  it('meldet fehlendes Szenario, fehlende Voraussetzung, Zyklus und Vorlauf ohne Voraussetzung', () => {
    expect(
      lintKapitel(
        mit('K1', (k) => (k.szenario = 'gibt-es-nicht')),
        IDS,
      ).join('\n'),
    ).toContain('K1: Szenario gibt-es-nicht existiert nicht');
    expect(
      lintKapitel(
        mit('K2', (k) => (k.voraussetzungen = ['K9'])),
        IDS,
      ).join('\n'),
    ).toContain('K2: Voraussetzung K9 existiert nicht');
    expect(
      lintKapitel(
        mit('K1', (k) => (k.voraussetzungen = ['K2'])),
        IDS,
      ).join('\n'),
    ).toContain('Zyklus');
    expect(
      lintKapitel(
        mit('K3', (k) => (k.voraussetzungen = [])),
        IDS,
      ).join('\n'),
    ).toContain('K3: Vorlauf K2 ist keine Voraussetzung');
  });

  it('meldet Gedankenstrich, Mittelpunkt, Sie-Anrede und Floskeln mit Pfad', () => {
    const m = lintKapitel(
      mit('K1', (k) => {
        k.beschreibung = 'Das ist – ein Test, der lang genug ist.';
        k.musterloesung.annahmen = 'Wenn Sie das lesen, ist die Anrede falsch gesetzt, und zwar hier · so.';
        k.debriefFragen = ['Tauche ein in diese spannende Reise der Bank?'];
      }),
      IDS,
    ).join('\n');
    expect(m).toContain('K1: beschreibung: Gedankenstrich');
    expect(m).toContain('K1: musterloesung.annahmen: Sie-Anrede statt du');
    expect(m).toContain('K1: musterloesung.annahmen: Mittelpunkt als Trenner');
    expect(m).toContain('K1: debriefFragen.0: Floskel');
  });

  it('Sorgfalt passt nur zur Prüfschritt-Bedingung (Informationsaktionen erfüllen sonst kein Ziel)', () => {
    const m = lintKapitel(
      mit('K1', (k) => ((k.lernziele[0] as Kapitel['lernziele'][0]).sorgfalt = true)),
      IDS,
    );
    expect(m.join('\n')).toContain('nur Sorgfaltsziele zählen Prüfschritte');
  });

  it('doppelte Lernziele und Schritte fallen auf', () => {
    const doppelt = mit('K2', (k) => {
      (k.lernziele[0] as Kapitel['lernziele'][0]).id = 'HAUSHALTSPLAN';
      (k.musterloesung.schritte[1] as Kapitel['musterloesung']['schritte'][0]).id = 'angebot';
    });
    const m = lintKapitel(doppelt, IDS).join('\n');
    expect(m).toContain('Lernziel HAUSHALTSPLAN kommt in mehreren Kapiteln vor');
    expect(m).toContain('Schritt angebot doppelt');
  });

  it('der Lader wirft mit allen Meldungen: Schema und Linter', () => {
    const kaputt = { ...(roh(KAPITEL[0] as Kapitel) as object), lernziele: [] };
    expect(() => ladeKapitel([kaputt], IDS)).toThrowError(KapitelFehler);
    const schlecht = mit('K1', (k) => (k.szenario = 'x-y'));
    try {
      ladeKapitel(schlecht, IDS);
      expect.unreachable();
    } catch (e) {
      expect((e as KapitelFehler).meldungen[0]).toContain('K1: Szenario x-y existiert nicht');
    }
  });

  it('Texte eines Kapitels sind vollständig aufgezählt', () => {
    const k = KAPITEL[0] as Kapitel;
    const pfade = texteVon(k).map((t) => t.pfad);
    expect(pfade).toContain('titel');
    expect(pfade).toContain('lernziele.1.text');
    expect(pfade).toContain('schritte.0.zahlen.0');
    expect(pfade).toContain('debriefFragen.2');
  });
});
