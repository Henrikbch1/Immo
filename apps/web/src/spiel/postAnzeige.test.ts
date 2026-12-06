import type { Nachricht } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { alsNeu, imPosteingang } from './postAnzeige.ts';

const nachricht = (code: Nachricht['code'], gelesen = false) =>
  ({ id: code, code, monat: 0, status: 'INFO', gelesen }) as unknown as Nachricht;

describe('Monatsabschluss im Posteingang', () => {
  it('„zeigen“ behandelt den Abschluss wie jede Nachricht', () => {
    expect(imPosteingang(nachricht('MONATSABSCHLUSS'), 'zeigen')).toBe(true);
    expect(alsNeu(nachricht('MONATSABSCHLUSS'), 'zeigen')).toBe(true);
    expect(alsNeu(nachricht('MONATSABSCHLUSS', true), 'zeigen')).toBe(false);
  });

  it('„ruhig“ zeigt ihn, aber nie als neu', () => {
    expect(imPosteingang(nachricht('MONATSABSCHLUSS'), 'ruhig')).toBe(true);
    expect(alsNeu(nachricht('MONATSABSCHLUSS'), 'ruhig')).toBe(false);
  });

  it('„aus“ blendet nur den Abschluss aus', () => {
    expect(imPosteingang(nachricht('MONATSABSCHLUSS'), 'aus')).toBe(false);
    expect(imPosteingang(nachricht('MIETE_FEHLT'), 'aus')).toBe(true);
    expect(alsNeu(nachricht('MIETE_FEHLT'), 'aus')).toBe(true);
  });
});
