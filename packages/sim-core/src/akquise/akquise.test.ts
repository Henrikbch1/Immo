import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { aktiveAngebotIds } from '../angebote/select.ts';
import type { Angebot } from '../angebote/typen.ts';
import { anwenden, befehl, validieren } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { kontoErklaerung } from '../buch/konto.ts';
import { cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { spielerSicht } from '../projektion/spielerSicht.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { baueWelt, type RegionStatisch } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import {
  AUFDECKUNGSMATRIX,
  type Aufdeckung,
  aufdecken,
  einarbeiten,
  leeresWissen,
  schaetzSpanne,
  wahrerWert,
} from './aufdeckung.ts';
import { akquiseParameter } from './parameter.ts';
import { pruefVorschau } from './select.ts';
import { MERKMALE, type Merkmal, PRUEF_ARTEN, type PruefArt } from './typen.ts';

const SEED = '00112233445566778899aabbccddeeff';
const P = akquiseParameter();
const BREMEN: RegionStatisch = {
  id: 'R01',
  ars: '04011',
  name: 'Stadt Bremen',
  land: 'HB',
  lageklasse: 'A',
  etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
  mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
};
const WELT = baueWelt([BREMEN]);

function start(): Spielstand {
  return neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
}

function erstesAngebot(s: Spielstand): Angebot {
  return s.angebote[aktiveAngebotIds(s, 'R01')[0] as string] as Angebot;
}

/** Angebot mit allen fünf Mängeln und geschöntem Exposé (für die Matrix). */
function mitAllenMaengeln(a: Angebot): Angebot {
  return {
    ...a,
    wahr: {
      ...a.wahr,
      flaecheM2x100: 6_120,
      istMieteCent: cents(61_000),
      mikrolageBp: 10_400 as Angebot['wahr']['mikrolageBp'],
      maengel: [
        { code: 'FEUCHTE', kostenCent: cents(900_000) },
        { code: 'GEWERK', kostenCent: cents(1_800_000) },
        { code: 'SONDERUMLAGE', kostenCent: cents(700_000) },
        { code: 'BAULAST', kostenCent: cents(400_000) },
        { code: 'MIETRUECKSTAND', kostenCent: cents(150_000) },
      ],
    },
    expose: { ...a.expose, flaecheM2x100: 6_400, istMieteCent: cents(65_000) },
  };
}

/** Aufdeckungsmatrix 02 §2.4, Spalten Besichtigung, Unterlagen und Gutachter, Zelle für Zelle (– = nicht aufgeführt). */
const MATRIX_DOKU: readonly [PruefArt, Merkmal, Aufdeckung][] = [
  ['BESICHTIGUNG', 'MIKROLAGE', 'VOLL'], // ✓
  ['BESICHTIGUNG', 'WOHNFLAECHE', 'SPANNE'], // grob
  ['BESICHTIGUNG', 'GEWERKE', 'SPANNE'], // ◐ sichtbar
  ['BESICHTIGUNG', 'FEUCHTE', 'VERDACHT'], // Verdacht
  ['UNTERLAGEN', 'IST_MIETE', 'VOLL'], // ✓ Mietverträge, Mieterliste, Zahlungseingang
  ['UNTERLAGEN', 'WOHNFLAECHE', 'VOLL'], // ✓ WoFlV
  ['UNTERLAGEN', 'GEWERKE', 'SPANNE'], // ◐ Alter laut Nachweis, Zustand offen (ZF)
  ['UNTERLAGEN', 'WEG', 'VOLL'], // ✓ Protokolle, Wirtschaftsplan, Vermögensbericht
  ['UNTERLAGEN', 'GRUNDBUCH', 'VOLL'], // ✓ Auszug, Behördenauskünfte
  ['GUTACHTER', 'GEWERKE', 'VOLL'], // ✓ Zustand mit Kosten (ZF)
  ['GUTACHTER', 'FEUCHTE', 'VOLL'], // ✓ Ursache und Kosten (ZF)
];

