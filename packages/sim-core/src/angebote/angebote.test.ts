import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { bewertungParameter } from '../bewertung/parameter.ts';
import { wertKern } from '../bewertung/wertkern.ts';
import { cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { type StromName, strom } from '../kern/zufall.ts';
import { wahrheitSichtbar } from '../maengel/select.ts';
import { pw } from '../parameter/parameter.ts';
import { regionStart } from '../region/logik.ts';
import { regionParameter } from '../region/parameter.ts';
import type { MarktPhase, RegionZustand } from '../region/typen.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { baueWelt, type RegionStatisch } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import {
  angeboteVorlauf,
  angebotsMonat,
  erzeugeAngebote,
  marktSchritt,
  poisson,
  wegkaufRateBp,
  type Ziehung,
} from './logik.ts';
import { ANGEBOT_PARAMETER, type AngebotParameter, angebotParameter, GEWERK_BAUTEILE } from './parameter.ts';
import { aktiveAngebotIds, anzahlAktiverAngebote } from './select.ts';
import type { Angebot } from './typen.ts';

const SEED = '00112233445566778899aabbccddeeff';
const P = angebotParameter();
const EINS = 10_000;

/** Bremer Startwerte der Welt wie in region.test.ts (ETW 2.520 €/m², Miete 11,50 €/m², GESCHÄTZT, Quelle Q). */
const BREMEN: RegionStatisch = {
  id: 'R01',
  ars: '04011',
  name: 'Stadt Bremen',
  land: 'HB',
  lageklasse: 'A',
  etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
  mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
};
/** Region der Lageklasse D aus Bund × Lagefaktor D (WELT_PARAMETER, Stand Z6). */
const LAND: RegionStatisch = {
  id: 'R23',
  ars: '05366',
  name: 'Kreis Euskirchen',
  land: 'NRW',
  lageklasse: 'D',
  etwPreisCentJeM2: {
    wert: Math.round((pw('welt.bund.etwPreisJeM2') * pw('welt.lagefaktor.preis.D')) / EINS),
    status: 'GESCHÄTZT',
    stufe: 'BUND',
    quelle: 'welt.bund.etwPreisJeM2 × welt.lagefaktor.preis.D',
  },
  mieteCentJeM2: {
    wert: Math.round((pw('welt.bund.mieteJeM2') * pw('welt.lagefaktor.miete.D')) / EINS),
    status: 'GESCHÄTZT',
    stufe: 'BUND',
    quelle: 'welt.bund.mieteJeM2 × welt.lagefaktor.miete.D',
  },
};
const WELT = baueWelt([LAND, BREMEN]);
const START_MONAT = 322 as MonthIndex;

function ziehung(seed = SEED): Ziehung {
  return (name, ...k) => strom(seed, name, ...k);
}

function zustand(statisch: RegionStatisch, phase: MarktPhase = 'ERHOLUNG'): RegionZustand {
  return { ...regionStart(statisch, regionParameter()), phase };
}

/** Mindestens `n` Angebote einer Region über aufeinanderfolgende Monate (fester Regionszustand). */
function viele(statisch: RegionStatisch, n: number, phase: MarktPhase = 'ERHOLUNG', seed = SEED): Angebot[] {
  const region = zustand(statisch, phase);
  const rng = ziehung(seed);
  const alle: Angebot[] = [];
  for (let m = START_MONAT; alle.length < n; m = plusMonate(m, 1)) {
    alle.push(...erzeugeAngebote({ monat: m, statisch, region, rng }));
  }
  return alle;
}

function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)] as number;
}

function bruttoRenditeBp(a: Angebot): number {
  return (12 * a.wahr.istMieteCent * EINS) / a.preisCent;
}

function spiel(seed = SEED, monate = 0): Spielstand[] {
  let s = neuesSpiel({ profilId: 'S4', seed, welt: WELT });
  const verlauf = [s];
  for (let i = 0; i < monate; i++) {
    s = monatsSchritt(s, WELT);
    verlauf.push(s);
  }
  return verlauf;
}

