import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { BETRKV_KATALOG } from '../betriebskosten/katalog.ts';
import { KOSTENARTEN } from '../betriebskosten/typen.ts';
import { cents } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { MPB_GILT, monate, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { wegErklaerung } from './erklaerung.ts';
import {
  hausgeld,
  hausgeldAufteilung,
  hausgeldPositionen,
  hausgeldSumme,
  istUmlagefaehig,
  ruecklageAnteilCent,
  teileAuf,
  uebersetze,
  wegErzeugen,
  wegIdFuer,
} from './hausgeld.ts';

const rngFuer =
  (seed: string) =>
  (name: Parameters<typeof strom>[1], ...k: (string | number)[]) =>
    strom(seed, name, ...k);

describe('Teilung', () => {
  it('teileAuf: Summe bleibt exakt (Property)', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 5_000_000 }),
        fc.array(fc.integer({ min: 1, max: 10_000 }), { minLength: 1, maxLength: 12 }),
        (summe, gewichte) => {
          const teile = teileAuf(summe, gewichte);
          expect(teile.reduce((a, b) => a + b, 0)).toBe(summe);
          expect(teile.every((t) => t >= 0)).toBe(true);
        },
      ),
    );
  });
});

describe('WEG und Wirtschaftsplan (T4)', () => {
  it('Σ MEA = 100 % bei jeder erzeugten WEG; Hausgeld der Wohnung ergibt genau den Betrag (Property)', () => {
    fc.assert(
      fc.property(
        fc.stringMatching(/^[0-9a-f]{8,16}$/),
        fc.integer({ min: 5_000, max: 200_000 }),
        (seed, haus) => {
          const w = wegErzeugen('O1', cents(haus), rngFuer(seed || 'a'));
          expect(w.einheiten.reduce((a, e) => a + e.meaBp, 0)).toBe(10_000);
          expect(w.einheiten[0]?.eigentuemer).toBe('SPIELER');
          expect(w.einheiten.length).toBeGreaterThanOrEqual(pw('weg.miteigentuemer.min') + 1);
          expect(w.einheiten.length).toBeLessThanOrEqual(pw('weg.miteigentuemer.max') + 1);
          // hausgeld = Σ Positionen × MEA
          expect(hausgeldSumme(w)).toBe(haus);
          expect(Object.keys(w.npcProfile)).toHaveLength(w.einheiten.length - 1);
        },
      ),
    );
  });

  it('Positionen: jede Art genau einmal, Summe der drei Gruppen wie `hausgeldAufteilung`', () => {
    const haus = cents(30_000);
    const pos = hausgeldPositionen(haus);
    const arten = pos.map((p) => p.art);
    expect(new Set(arten).size).toBe(arten.length);
    const t = hausgeldAufteilung(haus);
    const summe = (f: (a: (typeof arten)[number]) => boolean) =>
      pos.filter((p) => f(p.art)).reduce((a, p) => a + p.cent, 0);
    expect(summe((a) => istUmlagefaehig(a))).toBe(t.UMLAGEF);
    expect(summe((a) => a === 'RUECKLAGE')).toBe(t.RUECKLAGE);
    expect(summe((a) => !istUmlagefaehig(a) && a !== 'RUECKLAGE')).toBe(t.NICHT_UMLAGEF);
  });

  it('Übersetzung vollständig: umlagefähige Positionen gehen in die Prüfkette, alles andere bleibt beim Eigentümer', () => {
    const w = wegErzeugen('O1', cents(30_000), rngFuer('abcd'));
    for (const { position } of hausgeld(w)) {
      const u = uebersetze(position);
      expect(u.grund.length).toBeGreaterThan(0);
      expect(u.ziel).toBe(BETRKV_KATALOG[position.art].umlagefaehig ? 'PRUEFKETTE' : 'EIGENTUEMER');
    }
    for (const art of [
      'VERWALTUNG',
      'RUECKLAGE',
      'INSTANDHALTUNG',
      'KONTOFUEHRUNG',
      'VERSAMMLUNG',
    ] as const) {
      expect(uebersetze({ art }).ziel).toBe('EIGENTUEMER');
    }
    // Sonderumlage ist nie umlagefähig; keine Art ist zugleich ohne Übersetzung.
    expect(uebersetze({ art: 'SONDERUMLAGE' }).ziel).toBe('EIGENTUEMER');
    for (const art of KOSTENARTEN) expect(['PRUEFKETTE', 'EIGENTUEMER']).toContain(uebersetze({ art }).ziel);
  });

  it('Rücklage: Soll aus Jahreszuführung, Anteil nach MEA', () => {
    const w = wegErzeugen('O1', cents(30_000), rngFuer('abcd'));
    expect(w.ruecklageSollCent).toBeGreaterThan(w.ruecklageCent);
    const summe = w.einheiten.reduce((a, e) => a + ruecklageAnteilCent(w, e.eigentuemer), 0);
    expect(Math.abs(summe - w.ruecklageCent)).toBeLessThanOrEqual(w.einheiten.length);
  });
});