describe('Aufdeckungsmatrix (02 §2.4)', () => {
  const a = mitAllenMaengeln(erstesAngebot(start()));
  const sicher = { ...P, verdachtFeuchteBp: 10_000 };

  it('Kernmatrix entspricht der Doku, „–“-Zellen decken nichts auf', () => {
    for (const art of PRUEF_ARTEN) {
      const erwartet = Object.fromEntries(MATRIX_DOKU.filter(([x]) => x === art).map(([, m, w]) => [m, w]));
      expect(AUFDECKUNGSMATRIX[art]).toEqual(erwartet);
      const erg = aufdecken(a, art, 0 as never, strom(SEED, 'INSPECTION', 'matrix', art), SEED, sicher);
      expect(Object.keys(erg.merkmale).sort()).toEqual(Object.keys(erwartet).sort());
    }
  });

  it.each(MATRIX_DOKU)('%s deckt %s auf (%s)', (art, m, wie) => {
    const monat = start().uhr.monat;
    const erg = aufdecken(a, art, monat, strom(SEED, 'INSPECTION', 'zelle', art, m), SEED, sicher);
    const w = erg.merkmale[m];
    const t = wahrerWert(a, m);
    if (wie === 'VOLL') {
      expect(w).toEqual({
        stufe: 'GEPRUEFT',
        wert: t,
        genauigkeitBp: P.genauigkeitGeprueftBp,
        quelle: { BESICHTIGUNG: 'BESICHTIGUNG', UNTERLAGEN: 'UNTERLAGE', GUTACHTER: 'GUTACHTEN' }[art],
        monat,
      });
    } else {
      expect(w?.stufe).toBe('SCHAETZUNG');
      if (w?.stufe !== 'SCHAETZUNG') return;
      expect(w.basis).toBe(art);
      if (art === 'UNTERLAGEN') {
        // ZR: Das Alter ergibt einen Rahmen aus öffentlichen Kostensätzen, nie eine Spanne um den wahren Betrag.
        expect(w.spanne[0]).toBe(0);
        expect(w.spanne[1]).toBeGreaterThan(0);
        return;
      }
      expect(w.spanne[0]).toBeLessThanOrEqual(t);
      expect(w.spanne[1]).toBeGreaterThanOrEqual(t);
      expect(w.spanne[1]).toBeGreaterThan(w.spanne[0]);
    }
  });

  it('Exposé-Spalte (◐ Ist-Miete, Wohnfläche, Gewerke, WEG) kommt als Angabe aus dem Exposé', () => {
    const s = start();
    const basis = erstesAngebot(s);
    for (const bausteine of [['ZUSTAND_GEPFLEGT', 'RUECKLAGE_SOLIDE'], ['ZUSTAND_RENOVIERUNG']] as const) {
      const b = { ...basis, expose: { ...basis.expose, textBausteine: [...bausteine] } };
      const sicht = spielerSicht({ ...s, angebote: { ...s.angebote, [b.id]: b } }, b.id);
      expect(sicht.wissen.IST_MIETE).toEqual({
        stufe: 'ANGABE',
        quelle: 'EXPOSE',
        wert: b.expose.istMieteCent,
      });
      expect(sicht.wissen.WOHNFLAECHE).toEqual({
        stufe: 'ANGABE',
        quelle: 'EXPOSE',
        wert: b.expose.flaecheM2x100,
      });
      const zugesichert = bausteine.length === 2;
      for (const m of ['GEWERKE', 'WEG'] as const) {
        expect(sicht.wissen[m]).toEqual(
          zugesichert ? { stufe: 'ANGABE', quelle: 'EXPOSE', wert: 0 } : { stufe: 'UNBEKANNT' },
        );
      }
      for (const m of ['MIKROLAGE', 'FEUCHTE', 'GRUNDBUCH'] as const)
        expect(sicht.wissen[m].stufe).toBe('UNBEKANNT');
    }
  });

  it('Feuchte: kein Verdacht ohne Mangel oder wenn nicht bemerkt', () => {
    const z = () => strom(SEED, 'INSPECTION', 'feuchte');
    const ohne = { ...a, wahr: { ...a.wahr, maengel: a.wahr.maengel.filter((x) => x.code !== 'FEUCHTE') } };
    expect(aufdecken(ohne, 'BESICHTIGUNG', 0 as never, z(), SEED, sicher).merkmale.FEUCHTE).toBeUndefined();
    expect(
      aufdecken(a, 'BESICHTIGUNG', 0 as never, z(), SEED, { ...P, verdachtFeuchteBp: 0 }).merkmale.FEUCHTE,
    ).toBeUndefined();
  });

  it('Befunde: Unterlagen belegen Sonderumlage, Baulast, Mietrückstand; Gewerk und Feuchte erst der Gutachter', () => {
    const z = strom(SEED, 'INSPECTION', 'befunde');
    expect(aufdecken(a, 'UNTERLAGEN', 0 as never, z, SEED).befunde).toEqual({
      SONDERUMLAGE: 700_000,
      BAULAST: 400_000,
      MIETRUECKSTAND: 150_000,
    });
    expect(aufdecken(a, 'GUTACHTER', 0 as never, z, SEED).befunde).toEqual({
      GEWERK: 1_800_000,
      FEUCHTE: 900_000,
    });
    expect(aufdecken(a, 'BESICHTIGUNG', 0 as never, z, SEED).befunde).toEqual({});
  });

  it('Rang: eine spätere Schätzung überschreibt keinen geprüften Wert', () => {
    const monat = start().uhr.monat;
    const auftrag = (art: PruefArt) => ({ art, beauftragt: monat, fertig: monat, kostenCent: cents(0) });
    const u = auftrag('UNTERLAGEN');
    const b = auftrag('BESICHTIGUNG');
    const g = auftrag('GUTACHTER');
    let w = { ...leeresWissen(), laufend: [g, u, b] };
    w = einarbeiten(w, aufdecken(a, 'GUTACHTER', monat, strom(SEED, 'INSPECTION', 'g'), SEED), g);
    w = einarbeiten(w, aufdecken(a, 'UNTERLAGEN', monat, strom(SEED, 'INSPECTION', 'u'), SEED), u);
    w = einarbeiten(w, aufdecken(a, 'BESICHTIGUNG', monat, strom(SEED, 'INSPECTION', 'b'), SEED), b);
    expect(w.merkmale.WOHNFLAECHE?.stufe).toBe('GEPRUEFT');
    expect(w.merkmale.GEWERKE?.stufe).toBe('GEPRUEFT');
    expect(w.merkmale.MIKROLAGE?.stufe).toBe('GEPRUEFT');
    expect(w.laufend).toEqual([]);
    expect(w.erledigt.map((e) => [e.art, e.ergebnis])).toEqual([
      ['GUTACHTER', 'FERTIG'],
      ['UNTERLAGEN', 'FERTIG'],
      ['BESICHTIGUNG', 'FERTIG'],
    ]);
  });

  it('Zwei Schätzungen: Dein eigener Eindruck zählt mehr als das Alter laut Papier, egal in welcher Reihenfolge (ZR)', () => {
    const monat = start().uhr.monat;
    const auftrag = (art: PruefArt) => ({ art, beauftragt: monat, fertig: monat, kostenCent: cents(0) });
    const nach = (reihe: readonly PruefArt[]) => {
      let w = { ...leeresWissen(), laufend: reihe.map(auftrag) };
      for (const art of reihe)
        w = einarbeiten(
          w,
          aufdecken(a, art, monat, strom(SEED, 'INSPECTION', 'eng', art), SEED),
          auftrag(art),
        );
      return w.merkmale.GEWERKE;
    };
    const eins = nach(['UNTERLAGEN', 'BESICHTIGUNG']);
    expect(eins).toEqual(nach(['BESICHTIGUNG', 'UNTERLAGEN']));
    expect(eins).toMatchObject({ stufe: 'SCHAETZUNG', basis: 'BESICHTIGUNG' });
  });

  it('Schätzspanne enthält immer den wahren Wert (Property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 50_000_000 }),
        fc.integer({ min: 0, max: 5_000 }),
        fc.string(),
        (t, g, k) => {
          const [von, bis] = schaetzSpanne(t, g, strom(SEED, 'INSPECTION', k), 0);
          return Number.isInteger(von) && Number.isInteger(bis) && von <= t && t <= bis;
        },
      ),
    );
  });
});

