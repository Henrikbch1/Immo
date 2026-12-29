import { describe, expect, it } from 'vitest';
import type { Angebot } from '../angebote/typen.ts';
import { bankenErzeugen } from '../bank/profile.ts';
import { anwenden, befehl } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import type { Objekt } from '../bestand/typen.ts';
import { leereEreignisse } from '../ereignisse/zustand.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { makroBis } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import { pw } from '../parameter/parameter.ts';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import type { Mietvertrag } from '../vermietung/typen.ts';
import { vorgeschichte, vorgeschichteVorKauf } from '../vermietung/uebernahme.ts';
import { leereVersicherung } from '../versicherung/zustand.ts';
import { weiter } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import V1_FIXTURE from './fixtures/spielstand-v1.json' with { type: 'json' };
import V2_FIXTURE from './fixtures/spielstand-v2.json' with { type: 'json' };
import V3_FIXTURE from './fixtures/spielstand-v3.json' with { type: 'json' };
import {
  istBekannteSchemaVersion,
  migriere,
  SchemaFehler,
  type SpielstandV1,
  type SpielstandV2,
  type SpielstandV3,
  schemaVersionVon,
} from './migration.ts';
import {
  BANK_PROFIL_VORGABE,
  HILFESTUFE_VORGABE,
  SCHEMA_VERSION,
  type Spielstand,
  spielstandHash,
} from './spielstand.ts';

/**
 * Fixture: Z5-Spielstand (Schema 1), erzeugt mit dem Stand vor Z6 aus Seed und Profil wie in `spiel.test.ts`:
 * S1, Willkommen gelesen, 1 Monat, Lebenshaltung 2.400 €, 2 Monate. Nie neu erzeugen, sie hält das alte Format fest.
 */
const V1 = V1_FIXTURE as unknown as SpielstandV1;
/** Fixture Schema 2 (Z6): v1-Fixture, durch die Z6-Migration gehoben, vor Z7 erzeugt. Nie neu erzeugen. */
const V2 = V2_FIXTURE as unknown as SpielstandV2;
/**
 * Fixture Schema 3 (Z7-Format): Spielstand mit gekauftem Objekt O1 und übernommenem Mieter, ohne die Felder von Schema 4
 * (Einheiten, Bewerber, Mieter, Mietverträge, Treuhand, Review, Einstellungen zu Monatsbericht und Reserve). Nie neu erzeugen.
 */
const V3 = V3_FIXTURE as unknown as SpielstandV3;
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

