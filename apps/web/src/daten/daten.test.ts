import { ladeExport } from '@immo/data/lader';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { DatenAnsicht } from '../komponenten/DatenAnsicht.tsx';
import {
  formatDatum,
  formatWert,
  qualitaetAnsicht,
  quellenZeilen,
  regelZeilen,
  reihenZeilen,
} from './aufbereitung.ts';
import { ladeDatenpaket } from './lade.ts';

const FIXTURE = new URL('../../../../packages/data/test/fixtures/spiel-export/testdaten-v1', import.meta.url)
  .pathname;
const paket = () => ladeExport(FIXTURE);

describe('Aufbereitung', () => {
  it('formatiert Datum und Werte über @immo/ui', () => {
    expect(formatDatum('2026-01-31')).toBe('31.01.2026');
    expect(formatWert(400, 'bp')).toBe('4,00\u00a0%');
    expect(formatWert(123456, 'cent')).toContain('1.234,56');
  });
  it('Qualität zählt Parameter nach Status', () => {
    const p = paket();
    const q = qualitaetAnsicht(p);
    expect(q.belegt + q.abgeleitet + q.geschaetzt + q.design).toBe(p.parameter.length);
    expect(q.text).toContain(`${p.parameter.length}`);
  });
  it('Regeln mit Gültigkeit und Stichtagsstatus', () => {
    const z = regelZeilen(paket(), '2025-06-01');
    const r1 = z.find((x) => x.id === 'TEST-R1');
    const r2 = z.find((x) => x.id === 'TEST-R2');
    expect(r1?.gueltigBis).toBe('31.12.2024');
    expect(r1?.stichtagStatus).toBe('gilt am Stichtag nicht');
    expect(r2?.gueltigBis).toBe('unbefristet');
    expect(r2?.stichtagStatus).toBe('gilt am Stichtag');
  });
  it('Quellen tragen Lizenz und Bearbeitungshinweis', () => {
    const q = quellenZeilen(paket())[0];
    expect(q?.lizenz).toContain('TESTDATEN');
    expect(q?.hinweis).toBe('bearbeitet und aggregiert');
  });
  it('Zeitreihen mit Quelle und Stand je Reihe', () => {
    const p = {
      ...paket(),
      zeitreihen: [
        {
          id: 'bauzins',
          einheit: 'bp' as const,
          quelle_id: 'TEST-Q1',
          frequenz: 'monat' as const,
          punkte: [
            { datum: '2026-02-01', wert: 350 },
            { datum: '2026-01-01', wert: 340 },
          ],
        },
      ],
    };
    const [r] = reihenZeilen(p);
    expect(r?.letzterWert).toBe('3,50\u00a0%');
    expect(r?.quelle).toContain('TESTDATEN');
    expect(r?.stand).toBe('01.01.2026');
  });
});

describe('Darstellung', () => {
  it('rendert Überschriften und Tabellen mit caption und th', () => {
    const html = renderToStaticMarkup(createElement(DatenAnsicht, { paket: paket() }));
    expect(html).toContain('<h2');
    expect(html).toContain('<caption');
    expect(html).toContain('scope="col"');
    expect(html).not.toMatch(/[–—]/);
  });
});

describe('Laden', () => {
  const antwort = (daten: unknown, ok = true) => Promise.resolve({ ok, json: async () => daten });
  it('ohne Indexdatei: Leerzustand', async () => {
    expect(await ladeDatenpaket('/', () => antwort(null, false))).toEqual({
      art: 'leer',
      grund: 'kein-paket',
    });
  });
  it('SPA-Fallback (kein JSON): Leerzustand', async () => {
    const abruf = () => Promise.resolve({ ok: true, json: async () => Promise.reject(new SyntaxError('x')) });
    expect((await ladeDatenpaket('/', abruf)).art).toBe('leer');
  });
  it('ungültiges Paket: Fehler statt Absturz', async () => {
    const abruf = (u: string) => antwort(u.endsWith('index.json') ? { version: 'v1' } : { version: 'v1' });
    expect((await ladeDatenpaket('/', abruf)).art).toBe('fehler');
  });
  it('Testdaten werden nie angezeigt', async () => {
    const p = paket();
    const abruf = (u: string) => antwort(u.endsWith('index.json') ? { version: p.version } : p);
    expect(await ladeDatenpaket('/', abruf)).toEqual({ art: 'leer', grund: 'testdaten' });
  });
  it('echtes Paket wird geladen', async () => {
    const p = paket();
    const echt = { ...p, manifest: { ...p.manifest, testdaten: undefined } };
    const abruf = (u: string) => antwort(u.endsWith('index.json') ? { version: p.version } : echt);
    expect((await ladeDatenpaket('/', abruf)).art).toBe('ok');
  });
});