describe('Befehle besichtigungBuchen und unterlagenAnfordern', () => {
  it('Besichtigung: Kosten sofort, Ergebnis im Folgemonat, wahr unverändert (INV-16)', () => {
    const s0 = start();
    const a = erstesAngebot(s0);
    expect(pruefVorschau(s0, a.id, 'BESICHTIGUNG')).toEqual({
      art: 'BESICHTIGUNG',
      kostenCent: P.kostenBesichtigungCent,
      dauerMin: P.dauerBesichtigung,
      dauerMax: P.dauerBesichtigung,
      fehler: null,
    });
    const s1 = anwenden(s0, befehl(s0, { typ: 'besichtigungBuchen', angebotId: a.id }));
    expect(s1.konten.giroCent).toBe(s0.konten.giroCent - P.kostenBesichtigungCent);
    expect(s1.journal.at(-1)).toMatchObject({ art: 'BESICHTIGUNG', betragCent: -P.kostenBesichtigungCent });
    expect(s1.wissen[a.id]?.laufend).toEqual([
      {
        art: 'BESICHTIGUNG',
        beauftragt: s0.uhr.monat,
        fertig: plusMonate(s0.uhr.monat, P.dauerBesichtigung),
        kostenCent: P.kostenBesichtigungCent,
      },
    ]);
    expect(validieren(s1, befehl(s1, { typ: 'besichtigungBuchen', angebotId: a.id }))?.code).toBe(
      'PRUEFUNG_LAEUFT',
    );

    const s2 = monatsSchritt(s1, WELT);
    expect(pruefeInvarianten(s2)).toEqual([]);
    expect(kontoErklaerung(s2).wert).toBe(s2.konten.giroCent);
    const n = s2.posteingang[`BESICHTIGUNG_ERGEBNIS-${s2.uhr.monat}-${a.id}`];
    expect(n?.params).toMatchObject({ angebotId: a.id, EXPOSE_WOHNFLAECHE: a.expose.flaecheM2x100 });
    expect(n?.params.MIKROLAGE).toBe(a.wahr.mikrolageBp);
    expect(Number(n?.params.WOHNFLAECHE_VON)).toBeLessThanOrEqual(a.wahr.flaecheM2x100);
    expect(s2.wissen[a.id]?.laufend).toEqual([]);
    expect(s2.angebote[a.id]?.wahr).toEqual(a.wahr);
    expect(s2.angebote[a.id]?.status).toBe('AKTIV');
    expect(validieren(s2, befehl(s2, { typ: 'besichtigungBuchen', angebotId: a.id }))?.code).toBe(
      'PRUEFUNG_ERLEDIGT',
    );
  });

  it('Unterlagen: 1 bis 2 Monate, Ergebnis nennt Exposé und Unterlage', () => {
    let s = start();
    const a = erstesAngebot(s);
    s = anwenden(s, befehl(s, { typ: 'unterlagenAnfordern', angebotId: a.id }));
    const auftrag = s.wissen[a.id]?.laufend[0];
    const dauer = (auftrag?.fertig ?? 0) - s.uhr.monat;
    expect(dauer).toBeGreaterThanOrEqual(P.dauerUnterlagenMin);
    expect(dauer).toBeLessThanOrEqual(P.dauerUnterlagenMax);
    for (let i = 0; i < dauer; i++) s = monatsSchritt(s, WELT);
    expect(s.angebote[a.id]?.status).toBe('AKTIV'); // bei diesem Seed nicht weggekauft
    const n = s.posteingang[`UNTERLAGEN_ERGEBNIS-${s.uhr.monat}-${a.id}`];
    expect(n?.params).toMatchObject({
      WOHNFLAECHE: a.wahr.flaecheM2x100,
      EXPOSE_WOHNFLAECHE: a.expose.flaecheM2x100,
      IST_MIETE: a.wahr.istMieteCent,
      EXPOSE_IST_MIETE: a.expose.istMieteCent,
    });
    expect(spielerSicht(s, a.id).wissen.WOHNFLAECHE).toMatchObject({
      stufe: 'GEPRUEFT',
      wert: a.wahr.flaecheM2x100,
    });
  });

  it('Fehler: unbekannt, nicht aktiv, zu wenig Geld', () => {
    const s = start();
    const a = erstesAngebot(s);
    const pruefe = (x: Spielstand, angebotId: string) =>
      validieren(x, befehl(x, { typ: 'unterlagenAnfordern', angebotId }))?.code;
    expect(pruefe(s, 'A-R99-0-1')).toBe('ANGEBOT_UNBEKANNT');
    const weg = { ...s, angebote: { ...s.angebote, [a.id]: { ...a, status: 'WEGGEKAUFT' as const } } };
    expect(pruefe(weg, a.id)).toBe('ANGEBOT_NICHT_AKTIV');
    expect(pruefe({ ...s, konten: { ...s.konten, giroCent: P.kostenUnterlagenCent - 1 } }, a.id)).toBe(
      'GELD_FEHLT',
    );
    expect(pruefe(s, a.id)).toBeUndefined();
  });

  it('Wegkauf während der Prüfung: Nachricht „nicht mehr verfügbar“, Kosten bleiben', () => {
    let s = start();
    const a = erstesAngebot(s);
    s = anwenden(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: a.id }));
    s = anwenden(s, befehl(s, { typ: 'unterlagenAnfordern', angebotId: a.id }));
    const weg = { ...s, angebote: { ...s.angebote, [a.id]: { ...a, status: 'WEGGEKAUFT' as const } } };
    const t = monatsSchritt(weg, WELT);
    const n = t.posteingang[`ANGEBOT_NICHT_VERFUEGBAR-${t.uhr.monat}-${a.id}`];
    expect(n?.params).toMatchObject({
      angebotId: a.id,
      status: 'WEGGEKAUFT',
      arten: 'BESICHTIGUNG,UNTERLAGEN',
      kostenCent: P.kostenBesichtigungCent + P.kostenUnterlagenCent,
    });
    expect(Object.values(t.posteingang).some((x) => x.code === 'BESICHTIGUNG_ERGEBNIS')).toBe(false);
    expect(t.wissen[a.id]?.laufend).toEqual([]);
    expect(t.wissen[a.id]?.erledigt.map((e) => e.ergebnis)).toEqual(['ABGEBROCHEN', 'ABGEBROCHEN']);
    expect(t.angebote[a.id]?.status).toBe('WEGGEKAUFT');
    expect(t.journal.filter((b) => b.art === 'BESICHTIGUNG' || b.art === 'UNTERLAGEN')).toHaveLength(2);
    expect(kontoErklaerung(t).wert).toBe(t.konten.giroCent);
    expect(pruefeInvarianten(t)).toEqual([]);
  });

  it('Wegkauf über den Angebotsmarkt (B07) beendet laufende Besichtigungen', () => {
    let s = start();
    let gefunden = false;
    for (let i = 0; i < 24 && !gefunden; i++) {
      for (const id of aktiveAngebotIds(s, 'R01')) {
        if (validieren(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: id })) === null) {
          s = anwenden(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: id }));
        }
      }
      s = monatsSchritt(s, WELT);
      gefunden = Object.values(s.posteingang).some((n) => n.code === 'ANGEBOT_NICHT_VERFUEGBAR');
      expect(pruefeInvarianten(s)).toEqual([]);
    }
    expect(gefunden).toBe(true);
  });

  it('Befehle sind deterministisch (gleiches Log, gleicher Stand)', () => {
    const lauf = () => {
      let s = start();
      const a = erstesAngebot(s);
      s = anwenden(s, befehl(s, { typ: 'unterlagenAnfordern', angebotId: a.id }));
      s = anwenden(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: a.id }));
      for (let i = 0; i < 3; i++) s = monatsSchritt(s, WELT);
      return s;
    };
    expect(lauf()).toEqual(lauf());
  });

  it('jede Merkmalsspalte ist als Merkmal bekannt', () => {
    for (const art of PRUEF_ARTEN)
      for (const m of Object.keys(AUFDECKUNGSMATRIX[art])) expect(MERKMALE).toContain(m);
  });
});