const BREMEN_2000 = viele(BREMEN, 2_000);

describe('Poisson über expDet (02 §2.3, 02 §1.6)', () => {
  it('Mittel und Varianz ≈ λ über 4.000 Schlüssel', () => {
    for (const lambda of [1.5, 6, 12]) {
      const n = 4_000;
      const xs = Array.from({ length: n }, (_, i) =>
        poisson(lambda, strom(SEED, 'OFFERS', 'test', i), 1_000),
      );
      const mittel = xs.reduce((a, b) => a + b, 0) / n;
      const varianz = xs.reduce((a, b) => a + (b - mittel) * (b - mittel), 0) / n;
      expect(Math.abs(mittel - lambda)).toBeLessThan(0.05 * lambda + 0.05);
      expect(Math.abs(varianz - lambda)).toBeLessThan(0.15 * lambda + 0.1);
    }
  });

  it('λ ≤ 0 und keine Plätze ergeben 0; die Grenze wird nie überschritten', () => {
    const w = strom(SEED, 'OFFERS', 'grenze');
    expect(poisson(0, w, 40)).toBe(0);
    expect(poisson(5, w, 0)).toBe(0);
    for (let i = 0; i < 200; i++)
      expect(poisson(30, strom(SEED, 'OFFERS', 'g', i), 3)).toBeLessThanOrEqual(3);
  });
});

