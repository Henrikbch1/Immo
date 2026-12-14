// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { leseLernpfad, meldeKapitelEnde, meldeKapitelStart, vergesseLernpfad } from './fortschritt.ts';

describe('Lernpfad-Fortschritt', () => {
  beforeEach(() => vergesseLernpfad());

  it('ein Versuch je Start; wiederholtes Melden desselben Endes zählt keinen weiteren', () => {
    meldeKapitelStart('K1');
    meldeKapitelEnde('K1', ['A'], false);
    meldeKapitelEnde('K1', ['A', 'B'], true);
    expect(leseLernpfad().kapitel.K1).toEqual({ abgeschlossen: true, erreicht: ['A', 'B'], versuche: 1 });
    meldeKapitelStart('K1');
    meldeKapitelEnde('K1', ['A'], false);
    // bestes Ergebnis und Abschluss bleiben
    expect(leseLernpfad().kapitel.K1).toEqual({ abgeschlossen: true, erreicht: ['A', 'B'], versuche: 2 });
  });
});
