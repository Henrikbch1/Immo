import { describe, expect, it } from 'vitest';
import { anwenden, befehl } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { makroBis } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import { weiter } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import V1_FIXTURE from './fixtures/spielstand-v1.json' with { type: 'json' };
import { migriere, SchemaFehler, type SpielstandV1, schemaVersionVon } from './migration.ts';
import { HILFESTUFE_VORGABE, SCHEMA_VERSION, type Spielstand, spielstandHash } from './spielstand.ts';

/**
 * Fixture: Z5-Spielstand (Schema 1), erzeugt mit dem Stand vor Z6 aus Seed und Profil wie in `spiel.test.ts`:
 * S1, Willkommen gelesen, 1 Monat, Lebenshaltung 2.400 €, 2 Monate. Nie neu erzeugen, sie hält das alte Format fest.
 */
const V1 = V1_FIXTURE as unknown as SpielstandV1;
const klon = (x: unknown): unknown => JSON.parse(JSON.stringify(x));

/** Dasselbe Spiel mit dem aktuellen Kern. */
function gleichesSpielV2(): Spielstand {
  let s = neuesSpiel({ profilId: 'S1', seed: V1.meta.seed });
  s = anwenden(s, befehl(s, { typ: 'nachrichtLesen', nachrichtId: 'WILLKOMMEN-322' }));
  s = weiter(s, { typ: 'MONAT' }).stand;
  s = anwenden(s, befehl(s, { typ: 'lebenshaltungAnpassen', neuCent: 240_000 }));
  for (let i = 0; i < 2; i++) s = weiter(s, { typ: 'MONAT' }).stand;
  return s;
}

describe('Migration v1 → v2', () => {
  it('Fixture ist Schema 1', () => {
    expect(schemaVersionVon(V1)).toBe(1);
    expect(V1).not.toHaveProperty('makro');
  });

  it('v1 wird gültiges v2 mit leerem Markt; alle v1-Felder bleiben', () => {
    const s = migriere(V1);
    expect(s.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(s.meta.weltHash).toBeNull();
    // Makro wird vom Start bis zum Monat des v1-Stands nachgerechnet (02 §2.1, Pfad nur vom Seed abhängig).
    expect(s.makro).toEqual(makroBis(V1.meta.seed, V1.meta.startMonat, V1.uhr.monat, makroParameter()));
    expect(s.regionen).toEqual({});
    expect(s.angebote).toEqual({});
    expect(s.wissen).toEqual({});
    expect(s.einstellungen).toEqual({ hilfestufe: HILFESTUFE_VORGABE });
    const { meta, makro, regionen, angebote, wissen, einstellungen, ...rest } = s;
    const { meta: altMeta, ...altRest } = V1;
    expect(rest).toEqual(altRest);
    expect({ ...meta, schemaVersion: 1, weltHash: undefined }).toEqual({ ...altMeta, weltHash: undefined });
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('migrierter Stand ist identisch mit demselben Spiel, neu gespielt', () => {
    expect(spielstandHash(migriere(V1))).toBe(spielstandHash(gleichesSpielV2()));
  });

  it('nach der Migration läuft das Spiel weiter wie ein neues', () => {
    let a = migriere(V1);
    let b = gleichesSpielV2();
    for (let i = 0; i < 12; i++) {
      a = weiter(a, { typ: 'MONAT' }).stand;
      b = weiter(b, { typ: 'MONAT' }).stand;
    }
    expect(spielstandHash(a)).toBe(spielstandHash(b));
  });

  it('deterministisch: zweimal migriert → gleicher Hash; Eingabe bleibt unverändert', () => {
    const kopie = klon(V1);
    const h1 = spielstandHash(migriere(kopie));
    const h2 = spielstandHash(migriere(klon(V1)));
    expect(h1).toBe(h2);
    expect(spielstandHash(migriere(migriere(kopie)))).toBe(h1);
    expect(kopie).toEqual(V1);
  });

  it('v2 bleibt unverändert (dasselbe Objekt)', () => {
    const s = neuesSpiel({ profilId: 'S4', seed: 'abcdef' });
    expect(migriere(s)).toBe(s);
  });

  it('unbekannte oder fehlende Version: SchemaFehler', () => {
    expect(() => migriere({ ...V1, meta: { ...V1.meta, schemaVersion: 99 } })).toThrow(SchemaFehler);
    expect(() => migriere({ meta: {} })).toThrow(SchemaFehler);
    expect(() => migriere(null)).toThrow(SchemaFehler);
    expect(() => migriere('kaputt')).toThrow(SchemaFehler);
  });
});