describe('Generator ETW (02 §2.3)', () => {
  it('INV-17: Mittel des Angebotspreises ohne Aufschlag über 2.000 Angebote = Wert des sichtbaren Zustands ± 2 %', () => {
    const region = zustand(BREMEN);
    let ohneAufschlag = 0;
    let wert = 0;
    for (const a of BREMEN_2000) {
      ohneAufschlag += (a.preisCent * EINS) / (EINS + a.verkaeufer.aufschlagBp);
      wert += wertKern(BREMEN, region, wahrheitSichtbar(a.wahr));
    }
    expect(Math.abs(ohneAufschlag / wert - 1)).toBeLessThan(0.02);
  });

  it('ZF: Ein verdeckter Mangel steht nicht im Preis, der Verkäufer nennt ihn nicht', () => {
    const region = zustand(BREMEN);
    const mit = BREMEN_2000.filter((a) => a.wahr.maengel.some((m) => m.code === 'GEWERK'));
    let preis = 0;
    let sichtbar = 0;
    let wahr = 0;
    for (const a of mit) {
      preis += (a.preisCent * EINS) / (EINS + a.verkaeufer.aufschlagBp);
      sichtbar += wertKern(BREMEN, region, wahrheitSichtbar(a.wahr));
      wahr += wertKern(BREMEN, region, a.wahr);
    }
    expect(mit.length).toBeGreaterThan(50);
    expect(Math.abs(preis / sichtbar - 1)).toBeLessThan(0.03);
    expect(wahr).toBeLessThan(sichtbar);
  });

  it('Gewerk nennt ein Bauteil, das dir gehört (ZR), Sonderumlage ein Bauteil der Gemeinschaft, andere Mängel keins', () => {
    for (const a of BREMEN_2000)
      for (const m of a.wahr.maengel) {
        if (m.code === 'GEWERK') expect(GEWERK_BAUTEILE[a.objektart]).toContain(m.bauteil);
        else if (m.code === 'SONDERUMLAGE')
          expect(['DACH', 'FASSADE', 'FENSTER', 'LEITUNGEN']).toContain(m.bauteil);
        else expect(m.bauteil).toBeUndefined();
      }
  });

  it('Aufschlag im Mittel wie aus Phase und Motiv erwartet (Spannen 02 §2.3, ±60 bp)', () => {
    const ph: MarktPhase = 'ERHOLUNG';
    let erwartet = (P.aufschlagMinBp[ph] + P.aufschlagMaxBp[ph]) / 2;
    for (const m of ['EILIG', 'NORMAL', 'FISHING', 'ERBE'] as const) {
      erwartet += (P.motivAnteilBp[m] * P.aufschlagMotivBp[m]) / EINS;
    }
    const mittel = BREMEN_2000.reduce((s, a) => s + a.verkaeufer.aufschlagBp, 0) / BREMEN_2000.length;
    expect(Math.abs(mittel - erwartet)).toBeLessThan(60);
  });

  it('Aufschlagspannen der Parameter: BOOM innerhalb +5…+15 %, TAL innerhalb −5…+3 % (02 §2.3)', () => {
    expect(P.aufschlagMinBp.BOOM).toBeGreaterThanOrEqual(500);
    expect(P.aufschlagMaxBp.BOOM).toBeLessThanOrEqual(1_500);
    expect(P.aufschlagMinBp.TAL).toBeGreaterThanOrEqual(-500);
    expect(P.aufschlagMaxBp.TAL).toBeLessThanOrEqual(300);
  });

  it('Exposé: Fläche ≥ wahr und ≤ +8 %, Miete ≥ Ist und ≤ +25 % (Grenzen als Parameter, 02 §2.3)', () => {
    expect(P.schoenungFlaecheMaxBp).toBe(800);
    expect(P.schoenungMieteMaxBp).toBe(2_500);
    for (const a of BREMEN_2000) {
      expect(a.expose.flaecheM2x100).toBeGreaterThanOrEqual(a.wahr.flaecheM2x100);
      expect(a.expose.flaecheM2x100 * EINS).toBeLessThanOrEqual(
        a.wahr.flaecheM2x100 * (EINS + P.schoenungFlaecheMaxBp),
      );
      expect(a.expose.istMieteCent).toBeGreaterThanOrEqual(a.wahr.istMieteCent);
      expect(a.expose.istMieteCent * EINS).toBeLessThanOrEqual(
        a.wahr.istMieteCent * (EINS + P.schoenungMieteMaxBp),
      );
      expect(a.expose.baujahr).toBe(a.wahr.baujahr);
    }
  });

  it('Anteil geschönter Exposés im Band 20–60 % (02 §2.3) und wie der Kanal-Parameter', () => {
    for (const k of ['PORTAL', 'MAKLER', 'OFFMARKET'] as const) {
      expect(P.schoenungAnteilBp[k]).toBeGreaterThanOrEqual(2_000);
      expect(P.schoenungAnteilBp[k]).toBeLessThanOrEqual(6_000);
    }
    const portal = BREMEN_2000.filter((a) => a.kanal === 'PORTAL');
    const geschoent = portal.filter(
      (a) => a.expose.flaecheM2x100 > a.wahr.flaecheM2x100 || a.expose.istMieteCent > a.wahr.istMieteCent,
    );
    // Δ = 0 ist bei Schönung möglich, daher nur Untergrenze knapp unter dem Parameter.
    expect(geschoent.length / portal.length).toBeGreaterThan(P.schoenungAnteilBp.PORTAL / EINS - 0.06);
    expect(geschoent.length / portal.length).toBeLessThan(P.schoenungAnteilBp.PORTAL / EINS + 0.04);
  });

  it('Off-Market-Anteil im Band 3–8 % (02 §2.3)', () => {
    const anteil = BREMEN_2000.filter((a) => a.kanal === 'OFFMARKET').length / BREMEN_2000.length;
    expect(anteil).toBeGreaterThan(0.03);
    expect(anteil).toBeLessThan(0.08);
  });

  it.each([
    ['Bremen (A)', BREMEN],
    ['Lageklasse D', LAND],
  ] as const)('Renditemix im Band (13 §3.3): %s', (_, statisch) => {
    const angebote = statisch === BREMEN ? BREMEN_2000 : viele(statisch, 2_000);
    const r = angebote.map(bruttoRenditeBp);
    const m = median(r);
    expect(m).toBeGreaterThanOrEqual(P.renditeSchnellBp);
    expect(m).toBeLessThan(P.renditeSeltenBp);
    expect(Math.abs(m - P.renditeTypischBp)).toBeLessThanOrEqual(P.renditeTypischBp / 2);
    const selten = r.filter((x) => x >= P.renditeSeltenBp).length / r.length;
    expect(selten * EINS).toBeLessThanOrEqual(P.renditeSeltenAnteilBp);
  });

  it('Mängel häufiger bei Altbau und schlechtem Zustand als bei jungem, gutem Bestand (LR-12)', () => {
    const quote = (f: (a: Angebot) => boolean) => {
      const xs = BREMEN_2000.filter(f);
      return xs.filter((a) => a.wahr.maengel.length > 0).length / xs.length;
    };
    const alt = quote(
      (a) => a.wahr.baujahr < pw('val.baujahr.grenze.nachkrieg') && a.wahr.zustand === 'SCHLECHT',
    );
    const jung = quote((a) => a.wahr.baujahr >= pw('val.baujahr.grenze.jung') && a.wahr.zustand === 'GUT');
    expect(alt).toBeGreaterThan(jung);
  });

  it('Wahrheit im Wertebereich der Parameter; Ist-Miete ≤ Marktmiete (Property über Seeds)', () => {
    fc.assert(
      fc.property(fc.stringMatching(/^[0-9a-f]{8}$/), (seed) => {
        for (const a of viele(BREMEN, 20, 'TAL', seed)) {
          const w = a.wahr;
          expect(Number.isSafeInteger(w.flaecheM2x100)).toBe(true);
          // Bei einem MFH ist die Fläche im Kopf die Summe der Einheiten; die Grenzen gelten je Einheit.
          for (const f of w.einheiten?.map((e) => e.flaecheM2x100) ?? [w.flaecheM2x100]) {
            expect(f).toBeGreaterThanOrEqual(P.flaecheMin);
            expect(f).toBeLessThanOrEqual(P.flaecheMax);
          }
          expect(w.mikrolageBp).toBeGreaterThanOrEqual(P.mikroMinBp);
          expect(w.mikrolageBp).toBeLessThanOrEqual(P.mikroMaxBp);
          expect(w.baujahr).toBeGreaterThanOrEqual(P.baujahrMin);
          expect(w.baujahr).toBeLessThanOrEqual(P.baujahrMax);
          expect(w.istMieteCent).toBeLessThanOrEqual(w.marktmieteCent);
          // Ein MFH hat leere Einheiten (Ist-Miete 0): die Untergrenze gilt nur je vermieteter Einheit.
          for (const e of w.einheiten?.filter((x) => x.istMieteCent > 0) ?? [w]) {
            expect(e.istMieteCent * EINS).toBeGreaterThanOrEqual(
              Math.floor(e.marktmieteCent * P.unterschreitungMinBp) - EINS,
            );
          }
          expect(a.preisCent).toBeGreaterThan(0);
          expect(a.verkaeufer.aufschlagBp).toBeGreaterThanOrEqual(
            P.aufschlagMinBp.TAL + Math.min(...Object.values(P.aufschlagMotivBp)),
          );
        }
      }),
      { numRuns: 30 },
    );
  });

  it('Ids deterministisch A-<region>-<monat>-<n>, n fortlaufend ab 1', () => {
    const region = zustand(BREMEN);
    for (let m = START_MONAT; m < START_MONAT + 24; m++) {
      const neu = erzeugeAngebote({ monat: m as MonthIndex, statisch: BREMEN, region, rng: ziehung() });
      expect(neu.map((a) => a.id)).toEqual(neu.map((_, i) => `A-R01-${m}-${i + 1}`));
    }
  });

  it('höchstens `frei` neue Angebote; mehr Freiraum ändert die ersten nicht', () => {
    const region = zustand(BREMEN, 'TAL');
    const p: AngebotParameter = { ...P, lambda: { ...P.lambda, A: 30 } };
    const voll = erzeugeAngebote({ monat: START_MONAT, statisch: BREMEN, region, rng: ziehung(), p });
    const drei = erzeugeAngebote({
      monat: START_MONAT,
      statisch: BREMEN,
      region,
      rng: ziehung(),
      p,
      frei: 3,
    });
    expect(voll.length).toBeGreaterThan(3);
    expect(drei).toEqual(voll.slice(0, 3));
    expect(
      erzeugeAngebote({ monat: START_MONAT, statisch: BREMEN, region, rng: ziehung(), p, frei: 0 }),
    ).toEqual([]);
  });
});

