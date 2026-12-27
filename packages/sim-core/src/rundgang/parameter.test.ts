import { describe, expect, it } from 'vitest';
import { RUNDGANG_PARAMETER } from './parameter.ts';

describe('Parameter des Rundgangs', () => {
  it('stehen mit Status, Quelle, Stand und Lücke in der Registry', () => {
    for (const p of Object.values(RUNDGANG_PARAMETER)) {
      expect(['GESCHÄTZT', 'DESIGN']).toContain(p.status);
      expect(p.quelle.length).toBeGreaterThan(0);
      expect(p.stand).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (p.status === 'GESCHÄTZT') expect(p.luecke).toBe('LR-94');
    }
  });

  it('deutliche und schwache Zeichen ergeben zusammen höchstens 100 %', () => {
    const w = (id: keyof typeof RUNDGANG_PARAMETER) => RUNDGANG_PARAMETER[id].wert;
    expect(w('rundgang.mangel.deutlich') + w('rundgang.mangel.hinweis')).toBeLessThan(10_000);
  });
});
