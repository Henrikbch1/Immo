import { describe, expect, it } from 'vitest';
import type { Angebot } from '../angebote/typen.ts';
import { einheitenVon } from '../bestand/select.ts';
import { hausBild, objektBild, planAuftrag, schnitteZu } from '../grundriss/select.ts';
import { cents } from '../kern/geld.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { MPB_GILT, monate, SEED, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { erwarteteBewerberBp } from './bewerber.ts';
import { schnittDerEinheit, schnittMieteBp, schnittNachfrageBp } from './schnitt.ts';
import type { Einheit } from './typen.ts';

type Inserat = NonNullable<Einheit['inserat']>;

const WELT = weltMit(MPB_GILT);
const basis = {
  kaltmieteCent: cents(50_000),
  vergleichsmieteCent: cents(50_000),
  leerstandBp: 300,
  kanal: 'SELBST' as const,
};
const erwartet = (schnittPunkte?: number, kalt = 50_000) =>
  erwarteteBewerberBp({ ...basis, kaltmieteCent: cents(kalt), schnittPunkte });

describe('Wirkung des Grundrisses (Z28 T5)', () => {
  it('besserer Schnitt nie weniger Bewerber, Durchschnitt ohne Wirkung, Deckel auf beiden Seiten', () => {
    for (let p = 1; p <= 100; p++) expect(erwartet(p), String(p)).toBeGreaterThanOrEqual(erwartet(p - 1));
    expect(erwartet(pw('lease.schnitt.mitte'))).toBe(erwartet());
    const max = pw('lease.schnitt.max');
    expect(schnittNachfrageBp(0)).toBe(-max);
    for (let p = 0; p <= 100; p++) expect(Math.abs(schnittNachfrageBp(p))).toBeLessThanOrEqual(max);
  });

  it('die entsprechende Miete bringt so viele Bewerber wie eine durchschnittliche Wohnung zur Vergleichsmiete', () => {
    for (const p of [45, 60, 80, 95]) {
      const kalt = Math.round((50_000 * (10_000 + schnittMieteBp(p))) / 10_000);
      expect(Math.abs(erwartet(p, kalt) - erwartet()) / erwartet(), String(p)).toBeLessThan(0.05);
    }
  });

  it('im Mittel über viele Angebote ändert sich die Nachfrage um weniger als 2 %', () => {
    const punkte = vieleAngebote(400).flatMap((a) => schnitteZu(SEED, a).map((x) => x.punkte));
    const mittel = punkte.reduce((n, p) => n + schnittNachfrageBp(p), 0) / punkte.length;
    expect(Math.abs(mittel)).toBeLessThan(200);
    expect(new Set(punkte).size).toBeGreaterThan(20);
  }, 20_000);

  it('bewertet genau den Plan, den Exposé und Objekt zeigen, je Einheit einmal', () => {
    const alle = vieleAngebote(60);
    const etw = alle.find((a) => !a.expose.einheiten) as Angebot;
    const mfh = alle.find((a) => a.expose.einheiten) as Angebot;
    const e = planAuftrag(SEED, etw);
    const m = planAuftrag(SEED, mfh);
    if (e.art !== 'ETW' || m.art !== 'MFH') throw new Error('Art');
    expect(schnitteZu(SEED, etw)).toEqual([objektBild(e.auftrag).schnitt]);
    expect(schnitteZu(SEED, mfh)).toEqual(hausBild(m.auftrag).wohnungen.map((w) => w.schnitt));
    expect(schnitteZu(SEED, etw)).toBe(schnitteZu(SEED, etw));
    // Anderes Spiel, anderer Plan: Der Zwischenspeicher verwechselt sie nicht.
    const andere = schnitteZu('ffeeddccbbaa99887766554433221100', etw);
    expect(andere).not.toBe(schnitteZu(SEED, etw));
  });

  it('jede Einheit eines Hauses hat ihren eigenen Schnitt', () => {
    const s = startMitObjekt(WELT, SEED, 'MFH');
    const o = Object.values(s.objekte)[0] as Spielstand['objekte'][string];
    const a = s.angebote[o.angebotId] as Angebot;
    const einheiten = einheitenVon(s, o.id);
    expect(einheiten.map((x) => schnittDerEinheit(s, x.id))).toEqual([...schnitteZu(s.meta.seed, a)]);
    expect(schnittDerEinheit(s, 'gibt-es-nicht')).toBeNull();
  });

  it('das Inserat merkt sich die Bewertung; ältere Inserate laufen ohne sie weiter wie bisher', () => {
    const s = startMitObjekt(WELT);
    const e = Object.values(s.einheiten)[0] as Spielstand['einheiten'][string];
    const { mvId: _mv, ...rest } = e;
    const leer: Spielstand = {
      ...s,
      mietvertraege: {},
      mieter: {},
      einheiten: { [e.id]: { ...rest, status: 'LEER_HERRICHTUNG' } },
      konten: { ...s.konten, treuhand: {} },
    };
    const x = tue(leer, WELT, {
      typ: 'inserieren',
      einheitId: e.id,
      kaltmieteCent: 40_000,
      kanal: 'SELBST',
    });
    expect(x.einheiten[e.id]?.inserat?.schnittPunkte).toBe(schnittDerEinheit(s, e.id)?.punkte);
    const mit = (schnittPunkte?: number) => {
      const { schnittPunkte: _alt, ...inserat } = (x.einheiten[e.id] as Einheit).inserat as Inserat;
      const neu = { ...inserat, ...(schnittPunkte === undefined ? {} : { schnittPunkte }) };
      const y = { ...x, einheiten: { [e.id]: { ...(x.einheiten[e.id] as Einheit), inserat: neu } } };
      return Object.keys(monate(y, WELT, 1).bewerber).length;
    };
    expect(mit()).toBe(mit(pw('lease.schnitt.mitte')));
    expect(mit(100)).toBeGreaterThanOrEqual(mit(0));
  });
});