describe('Wahrheit unabhängig vom Prüfen (02 §1.6, Schlüsselregel)', () => {
  it('anderer EXPOSE-Strom ändert die Wahrheit nicht', () => {
    const region = zustand(BREMEN);
    const normal = ziehung();
    const andererExpose: Ziehung = (name: StromName, ...k) =>
      name === 'EXPOSE' ? strom('ffff', name, ...k) : normal(name, ...k);
    for (let m = START_MONAT; m < START_MONAT + 12; m++) {
      const a = erzeugeAngebote({ monat: m as MonthIndex, statisch: BREMEN, region, rng: normal });
      const b = erzeugeAngebote({ monat: m as MonthIndex, statisch: BREMEN, region, rng: andererExpose });
      expect(b.map((x) => x.wahr)).toEqual(a.map((x) => x.wahr));
      expect(b.map((x) => x.preisCent)).toEqual(a.map((x) => x.preisCent));
    }
  });

  it('gleiche Wahrheit, ob besichtigt wird oder nicht (Wissen zu Angeboten über 12 Monate)', () => {
    let ohne = spiel()[0] as Spielstand;
    let mit = ohne;
    for (let i = 0; i < 12; i++) {
      // „Besichtigt“: Wissen zu den ersten drei aktiven Bremer Angeboten (direkt gesetzt, ohne Befehl und Kosten).
      const ids = aktiveAngebotIds(mit, 'R01').slice(0, 3);
      const wissen = { ...mit.wissen };
      for (const id of ids)
        wissen[id] ??= {
          merkmale: {},
          laufend: [
            { art: 'BESICHTIGUNG', beauftragt: mit.uhr.monat, fertig: mit.uhr.monat, kostenCent: cents(0) },
          ],
          erledigt: [],
          befunde: {},
        };
      mit = monatsSchritt({ ...mit, wissen }, WELT);
      ohne = monatsSchritt(ohne, WELT);
      expect(aktiveAngebotIds(mit, 'R01')).toEqual(aktiveAngebotIds(ohne, 'R01'));
      for (const [id, a] of Object.entries(ohne.angebote)) expect(mit.angebote[id]).toEqual(a);
    }
    // Mit Wissen bleiben auch verschwundene Angebote samt Status erhalten.
    expect(Object.keys(mit.angebote).length).toBeGreaterThanOrEqual(Object.keys(ohne.angebote).length);
  });
});

