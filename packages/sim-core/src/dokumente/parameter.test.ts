import { describe, expect, it } from 'vitest';
import { DOKUMENT_PARAMETER } from './parameter.ts';

describe('Parameter der Unterlagen', () => {
  it('stehen mit Status, Quelle, Stand und Lücke in der Registry', () => {
    for (const p of Object.values(DOKUMENT_PARAMETER)) {
      expect(['GESCHÄTZT', 'DESIGN']).toContain(p.status);
      expect(p.quelle.length).toBeGreaterThan(0);
      expect(p.stand).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (p.status === 'GESCHÄTZT') expect(p.luecke).toBe('LR-96');
    }
  });
});