describe('Erklärung Hausgeld und Rücklage (O-01)', () => {
  it('Rechenweg ergibt dieselben Werte wie Hausgeld und Rücklage-Anteil', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 5_000, max: 200_000 }),
        fc.string({ minLength: 1, maxLength: 6 }),
        (haus, seed) => {
          const w = wegErzeugen('O1', cents(haus), rngFuer(seed));
          const k = wegErklaerung(w);
          expect(k['weg.hausgeld']?.wert).toBe(hausgeldSumme(w));
          expect(k['weg.ruecklage.anteil']?.wert).toBe(ruecklageAnteilCent(w));
          const umlagef = hausgeld(w)
            .filter((h) => BETRKV_KATALOG[h.position.art].umlagefaehig)
            .reduce((a, h) => a + h.anteilCent, 0);
          expect(k['weg.hausgeld.umlagefaehig']?.wert).toBe(umlagef);
          for (const h of hausgeld(w))
            expect(k[`weg.hausgeld.pos.${h.position.art}`]?.wert).toBe(h.anteilCent);
        },
      ),
    );
  });
});

describe('WEG-Engine (A03, A15)', () => {
  const WELT = weltMit(MPB_GILT);

  it('legt die WEG beim ersten Hausgeld an, bucht je umlagefähiger Position mit `betrkvNr` und hält die Summe', () => {
    let s = startMitObjekt(WELT);
    const nlw = s.objekte.O1?.nlw as number;
    s = monate(s, WELT, 6);
    const w = s.weg[wegIdFuer('O1')];
    expect(w).toBeDefined();
    const haus = s.angebote[s.objekte.O1?.angebotId as string]?.wahr.hausgeldCent as number;
    const monat = s.journal.filter((b) => b.monat === nlw + 2 && b.art.startsWith('HAUSGELD'));
    expect(-monat.reduce((a, b) => a + b.betragCent, 0)).toBe(haus);
    const umlagef = monat.filter((b) => b.art === 'HAUSGELD_UMLAGEF');
    expect(umlagef.length).toBeGreaterThan(1);
    expect(umlagef.every((b) => typeof b.betrkvNr === 'number')).toBe(true);
    expect(new Set(umlagef.map((b) => b.betrkvNr)).size).toBe(umlagef.length);
    expect(monat.filter((b) => b.art !== 'HAUSGELD_UMLAGEF').every((b) => b.betrkvNr === undefined)).toBe(
      true,
    );
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Rücklage der WEG wächst um die Zuführung und bleibt vom Girokonto getrennt', () => {
    let s = startMitObjekt(WELT);
    s = monate(s, WELT, 2);
    const vorher = s.weg[wegIdFuer('O1')]?.ruecklageCent as number;
    const giroVorher = s.konten.giroCent;
    s = monate(s, WELT, 3);
    const w = s.weg[wegIdFuer('O1')];
    expect(w?.ruecklageCent).toBeGreaterThan(vorher);
    // Das Girokonto ist die Summe des Journals, die WEG-Rücklage steht nicht darin (getrennte Konten).
    expect(s.journal.reduce((a, b) => a + b.betragCent, 0)).toBe(s.konten.giroCent);
    expect(s.konten.giroCent).not.toBe(giroVorher + (w?.ruecklageCent ?? 0) - vorher);
  });

  it('Dezember: Abrechnungsspitze je Position, Jahresabrechnung mit Plan und Ist gespeichert', () => {
    let s = startMitObjekt(WELT);
    s = monate(s, WELT, 30);
    const abrechnungen = Object.values(s.weg[wegIdFuer('O1')]?.abrechnungen ?? {});
    expect(abrechnungen.length).toBeGreaterThanOrEqual(1);
    const a = abrechnungen[0];
    expect(a?.posten.length).toBeGreaterThan(5);
    expect(a?.posten.every((p) => p.istCent >= 0)).toBe(true);
    const spitzen = s.journal.filter((b) => b.art === 'HAUSGELD_SPITZE');
    expect(spitzen.length).toBeGreaterThan(0);
    // Summe der Spitzen eines Jahres = Plan − Ist (Vorzeichen: Nachschuss ist ein Abfluss).
    const jahr = a?.jahr as number;
    const summe = spitzen
      .filter((b) => 2000 + Math.floor(b.monat / 12) === jahr)
      .reduce((x, b) => x + b.betragCent, 0);
    const erwartet = (a?.posten ?? []).reduce((x, p) => x + p.planCent - p.istCent, 0);
    expect(summe).toBe(erwartet);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('gleicher Seed, gleiche WEG', () => {
    const a = monate(startMitObjekt(WELT), WELT, 14);
    const b = monate(startMitObjekt(WELT), WELT, 14);
    expect(a.weg).toEqual(b.weg);
  });
});