describe('Determinismus', () => {
  it('gleicher Seed → gleiche Angebote in Bremen in Monat 1 bis 12; anderer Seed → andere', () => {
    const a = spiel(SEED, 12);
    const b = spiel(SEED, 12);
    const c = spiel('0123456789abcdef', 12);
    const bremen = (s: Spielstand) => Object.values(s.angebote).filter((x) => x.regionId === 'R01');
    for (let m = 1; m <= 12; m++) {
      expect(pruefsumme(bremen(a[m] as Spielstand))).toBe(pruefsumme(bremen(b[m] as Spielstand)));
      expect(pruefsumme(bremen(a[m] as Spielstand))).not.toBe(pruefsumme(bremen(c[m] as Spielstand)));
    }
  });

  it('Angebote einer Region hängen nicht von anderen Regionen der Welt ab', () => {
    const nurBremen = baueWelt([BREMEN]);
    const rng = ziehung();
    const zwei = angeboteVorlauf(WELT, { R01: zustand(BREMEN), R23: zustand(LAND) }, rng, START_MONAT);
    const eine = angeboteVorlauf(nurBremen, { R01: zustand(BREMEN) }, rng, START_MONAT);
    expect(Object.values(zwei).filter((a) => a.regionId === 'R01')).toEqual(Object.values(eine));
  });
});

