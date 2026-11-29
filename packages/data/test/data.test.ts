import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gunzipSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { bauePaketNachVerzeichnis } from '../src/bauen.ts';
import { malFaktorBp, schaetze } from '../src/kaskade.ts';
import { ladeExport } from '../src/lader.ts';
import { baueDatenpaket, DatenFehler, type Datenpaket } from '../src/paket.ts';
import { qualitaetsindikator } from '../src/qualitaet.ts';
import { regelnGueltigAm } from '../src/regeln.ts';
import { Kennzahl, Parameter, Regel } from '../src/schema.ts';

const FIXTURE = new URL('./fixtures/spiel-export/testdaten-v1', import.meta.url).pathname;
const paket = (): Datenpaket => ladeExport(FIXTURE);

describe('Schema', () => {
  it('Fixture ist gueltig und als Testdaten markiert', () => {
    const p = paket();
    expect(p.manifest.testdaten).toBe(true);
    expect(p.regionen).toHaveLength(7);
  });
  it('lehnt Floats bei Fachwerten ab', () => {
    const k = { ...paket().kennzahlen[0], wert: 1.5 };
    expect(Kennzahl.safeParse(k).success).toBe(false);
  });
  it('lehnt falschen Status und falsche Sicherheit ab', () => {
    const k = paket().kennzahlen[0];
    expect(Kennzahl.safeParse({ ...k, status: 'geschaetzt' }).success).toBe(false);
    expect(Kennzahl.safeParse({ ...k, sicherheit: 'D' }).success).toBe(false);
  });
  it('Regel: gueltig_bis vor gueltig_ab ungueltig', () => {
    const r = { ...paket().regeln[0], gueltig_ab: '2025-01-01', gueltig_bis: '2024-01-01' };
    expect(Regel.safeParse(r).success).toBe(false);
  });
  it('Parameter: GESCHAETZT ohne Spanne/Luecke/vaultZiel, BELEGT mit SPIEL ungueltig', () => {
    const basis = { id: 'x', wert: 1, einheit: 'bp', quellen: [], herkunft: 'SPIEL' };
    expect(Parameter.safeParse({ ...basis, status: 'GESCHAETZT' }).success).toBe(false);
    expect(Parameter.safeParse({ ...basis, status: 'BELEGT' }).success).toBe(false);
    expect(Parameter.safeParse({ ...basis, status: 'DESIGN', spanne: { min: 0, max: 2 } }).success).toBe(
      true,
    );
  });
  it('meldet unbekannte Referenzen', () => {
    const p = paket();
    expect(() =>
      baueDatenpaket('v', { ...p, kennzahlen: [{ ...p.kennzahlen[0], quelle_id: 'FEHLT' }], zeitreihen: [] }),
    ).toThrow(DatenFehler);
  });
});

describe('Schaetzkaskade', () => {
  it('Gemeindewert gewinnt, nicht geschaetzt', () => {
    const e = schaetze(paket(), { gemeindeId: 'TEST-GEM-1', kennzahl: 'kaufpreis_qm' });
    expect(e).toMatchObject({ art: 'gemessen', stufe: 'GEMEINDE', wert: 100000 });
  });
  it('Kreis x Strukturfaktor, GESCHAETZT', () => {
    const e = schaetze(paket(), { gemeindeId: 'TEST-GEM-2', kennzahl: 'kaufpreis_qm' });
    expect(e).toMatchObject({
      art: 'geschaetzt',
      status: 'GESCHAETZT',
      stufe: 'KREIS',
      wert: 100000,
      faktorBp: 5000,
    });
    expect(e.weg).toContain('Testkreis 1');
  });
  it('Bund x Faktor als letzte Stufe', () => {
    const e = schaetze(paket(), { gemeindeId: 'TEST-GEM-3', kennzahl: 'kaufpreis_qm' });
    expect(e).toMatchObject({ art: 'geschaetzt', stufe: 'BUND', wert: 450000 });
  });
  it('ohne Faktor oder Kennzahl: fehlt, nichts erfunden', () => {
    expect(schaetze(paket(), { gemeindeId: 'TEST-GEM-2', kennzahl: 'unbekannt' }).art).toBe('fehlt');
    expect(schaetze(paket(), { gemeindeId: 'NIX', kennzahl: 'kaufpreis_qm' }).art).toBe('fehlt');
  });
  it('rundet ganzzahlig kaufmaennisch', () => {
    expect(malFaktorBp(3, 5000)).toBe(2);
    expect(malFaktorBp(-3, 5000)).toBe(-2);
    expect(malFaktorBp(1, 4999)).toBe(0);
  });
});

describe('Qualitaetsindikator', () => {
  it('zaehlt gemessen/geschaetzt/fehlt', () => {
    const p = paket();
    const q = qualitaetsindikator([
      schaetze(p, { gemeindeId: 'TEST-GEM-1', kennzahl: 'kaufpreis_qm' }),
      schaetze(p, { gemeindeId: 'TEST-GEM-2', kennzahl: 'kaufpreis_qm' }),
      schaetze(p, { gemeindeId: 'TEST-GEM-3', kennzahl: 'kaufpreis_qm' }),
      schaetze(p, { gemeindeId: 'TEST-GEM-3', kennzahl: 'unbekannt' }),
    ]);
    expect(q).toMatchObject({ gemessen: 1, geschaetzt: 2, fehlt: 1, gesamt: 4, anteilGeschaetztBp: 6666 });
    expect(q.text).toBe('1 von 4 Kennzahlen gemessen');
    expect(qualitaetsindikator([]).anteilGeschaetztBp).toBe(0);
  });
});

describe('Regeln Gueltigkeit', () => {
  const r = paket().regeln;
  const ids = (s: string, f = {}) => regelnGueltigAm(r, s, f).map((x) => x.regel_id);
  it('Grenzen inklusive, offenes Ende', () => {
    expect(ids('2024-12-31')).toEqual(['TEST-R1']);
    expect(ids('2025-01-01', { landId: 'TEST-LAND-A' })).toEqual(['TEST-R2', 'TEST-R3']);
    expect(ids('2019-12-31')).toEqual([]);
  });
  it('filtert nach Thema und Land', () => {
    expect(ids('2026-01-01', { landId: 'TEST-LAND-B' })).toEqual(['TEST-R2']);
    expect(ids('2026-01-01', { thema: 'anderes' })).toEqual([]);
  });
});

describe('Build', () => {
  it('schreibt json und gzip unter der Groessengrenze', () => {
    const out = mkdtempSync(join(tmpdir(), 'immo-data-'));
    try {
      const r = bauePaketNachVerzeichnis(FIXTURE, out);
      expect(r.gzipBytes).toBeLessThan(1_000_000);
      const gz = readFileSync(join(r.verzeichnis, 'datenpaket.json.gz'));
      expect(JSON.parse(gunzipSync(gz).toString()).version).toBe('testdaten-v1');
    } finally {
      rmSync(out, { recursive: true, force: true });
    }
  });
});
