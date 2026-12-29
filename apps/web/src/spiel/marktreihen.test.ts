import { HISTORISCHE_SZENARIEN, MARKTREIHEN, marktwerte, referenzregionen, szenarioPerId } from '@immo/data';
import {
  grestParameter,
  monatsSchluessel,
  monatsSchritt,
  monthIndex,
  pw,
  type Spielstand,
  SzenarioFehler,
  spielstandHash,
  type Welt,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { historischesSpiel, marktreihenFuerKern } from './marktreihen.ts';
import { baueWeltAusDaten, weltDerApp } from './welt.ts';

const SEED = '0123456789abcdef0123456789abcdef';
const zins = Object.fromEntries(MARKTREIHEN.bauzins10.punkte);
const schluessel = (s: Spielstand) => monatsSchluessel(s.uhr.monat);

describe('Historische Szenarien mit echten Reihen (Z19)', () => {
  it('H2 und H4 starten mit den Reihen der App-Welt', () => {
    expect(HISTORISCHE_SZENARIEN.map((s) => s.id)).toEqual(['h2-niedrigzins', 'h4-zinswende']);
    for (const sz of HISTORISCHE_SZENARIEN)
      expect(() => historischesSpiel(sz, weltDerApp(), SEED)).not.toThrow();
  });

  it('H4: der Bauzins im Spiel entspricht der Bundesbank-Reihe in jedem Monat (12 Monate)', () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    let s = historischesSpiel(sz, weltDerApp(), SEED);
    expect(s.uhr.monat).toBe(monthIndex(2021, 7));
    expect(s.makro?.bauzins10Bp).toBe(zins['2021-07']);
    for (let i = 0; i < 12; i++) {
      s = monatsSchritt(s, weltDerApp());
      expect(s.makro?.bauzins10Bp, schluessel(s)).toBe(zins[schluessel(s)]);
    }
    expect(s.makro?.bauzins10Bp).toBe(zins['2022-07']);
  });

  it('H4: damals geltender Grunderwerbsteuersatz in Bremen (5,0 % statt heute 5,5 %)', () => {
    expect(pw(grestParameter('HB', monthIndex(2021, 7)))).toBe(500);
    expect(pw(grestParameter('HB'))).toBe(550);
  });

  it('Hash je Szenario mit echten Reihen (Golden, 12 Monate H4)', () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    const lauf = (welt: Welt) => {
      let s = historischesSpiel(sz, welt, SEED);
      for (let i = 0; i < 12; i++) s = monatsSchritt(s, welt);
      // Der Preisverlauf der Regionen kam nach ZP dazu und ändert sonst nichts: Ohne das Feld gelten die Hashes weiter.
      const { marktverlauf: _verlauf, ...ohneVerlauf } = s;
      return spielstandHash(ohneVerlauf);
    };
    // Z21: neuer Hash, weil die Szenariodatei H4 jetzt `bewertung.raster` trägt (`meta.szenario.hash`); der Lauf ist unverändert.
    // ZF: neuer Hash, weil sichtbare Zustandsmerkmale statt verdeckter Mängel den Angebotspreis bestimmen und ein Gewerk-Mangel
    // jetzt sein Bauteil trägt. Marktreihen und Zufallsströme sind unverändert.
    // ZG: neuer Hash, weil Wohnungen übereinander in Mehrfamilienhäusern gleich groß sind. Im Vergleich beider Stände ändern sich nur
    // Angebote der Art MFH (Flächen und was daraus folgt).
    // ZR T2: neuer Hash. Es ändert sich nur `angebote.*.wahr.maengel[].bauteil` (Gewerk auch an Elektrik, Dach und Fenstern).
    // ZR T5: neuer Hash. Ursache ist allein `meta.schemaVersion` 11: Mit 10 eingesetzt ergibt derselbe Stand den alten Hash.
    // Z25 T4: neuer Hash. Ursache ist allein `meta.schemaVersion` 12: Mit 11 eingesetzt ergibt derselbe Stand den alten Hash.
    // ZL: neuer Hash, weil 37 Regionen dazukommen, Bestandswerte statt Neubaupreisen gelten und das Spiel die Fassung der Welt
    // speichert. Beleg: Mit den 23 alten Regionen in Fassung 1 kommt weiter der alte Hash heraus.
    // ZP T1: beide Hashes neu, Ursache sind glatte Angebotspreise und das Feld `angebote.*.preise`. Beleg: Mit der alten Rundung auf
    // Cent und ohne das Feld ergeben beide Welten wieder die alten Hashes.
    // Z29 T7: beide Hashes neu, Ursache ist allein `meta.weltHash`, denn der Ereigniskatalog hat sechs neue Einträge. Beleg: Mit dem
    // alten Welt-Hash eingesetzt kommen beide alten Hashes heraus, die Läufe sind unverändert. Nach der Fachprüfung noch einmal neu:
    // Der Satz zur Probezeit in `person.json` ist anders, wieder ändert sich nur `meta.weltHash` (gleicher Beleg).
    const fokus = referenzregionen.filter((r) => ['NDS', 'NRW', 'HB'].includes(r.land));
    const { fassung: _, ...alt } = baueWeltAusDaten(fokus, marktwerte, 1);
    const reihen = marktreihenFuerKern();
    if (!reihen) throw new Error('Reihen fehlen');
    expect(lauf({ ...alt, marktreihen: reihen })).toBe(
      '7296804c866b9bba010bf682c0e934f67544364f5a22569b7b620b6dc822e769',
    );
    expect(lauf(weltDerApp())).toBe('0a9ebcfad49420aa37afd0b4faba485f32f8d5aa2c07082adadc67413e862efb');
  });

  it('ohne Reihen im Datenpaket: Leerzustand mit Grund statt Start', () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    expect(marktreihenFuerKern({ vpi: MARKTREIHEN.vpi })).toBeNull();
    const { marktreihen: _, ...ohne } = weltDerApp();
    try {
      historischesSpiel(sz, ohne, SEED);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(SzenarioFehler);
      expect((e as SzenarioFehler).code).toBe('DATEN');
      expect((e as SzenarioFehler).details).toContain(
        'Bauzins (Zinsbindung über 10 Jahre): keine Reihe im Datenpaket',
      );
    }
  });
});