describe('Markt: Verfall, Wegkauf, Bestand (02 §2.3)', () => {
  const region = zustand(BREMEN);
  const [basis] = erzeugeAngebote({
    monat: START_MONAT,
    statisch: BREMEN,
    region,
    rng: ziehung(),
    p: { ...P, lambda: { ...P.lambda, A: 30 } },
  }) as [Angebot];

  it('Verfall: alle τ Monate −2…−6 %, nach der letzten Stufe Rücknahme', () => {
    const ohneWegkauf: AngebotParameter = { ...P, wegkaufMinBp: 0, wegkaufMaxBp: 0 };
    const tau = P.verfallTau.ERHOLUNG;
    let a = basis;
    for (let alter = 1; alter <= tau * (P.verfallStufen + 1); alter++) {
      const vorher = a;
      a = marktSchritt(
        a,
        BREMEN,
        region,
        plusMonate(START_MONAT, alter),
        ziehung(),
        ohneWegkauf,
        bewertungParameter(),
      );
      if (alter % tau !== 0) {
        expect(a).toBe(vorher);
      } else if (alter < tau * (P.verfallStufen + 1)) {
        const senkung = (vorher.preisCent - a.preisCent) / vorher.preisCent;
        expect(senkung).toBeGreaterThanOrEqual(P.senkungMinBp / EINS - 1e-6);
        expect(senkung).toBeLessThanOrEqual(P.senkungMaxBp / EINS + 1e-6);
        expect(a.preisschritt).toBe(vorher.preisschritt + 1);
      }
    }
    expect(a.preisschritt).toBe(P.verfallStufen);
    expect(a.status).toBe('ZURUECKGEZOGEN');
  });

  it('Wegkauf je Monat im Band 5–20 %; Überpreis senkt die Rate; Off-Market seltener als Portal', () => {
    const wert = wertKern(BREMEN, region, basis.wahr);
    expect(P.wegkaufMinBp).toBeGreaterThanOrEqual(500);
    expect(P.wegkaufMaxBp).toBeLessThanOrEqual(2_000);
    const zuPreis = (f: number, kanal: Angebot['kanal']) =>
      wegkaufRateBp({ ...basis, kanal, preisCent: cents(Math.round(wert * f)) }, wert, region, P);
    for (const f of [0.8, 1, 1.1, 1.3]) {
      for (const k of ['PORTAL', 'MAKLER', 'OFFMARKET'] as const) {
        expect(zuPreis(f, k)).toBeGreaterThanOrEqual(P.wegkaufMinBp);
        expect(zuPreis(f, k)).toBeLessThanOrEqual(P.wegkaufMaxBp);
      }
    }
    expect(zuPreis(1.1, 'PORTAL')).toBeLessThan(zuPreis(1, 'PORTAL'));
    expect(zuPreis(1, 'OFFMARKET')).toBeLessThan(zuPreis(1, 'PORTAL'));
  });

  it('höchstens offers.max_aktiv aktive Angebote je Region, auch bei hohem λ', () => {
    const p: AngebotParameter = { ...P, lambda: { A: 50, B: 50, C: 50, D: 50 } };
    const regionen = { R01: zustand(BREMEN, 'TAL'), R23: zustand(LAND, 'TAL') };
    let bestand: Record<string, Angebot> = {};
    for (let m = START_MONAT; m < START_MONAT + 12; m++) {
      bestand = angebotsMonat(bestand, WELT, regionen, {}, m as MonthIndex, ziehung(), p);
      expect(anzahlAktiverAngebote({ angebote: bestand }, 'R01')).toBeLessThanOrEqual(P.maxAktiv);
      expect(anzahlAktiverAngebote({ angebote: bestand }, 'R23')).toBeLessThanOrEqual(P.maxAktiv);
    }
    expect(anzahlAktiverAngebote({ angebote: bestand }, 'R01')).toBe(P.maxAktiv);
    expect(P.maxAktiv).toBe(40);
  });

  it('verschwundene Angebote ohne Wissen werden entfernt, mit Wissen bleiben sie samt Status', () => {
    const p: AngebotParameter = { ...P, wegkaufMinBp: EINS, wegkaufMaxBp: EINS };
    const regionen = { R01: region, R23: zustand(LAND) };
    const bestand = { [basis.id]: basis };
    const ohne = angebotsMonat(bestand, WELT, regionen, {}, plusMonate(START_MONAT, 1), ziehung(), p);
    expect(ohne[basis.id]).toBeUndefined();
    const mit = angebotsMonat(
      bestand,
      WELT,
      regionen,
      { [basis.id]: {} },
      plusMonate(START_MONAT, 1),
      ziehung(),
      p,
    );
    expect(mit[basis.id]?.status).toBe('WEGGEKAUFT');
  });
});

