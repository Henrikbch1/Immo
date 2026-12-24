import { describe, expect, it } from 'vitest';
import roh from '../daten/glossar.json' with { type: 'json' };
import { begriffPerId, GLOSSAR, normalisiere, sucheBegriffe } from './glossar.ts';
import { ladeGlossar, lintGlossar } from './glossarPruefung.ts';
import { lintInhalt } from './linter.ts';
import type { Begriff } from './schema/glossar.ts';

const kopie = (): Begriff[] => JSON.parse(JSON.stringify(GLOSSAR)) as Begriff[];

describe('Glossar der Daten (Z20 T1)', () => {
  it('ist gültig und linterfrei, mit Quelle und Stand je Eintrag', () => {
    // Die App lädt ohne Prüfung; hier steht fest, dass die geprüfte Fassung dieselbe ist.
    expect(GLOSSAR).toEqual(ladeGlossar(roh));
    expect(lintGlossar(GLOSSAR)).toEqual([]);
    expect(GLOSSAR.length).toBeGreaterThanOrEqual(60);
    for (const b of GLOSSAR) {
      expect(b.vault.length > 0 || Boolean(b.web?.length) || b.status === 'GESCHÄTZT', b.id).toBe(true);
      expect(b.stand).toMatch(/^\d{4}-\d{2}/);
    }
  });

  it('findet Synonyme: NKA führt zur Nebenkostenabrechnung (03 S-34)', () => {
    expect(sucheBegriffe('NKA')[0]?.id).toBe('nebenkostenabrechnung');
    expect(sucheBegriffe('afa')[0]?.id).toBe('afa');
    expect(sucheBegriffe('grest')[0]?.id).toBe('grunderwerbsteuer');
    expect(sucheBegriffe('')).toHaveLength(GLOSSAR.length);
    expect(sucheBegriffe('gibtesnicht')).toEqual([]);
  });

  it('ist nach Wort sortiert und über die ID erreichbar', () => {
    const w = GLOSSAR.map((b) => normalisiere(b.wort));
    expect(w).toEqual([...w].sort((a, b) => a.localeCompare(b, 'de')));
    expect(begriffPerId('cashflow')?.wort).toBe('Cashflow');
    expect(begriffPerId('nichtda')).toBeUndefined();
  });
});

describe('Linter des Glossars', () => {
  it('meldet tote Verweise, doppelte Synonyme und Textverstöße', () => {
    const b = kopie();
    const [x, y] = b as [Begriff, Begriff];
    x.verwandt = ['gibt-es-nicht'];
    y.synonyme = [...y.synonyme, x.wort];
    x.kurz = 'Ein Satz – mit Gedankenstrich und 5 % ohne Schutz.';
    const m = lintGlossar(b).join('\n');
    expect(m).toContain('gibt-es-nicht existiert nicht');
    expect(m).toContain(`gehört schon zu ${x.id}`);
    expect(m).toContain('Gedankenstrich');
    expect(m).toContain('Leerzeichen vor Einheit');
  });

  it('wirft mit allen Meldungen bei Schemafehlern', () => {
    expect(() => ladeGlossar([{ id: 'X', wort: '' }])).toThrow(/Glossar verletzt den Vertrag/);
  });

  it('lintInhalt akzeptiert das geschützte Leerzeichen', () => {
    expect(lintInhalt('5 % und 300 €')).toEqual([]);
    expect(lintInhalt('5 %')).toContain('Leerzeichen vor Einheit nicht geschützt');
  });
});
