import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { kreiseUndLaender, parseGebiete, parseKarte } from '../src/index.ts';

const basis = new URL('../../../apps/web/public/geo/vg250ew-2025-12-31/', import.meta.url);
const lies = (n: string) => JSON.parse(readFileSync(new URL(n, basis), 'utf-8'));
const idx = parseGebiete(lies('gebiete.json'));

describe('gebiete.json (echt)', () => {
  it('Anzahlen je Ebene', () => {
    const n = (e: string) => idx.liste.filter((g) => g.ebene === e).length;
    expect([n('land'), n('kreis'), n('gemeindeverband'), n('gemeinde')]).toEqual([16, 400, 1165, 10949]);
    expect(idx.liste).toHaveLength(12530);
  });
  it('Schlüsselstädte', () => {
    expect(idx.nachArs.get('040110000000')?.name).toBe('Bremen');
    expect(idx.nachArs.get('040120000000')?.name).toBe('Bremerhaven');
    expect(idx.nachArs.get('053150000000')?.name).toBe('Köln');
    expect(idx.nachArs.get('034010000000')?.name).toBe('Delmenhorst');
  });
  it('Achim hat Kreis und Land als Vorfahren', () => {
    const achim = idx.nachArs.get('033610001001');
    expect(achim?.name).toBe('Achim');
    expect(idx.vorfahren('033610001001').map((g) => g.ars)).toEqual(['03', '03361']);
  });
  it('Gemeinde in Samtgemeinde hat den Verband als Elter', () => {
    const b = idx.nachArs.get('033555402004');
    expect(b?.name).toBe('Bardowick');
    expect(b?.parent).toBe('033555402');
    expect(idx.nachArs.get('033555402')?.ebene).toBe('gemeindeverband');
    expect(idx.vorfahren('033555402004').map((g) => g.ars)).toEqual(['03', '03355', '033555402']);
  });
  it('Suche koln und köln', () => {
    expect(idx.suche('koln', { ebene: 'kreis' })[0]?.ars).toBe('05315');
    expect(idx.suche('Köln', { ebene: 'gemeinde' })[0]?.ars).toBe('053150000000');
  });
  it('Suche bleibt unter 10 ms pro Tastendruck', () => {
    idx.suche('a'); // Aufwärmen
    const t0 = performance.now();
    const N = 20;
    for (let i = 0; i < N; i++) idx.suche(i % 2 ? 'ber' : 'münch');
    expect((performance.now() - t0) / N).toBeLessThan(10);
  });
});

describe('karte.topo.json (echt)', () => {
  const { laender, kreise } = kreiseUndLaender(parseKarte(lies('karte.topo.json')));
  it('16 Länder, 400 Kreise', () => {
    expect(laender.features).toHaveLength(16);
    expect(kreise.features).toHaveLength(400);
  });
  it('alle Kreis-IDs sind Ebene K in gebiete.json', () => {
    for (const f of kreise.features) {
      expect(idx.nachArs.get(String(f.id))?.ebene).toBe('kreis');
      expect(f.properties.ars).toBe(String(f.id));
    }
    for (const f of laender.features) expect(idx.nachArs.get(String(f.id))?.ebene).toBe('land');
  });
  it('parseKarte lehnt Unsinn ab', () => {
    expect(() => parseKarte({ type: 'x' })).toThrow();
  });
});