describe('Engine B07 und Spielstart', () => {
  it('neues Spiel mit Welt: Bremen hat schon im Startmonat Angebote (Anfangsbestand), ohne Welt keine', () => {
    const [s] = spiel() as [Spielstand];
    expect(anzahlAktiverAngebote(s, 'R01')).toBeGreaterThan(0);
    for (const a of Object.values(s.angebote)) expect(a.eingestellt).toBeLessThanOrEqual(START_MONAT);
    expect(neuesSpiel({ profilId: 'S4', seed: SEED }).angebote).toEqual({});
  });

  it('Bremen nach 1 und 12 Monaten mit aktiven Angeboten; Invarianten über 60 Monate', () => {
    const verlauf = spiel(SEED, 60);
    expect(anzahlAktiverAngebote(verlauf[1] as Spielstand, 'R01')).toBeGreaterThan(0);
    expect(anzahlAktiverAngebote(verlauf[12] as Spielstand, 'R01')).toBeGreaterThan(0);
    for (const s of verlauf) expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Spiel ohne Welt gestartet: erster Monat mit Welt erzeugt den Anfangsbestand nach (wie neuesSpiel)', () => {
    const ohne = neuesSpiel({ profilId: 'S4', seed: SEED });
    expect(ohne.angebote).toEqual({});
    const s = monatsSchritt(ohne, WELT);
    expect(anzahlAktiverAngebote(s, 'R01')).toBeGreaterThan(0);
    const alt = Object.values(s.angebote).filter((a) => a.eingestellt < s.uhr.monat);
    expect(alt.length).toBeGreaterThan(0);
    expect(monatsSchritt(ohne, WELT)).toEqual(s);
  });

  it('select: nur aktive Ids der Region, neueste zuerst, ohne Wahrheit', () => {
    const s = spiel(SEED, 3)[3] as Spielstand;
    const ids = aktiveAngebotIds(s, 'R01');
    expect(ids.length).toBe(anzahlAktiverAngebote(s, 'R01'));
    const eingestellt = ids.map((id) => s.angebote[id]?.eingestellt ?? 0);
    expect(eingestellt).toEqual([...eingestellt].sort((a, b) => b - a));
    for (const id of ids) {
      expect(id).toMatch(/^A-R01-\d+-\d+$/);
      expect(s.angebote[id]?.status).toBe('AKTIV');
    }
    expect(aktiveAngebotIds(s, 'R99')).toEqual([]);
  });
});

