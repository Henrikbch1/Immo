import { describe, expect, it } from 'vitest';
import daempfung from '../daten/mentor/daempfung.json' with { type: 'json' };
import kontext from '../daten/mentor/kontext.json' with { type: 'json' };
import themen from '../daten/mentor/themen.json' with { type: 'json' };
import { MENTOR, mentorKontext } from './mentor.ts';
import { ladeMentor, lintMentor } from './mentorPruefung.ts';
import { ThemaId } from './schema/mentor.ts';

describe('Mentor-Inhalte (Z20 T6)', () => {
  it('Schema und Linter: die geprüfte Fassung ist genau die, die die App lädt', () => {
    expect(ladeMentor(themen, kontext, daempfung)).toEqual(MENTOR);
  });

  it('jedes Thema hat Text, zwei bis drei Prüffragen, Quelle und Prüfdatum (AK-O03-5)', () => {
    for (const id of ThemaId.options) {
      const t = MENTOR.themen[id];
      expect(t.pruefFragen.length).toBeGreaterThanOrEqual(2);
      expect(t.quelle.vault.length).toBeGreaterThan(0);
      expect(t.quelle.geprueft).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('Profi bekommt keine proaktiven Hinweise (03 O-03 Kalibrierung)', () => {
    for (const id of ThemaId.options) expect(MENTOR.themen[id].reaktion.profi).toBe('AUS');
  });

  it('der Linter lehnt Ratschläge und Sie-Anrede ab (AK-O03-1)', () => {
    const t = {
      ...MENTOR.themen.FRUEHWARNUNG,
      hinweis: 'Du solltest jetzt sofort verkaufen, bevor es zu spät ist.',
    };
    expect(lintMentor([t], MENTOR.kontext).some((m) => m.includes('Ratschlag'))).toBe(true);
    const s = {
      ...MENTOR.themen.FRUEHWARNUNG,
      warum: 'Bitte prüfen Sie Ihre Reserve in den Finanzen jetzt.',
    };
    expect(lintMentor([s], MENTOR.kontext).some((m) => m.includes('Sie-Anrede'))).toBe(true);
  });

  it('ein Thema ohne Quelle fällt beim Laden durch', () => {
    const ohne = (themen as Array<Record<string, unknown>>).map((t, i) =>
      i === 0 ? { ...t, quelle: undefined } : t,
    );
    expect(() => ladeMentor(ohne, kontext, daempfung)).toThrow(/quelle/);
  });

  it('Kontext je Bereich, sonst allgemein', () => {
    expect(mentorKontext('markt').bereich).toBe('markt');
    expect(mentorKontext('gibtsnicht').bereich).toBe('allgemein');
    expect(mentorKontext(null).punkte.length).toBeGreaterThanOrEqual(3);
  });
});