describe('Migration auf Schema 12', () => {
  it('Fixture ist Schema 1', () => {
    expect(schemaVersionVon(V1)).toBe(1);
    expect(V1).not.toHaveProperty('makro');
  });

  it('v1 wird gültiges v4 mit leerem Markt; alle v1-Felder bleiben', () => {
    const s = migriere(V1);
    expect(s.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(s.meta.weltHash).toBeNull();
    // Makro wird vom Start bis zum Monat des v1-Stands nachgerechnet (02 §2.1, Pfad nur vom Seed abhängig).
    expect(s.makro).toEqual(makroBis(V1.meta.seed, V1.meta.startMonat, V1.uhr.monat, makroParameter()));
    expect(s.regionen).toEqual({});
    expect(s.angebote).toEqual({});
    expect(s.wissen).toEqual({});
    expect(s.einstellungen).toEqual({
      hilfestufe: HILFESTUFE_VORGABE,
      bankProfil: BANK_PROFIL_VORGABE,
      monatsbericht: 'AUFFAELLIG',
      reserveSchwelleCent: pw('spieler.reserveSchwelle.standard'),
    });
    const {
      meta,
      makro,
      regionen,
      angebote,
      wissen,
      einstellungen,
      deals,
      bank,
      darlehen,
      objekte,
      merkliste,
      einheiten,
      bewerber,
      mieter,
      mietvertraege,
      review,
      konten,
      weg,
      abrechnungen,
      gebaeude,
      projekte,
      versicherung,
      ereignisse,
      steuer,
      jahresabschluss,
      ...rest
    } = s;
    expect({ steuer, jahresabschluss }).toEqual({
      steuer: { objekte: {}, jahre: {}, bescheide: {} },
      jahresabschluss: {},
    });
    expect({ weg, abrechnungen, gebaeude, projekte }).toEqual({
      weg: {},
      abrechnungen: {},
      gebaeude: {},
      projekte: {},
    });
    expect({ versicherung, ereignisse }).toEqual({
      versicherung: { policen: {}, schaeden: {}, leerstandGemeldet: {} },
      ereignisse: { instanzen: {}, cooldowns: {}, chronik: [] },
    });
    expect({ einheiten, bewerber, mieter, mietvertraege, review, treuhand: konten.treuhand }).toEqual({
      einheiten: {},
      bewerber: {},
      mieter: {},
      mietvertraege: {},
      review: {},
      treuhand: {},
    });
    expect(konten.giroCent).toBe(V1.konten.giroCent);
    const { meta: altMeta, spieler: altSpieler, ...altRest } = V1;
    const { finanzen, steuer: spielerSteuer, ...spielerRest } = s.spieler;
    expect(spielerRest).toEqual(altSpieler);
    expect(spielerSteuer.variante).toBe('A_GRENZSTEUERSATZ');
    expect(finanzen.wohnkostenMonatCent).toBeGreaterThan(0);
    const { spieler: _s, zeit: _z, verkauf: _v, ...restOhneSpieler } = rest;
    const { konten: _k, ...altOhneKonten } = altRest;
    expect(restOhneSpieler).toEqual(altOhneKonten);
    expect({ ...meta, schemaVersion: 1, weltHash: undefined }).toEqual({ ...altMeta, weltHash: undefined });
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('migrierter Stand ist identisch mit demselben Spiel, neu gespielt', () => {
    // Die AP des laufenden Monats stehen in Schema 8 nicht im Stand: die Migration füllt sie auf (Z13).
    const m = migriere(V1);
    expect(spielstandHash(m)).toBe(spielstandHash({ ...gleichesSpielV2(), zeit: m.zeit }));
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

  it('v4 bleibt unverändert (dasselbe Objekt)', () => {
    const s = neuesSpiel({ profilId: 'S4', seed: 'abcdef' });
    expect(migriere(s)).toBe(s);
  });

  it('v2 wird gültiges v4: leere Käufe, Darlehen, Bestand, Merkliste, Finanzdaten aus dem Profil', () => {
    expect(schemaVersionVon(V2)).toBe(2);
    const s = migriere(V2);
    expect(s.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(s.deals).toEqual({});
    expect(s.bank).toEqual({ banken: bankenErzeugen(V2.meta.seed, BANK_PROFIL_VORGABE), antraege: {} });
    expect(Object.keys(s.bank.banken)).toEqual(['B1', 'B2', 'B3']);
    expect(s.darlehen).toEqual({});
    expect(s.objekte).toEqual({});
    expect(s.merkliste).toEqual({});
    expect(s.einstellungen).toEqual({
      hilfestufe: V2.einstellungen.hilfestufe,
      bankProfil: BANK_PROFIL_VORGABE,
      monatsbericht: 'AUFFAELLIG',
      reserveSchwelleCent: pw('spieler.reserveSchwelle.standard'),
    });
    expect(s.spieler.finanzen).toEqual(neuesSpiel({ profilId: 'S1', seed: 'abcdef' }).spieler.finanzen);
    expect(s.konten).toEqual({ ...V2.konten, treuhand: {} });
    expect(s.journal).toEqual(V2.journal);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('v2 deterministisch: zweimal migriert gleicher Hash, Eingabe unverändert', () => {
    const kopie = klon(V2);
    expect(spielstandHash(migriere(kopie))).toBe(spielstandHash(migriere(klon(V2))));
    expect(kopie).toEqual(V2);
  });

  it('v1 und v2 (aus v1 gehoben) führen zum selben v4', () => {
    // Bis auf den Makropfad: V2 trägt den gespeicherten Pfad des P3-Modells, V1 wird mit dem Regime-Modell nachgerechnet (Z17 T1).
    expect(spielstandHash({ ...migriere(V1), makro: null })).toBe(
      spielstandHash({ ...migriere(V2), makro: null }),
    );
  });

  it('v4 → v5: VPI-Niveau wird nachgerechnet und gleicht dem neu gespielten Spiel', () => {
    let s = startMitObjekt(weltMit(MPB_GILT));
    s = monate(s, weltMit(MPB_GILT), 5);
    const { vpiIdx: _v, ...ohne } = s.makro as NonNullable<typeof s.makro>;
    void _v;
    const v4 = { ...s, meta: { ...s.meta, schemaVersion: 4 }, makro: ohne };
    const m = migriere(v4);
    expect(m.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(m.makro?.vpiIdx).toBe(s.makro?.vpiIdx);
    expect(m.makro?.vpiIdx).toBeGreaterThan(makroParameter().start.vpiIdx);
  });

  it('v4 → v5: Kauferwartung mit Hausgeld 0 (Vorschau Z8) wird nachgerechnet, sonst bleibt sie', () => {
    const s = startMitObjekt(weltMit(MPB_GILT));
    const [id, d] = Object.entries(s.deals)[0] as [string, NonNullable<(typeof s.deals)[string]>];
    const erw = d.erwartung as NonNullable<typeof d.erwartung>;
    expect(erw.hausgeldNichtUmlagefCent).toBeGreaterThan(0);
    const alt = { ...erw, hausgeldNichtUmlagefCent: 0, cfVorSteuernCent: 0 };
    const v4 = {
      ...s,
      meta: { ...s.meta, schemaVersion: 4 },
      deals: { ...s.deals, [id]: { ...d, erwartung: alt } },
    };
    expect(migriere(v4).deals[id]?.erwartung).toEqual(erw);
    expect(migriere({ ...s, meta: { ...s.meta, schemaVersion: 4 } }).deals).toEqual(s.deals);
  });

  it('v5 → v6: leere WEG und Abrechnungen, Rest unverändert', () => {
    const s = startMitObjekt(weltMit(MPB_GILT));
    const {
      weg: _w,
      abrechnungen: _a,
      gebaeude: _g,
      projekte: _p,
      versicherung: _v,
      ereignisse: _e,
      ...alt
    } = s;
    void [_w, _a, _g, _p, _v, _e];
    const m = migriere({ ...alt, meta: { ...s.meta, schemaVersion: 5 } });
    expect(m).toEqual({
      ...s,
      zeit: m.zeit,
      gebaeude: {},
      projekte: {},
      versicherung: leereVersicherung(),
      ereignisse: leereEreignisse(),
    });
    expect(m.weg).toEqual({});
    expect(m.abrechnungen).toEqual({});
  });

  it('v6 → v7: leeres Gebäudemodell, Versicherungen und Ereignisse, Rest unverändert', () => {
    const s = startMitObjekt(weltMit(MPB_GILT));
    const { gebaeude: _g, projekte: _p, versicherung: _v, ereignisse: _e, ...alt } = s;
    void [_g, _p, _v, _e];
    const {
      steuer: _st,
      jahresabschluss: _j,
      spieler: { steuer: _ss, ...spielerAlt },
      ...alt6
    } = alt;
    void [_st, _j, _ss];
    const m = migriere({ ...alt6, spieler: spielerAlt, meta: { ...s.meta, schemaVersion: 6 } });
    expect(m).toEqual({
      ...s,
      zeit: m.zeit,
      gebaeude: {},
      projekte: {},
      versicherung: leereVersicherung(),
      ereignisse: leereEreignisse(),
    });
    expect(m.meta.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('v7 → v8: leere Steuer und Jahresabschlüsse, Variante A mit Jahresnetto als übrigem Einkommen, Rest unverändert', () => {
    const s = startMitObjekt(weltMit(MPB_GILT));
    const {
      steuer: _st,
      jahresabschluss: _j,
      spieler: { steuer: _ss, ...spielerAlt },
      ...alt
    } = s;
    void [_st, _j, _ss];
    const m = migriere({ ...alt, spieler: spielerAlt, meta: { ...s.meta, schemaVersion: 7 } });
    expect(m).toEqual({ ...s, zeit: m.zeit });
    expect(m.steuer).toEqual({ objekte: {}, jahre: {}, bescheide: {} });
    expect(m.jahresabschluss).toEqual({});
    expect(m.spieler.steuer).toEqual({
      variante: 'A_GRENZSTEUERSATZ',
      grenzsteuersatzBp: 4_200,
      zveUebrigJahrCent: s.spieler.nettoMonatCent * 12,
    });
    expect(m.meta.schemaVersion).toBe(SCHEMA_VERSION);
  });

  it('jede Version von 1 bis heute ist bekannt, sonst weist der Speicher den Stand ab', () => {
    for (let v = 1; v <= SCHEMA_VERSION; v++) expect(istBekannteSchemaVersion(v), `Schema ${v}`).toBe(true);
    for (const v of [0, SCHEMA_VERSION + 1, 1.5, '3', undefined])
      expect(istBekannteSchemaVersion(v)).toBe(false);
    // Schema 10 und 11 heben nur die Version.
    const s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff' });
    for (const v of [10, 11]) expect(migriere({ ...s, meta: { ...s.meta, schemaVersion: v } })).toEqual(s);
  });

  it('unbekannte oder fehlende Version: SchemaFehler', () => {
    expect(() => migriere({ ...V1, meta: { ...V1.meta, schemaVersion: 99 } })).toThrow(SchemaFehler);
    expect(() => migriere({ ...V1, meta: { ...V1.meta, schemaVersion: SCHEMA_VERSION + 1 } })).toThrow(
      SchemaFehler,
    );
    expect(() => migriere({ meta: {} })).toThrow(SchemaFehler);
    expect(() => migriere(null)).toThrow(SchemaFehler);
    expect(() => migriere('kaputt')).toThrow(SchemaFehler);
  });

  it('v3 mit Objekt: Einheit E1 mit Bestandsvertrag, Kaution im Treuhandkonto, Review nach 12 Monaten', () => {
    expect(schemaVersionVon(V3)).toBe(3);
    const s = migriere(V3);
    expect(s.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(Object.keys(s.objekte)).toEqual(['O1']);
    expect(s.einheiten.E1).toMatchObject({ objektId: 'O1', status: 'AKTIV', mvId: 'MV1', bewerberIds: [] });
    const mv = s.mietvertraege.MV1;
    expect(mv).toMatchObject({
      einheitId: 'E1',
      mieterId: 'M-O1',
      unter: 'REGULAER',
    });
    // Der Vertrag beginnt beim Verkäufer, vor der Übergabe (§ 566 BGB, LR-75).
    expect(mv?.beginn).toBeLessThan(s.objekte.O1?.nlw as number);
    expect(s.konten.treuhand.MV1).toBe(mv?.kautionCent);
    expect(s.review.O1).toEqual({ faellig: (s.objekte.O1?.nlw as number) + 12, gesehen: false });
    expect(s.konten.giroCent).toBe(V3.konten.giroCent);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('v3 migriert ist bis auf den Kaufpreis bitgleich zum selben Spiel, neu gespielt; zweimal migriert gibt denselben Hash', () => {
    // Den Preisverlauf der Regionen schreibt erst ein gespielter Monat mit, alte Stände haben keinen.
    const { marktverlauf, ...neu } = startMitObjekt(weltMit(MPB_GILT));
    expect(marktverlauf).toBeDefined();
    const m = migriere(V3);
    // Die Angebote des gespeicherten Spiels stammen aus dem Generator von Z7; seit Z14 würfelt er auch MFH, seit ZF steht ein
    // verdeckter Mangel nicht mehr im Preis (Ursache der Abweichungen beim Neuspielen). Seit Z17 T1 trägt V3 den gespeicherten
    // Pfad des P3-Modells (Makro und Regionen). Was vom Kaufpreis abhängt, steht in dieser Liste; alles andere bleibt bitgleich.
    const { konten, journal, posteingang, historie, befehlslog, deals, zeit, angebote, makro, regionen } = m;
    const vomPreis = { konten, journal, posteingang, historie, befehlslog, deals };
    // Seit Z25 steht die Vorgeschichte des Mietvertrags mit dem Angebot fest. Alte Stände behalten die ihres Objekts.
    const { mieter, mietvertraege } = m;
    const nlw = m.objekte.O1?.nlw as MonthIndex;
    const mv = mietvertraege.MV1 as Mietvertrag;
    expect(mv).toMatchObject(vorgeschichte(m.meta.seed, 'O1', nlw, mv.kaltmieteCent));
    const angebot = neu.angebote[neu.objekte.O1?.angebotId as string] as Angebot;
    expect(neu.mietvertraege.MV1).toMatchObject(vorgeschichteVorKauf(angebot, neu.meta.seed) ?? {});
    const o = neu.objekte.O1 as Objekt;
    const alt = m.objekte.O1 as Objekt;
    const { maengel, ...ohneMaengel } = o;
    expect(maengel?.map((x) => x.code)).toEqual(['BAULAST']);
    const objekte = { O1: { ...ohneMaengel, kaufpreisCent: alt.kaufpreisCent, knkCent: alt.knkCent } };
    expect(spielstandHash(m)).toBe(
      spielstandHash({
        ...neu,
        zeit,
        angebote,
        makro,
        regionen,
        mieter,
        mietvertraege,
        ...vomPreis,
        objekte,
      }),
    );
    // Gekaufte Objekte alter Stände bekommen nachträglich keine Folgen.
    expect(alt.maengel).toBeUndefined();
    expect(spielstandHash(migriere(klon(V3)))).toBe(spielstandHash(migriere(klon(V3))));
  });
});