describe('Parameter', () => {
  it('jeder Angebotsparameter hat Status, Quelle und Stand; Geschätztes verweist auf LR-12 bis LR-16', () => {
    for (const par of Object.values(ANGEBOT_PARAMETER)) {
      expect(['BELEGT', 'ABGELEITET', 'GESCHÄTZT', 'DESIGN']).toContain(par.status);
      expect(par.quelle.length).toBeGreaterThan(0);
      expect(par.stand).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      if (par.status === 'GESCHÄTZT') expect(par.luecke).toMatch(/^LR-(1[2-6]|83)$/);
    }
  });

  it('Anteile summieren sich zu 100 %', () => {
    const summe = (xs: Record<string, number>) => Object.values(xs).reduce((a, b) => a + b, 0);
    expect(summe(P.motivAnteilBp)).toBe(EINS);
    expect(summe(P.baujahrAnteilBp)).toBe(EINS);
    expect(summe(P.gewerkEtwBp)).toBe(EINS);
    expect(summe(P.gewerkMfhBp)).toBe(EINS);
    for (const k of ['ALTBAU', 'NACHKRIEG', 'MODERN', 'JUNG'] as const) {
      expect(P.zustandGutBp[k] + P.zustandSchlechtBp[k]).toBeLessThanOrEqual(EINS);
    }
  });
});

describe('Bayern kennt keine Baulasten (ZL)', () => {
  it('kein Angebot dort hat den Mangel, jedes trägt den Vermerk; anderswo ist es umgekehrt', () => {
    const by = vieleAngebote(1_500, {}, 'BY');
    expect(by.every((a) => a.ohneBaulasten === true)).toBe(true);
    expect(by.some((a) => a.wahr.maengel.some((m) => m.code === 'BAULAST'))).toBe(false);
    const hb = vieleAngebote(1_500);
    expect(hb.some((a) => 'ohneBaulasten' in a)).toBe(false);
    expect(hb.some((a) => a.wahr.maengel.some((m) => m.code === 'BAULAST'))).toBe(true);
  });

  it('sonst ist dort alles gleich: derselbe Wurf, nur ohne Baulast', () => {
    const ohne = (a: Angebot) => ({
      ...a.wahr,
      maengel: a.wahr.maengel.filter((m) => m.code !== 'BAULAST'),
    });
    const by = vieleAngebote(200, {}, 'BY');
    const hb = vieleAngebote(200);
    expect(by.map(ohne)).toEqual(hb.map(ohne));
    expect(by.map((a) => a.preisCent)).toEqual(hb.map((a) => a.preisCent));
  });
});

describe('Runde Preise und Preisverlauf (ZP)', () => {
  it('Angebote starten mit glatten Beträgen: 1.000 € ab 100.000 €, darunter 500 €', () => {
    const alle = vieleAngebote(1_000);
    for (const a of alle) expect(a.preisCent % (a.preisCent >= 10_000_000 ? 100_000 : 50_000), a.id).toBe(0);
    expect(alle.some((a) => a.preisCent < 10_000_000)).toBe(true);
  });

  it('jede Senkung ist echt, glatt und steht im Verlauf, der beim heutigen Preis endet', () => {
    let gesenkt = 0;
    const regionen = { R01: zustand(BREMEN), R23: zustand(LAND) };
    let bestand = angeboteVorlauf(WELT, regionen, ziehung(), START_MONAT);
    for (let m = 1; m <= 12; m++) {
      bestand = angebotsMonat(bestand, WELT, regionen, {}, plusMonate(START_MONAT, m), ziehung());
      for (const a of Object.values(bestand)) {
        if (a.preisschritt === 0) {
          expect(a.preise).toBeUndefined();
          continue;
        }
        gesenkt++;
        const preise = a.preise ?? [];
        expect(preise).toHaveLength(a.preisschritt + 1);
        expect(preise[0]?.ab).toBe(a.eingestellt);
        expect(preise.at(-1)?.preisCent).toBe(a.preisCent);
        for (let i = 1; i < preise.length; i++) {
          expect(preise[i]?.preisCent as number).toBeLessThan(preise[i - 1]?.preisCent as number);
          expect(preise[i]?.ab as number).toBeGreaterThan(preise[i - 1]?.ab as number);
        }
        expect(a.preisCent % 50_000).toBe(0);
      }
    }
    expect(gesenkt).toBeGreaterThan(20);
  });
});
