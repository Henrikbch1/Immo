/** Auflösung nicht gekaufter Angebote (Z26 T1, T2): ehrlich gerechnet, nie zu früh, nie mehr als drei. */
import { beforeAll, describe, expect, it } from 'vitest';
import { leeresWissen } from '../akquise/aufdeckung.ts';
import type { AngebotsWissen, Deal } from '../akquise/typen.ts';
import type { Angebot, MangelCode } from '../angebote/typen.ts';
import { wertKern } from '../bewertung/wertkern.ts';
import { neuerStapel, stapelZu } from '../dokumente/logik.ts';
import { bp, cents } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monthIndex, plusMonate } from '../kern/kalender.ts';

import type { RundgangWissen, Stelle } from '../rundgang/typen.ts';
import { STELLEN } from '../rundgang/typen.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, reichesSpiel, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { AUGE_BEREICHE, auge } from './auge.ts';
import { aufloesungenDesJahres, schicksal } from './schicksal.ts';

const WELT = weltMit(MPB_GILT);
const besichtigt = (monat: MonthIndex, mehr: Partial<AngebotsWissen> = {}): AngebotsWissen => ({
  ...leeresWissen(),
  erledigt: [
    { art: 'BESICHTIGUNG', beauftragt: monat, fertig: monat, kostenCent: cents(0), ergebnis: 'FERTIG' },
  ],
  ...mehr,
});

/** Spiel, in dem alle Angebote der ersten Monate besichtigt wurden, zwei Jahre später. */
let start: Spielstand;
let spaeter: Spielstand;
beforeAll(() => {
  start = monate(reichesSpiel(WELT), WELT, 1);
  const m = start.uhr.monat;
  start = {
    ...start,
    wissen: Object.fromEntries(Object.keys(start.angebote).map((id) => [id, besichtigt(m)])),
  };
  spaeter = monate(start, WELT, 24);
}, 60_000);

/** Stand mit einem einzelnen, von Hand gebauten Angebot. */
function mit(a: Partial<Angebot>, w: AngebotsWissen, deals: Deal[] = []): Spielstand {
  const vorlage = Object.values(spaeter.angebote).find(
    (x) => x.objektart === (a.objektart ?? 'ETW'),
  ) as Angebot;
  const angebot = { ...vorlage, status: 'WEGGEKAUFT' as const, ...a, id: 'A' };
  return {
    ...spaeter,
    angebote: { A: angebot },
    wissen: { A: w },
    deals: Object.fromEntries(deals.map((d) => [d.id, d])),
  };
}
const mangel = (code: MangelCode, bauteil?: 'HEIZUNG') => ({
  code,
  kostenCent: cents(1_000_000),
  ...(bauteil ? { bauteil } : {}),
});
const mitMangel = (code: MangelCode, bauteil?: 'HEIZUNG'): Partial<Angebot> => {
  const v = Object.values(spaeter.angebote).find((x) => x.objektart === 'ETW') as Angebot;
  return { wahr: { ...v.wahr, maengel: [mangel(code, bauteil) as Angebot['wahr']['maengel'][number]] } };
};

describe('schicksal', () => {
  it('erst zwölf Monate nach der Entscheidung und nie, solange das Angebot noch zu haben ist (INV-09)', () => {
    const m = plusMonate(spaeter.uhr.monat, -12);
    expect(schicksal(mit({}, besichtigt(m)), 'A')).not.toBeNull();
    expect(schicksal(mit({}, besichtigt(plusMonate(m, 1))), 'A')).toBeNull();
    expect(schicksal(mit({ status: 'AKTIV' }, besichtigt(m)), 'A')).toBeNull();
    expect(schicksal(mit({}, leeresWissen()), 'A')).toBeNull();
    expect(schicksal(spaeter, 'gibt-es-nicht')).toBeNull();
  });

  it('ändert den Spielstand nicht (INV-08)', () => {
    const vorher = spielstandHash(spaeter);
    aufloesungenDesJahres(spaeter, jahrVon(spaeter.uhr.monat));
    expect(spielstandHash(spaeter)).toBe(vorher);
  });

  it('der Wert ist der Wertkern beim Einstellen, abzüglich der verschwiegenen Mängel (INV-17)', () => {
    let n = 0;
    const statisch = WELT.regionen[0];
    if (!statisch) throw new Error('Region fehlt');
    const frisch = Object.values(start.angebote).filter((a) => a.eingestellt === start.uhr.monat - 1);
    for (const a of frisch) {
      const region = start.regionen[a.regionId];
      if (!region) continue;
      const s = { ...mit({}, besichtigt(plusMonate(spaeter.uhr.monat, -12))) };
      const x = schicksal({ ...s, angebote: { A: { ...a, id: 'A', status: 'WEGGEKAUFT' } } }, 'A');
      const kern = wertKern(statisch, region, a.wahr);
      expect(Math.abs((x?.wertCent ?? 0) - kern) / kern).toBeLessThan(0.02);
      n++;
    }
    expect(n).toBeGreaterThan(0);
  });

  it('Urteil: deutlich über dem Wert zu teuer, höchstens Wert günstig, dazwischen fair', () => {
    const urteil = (aufschlag: number, spaeterCent?: number) =>
      schicksal(
        mit(
          {
            ...mitMangel('FEUCHTE'),
            wahr: { ...(mitMangel('FEUCHTE').wahr as Angebot['wahr']), maengel: [] },
            preise: [{ ab: 0 as MonthIndex, preisCent: cents(20_000_000) }],
            preisCent: cents(spaeterCent ?? 20_000_000),
            verkaeufer: { motiv: 'NORMAL', aufschlagBp: bp(aufschlag) },
          },
          besichtigt(plusMonate(spaeter.uhr.monat, -12)),
        ),
        'A',
      )?.urteil;
    expect(urteil(1_500)).toBe('ZU_TEUER');
    expect(urteil(500)).toBe('FAIR');
    expect(urteil(0)).toBe('GUENSTIG');
    // Nach einer Preissenkung zählt der letzte Preis gegen den Wert von damals.
    expect(urteil(500, 18_000_000)).toBe('GUENSTIG');
  });

  it('trennt erkannt, übersehen, nicht geprüft und verborgen', () => {
    const m = plusMonate(spaeter.uhr.monat, -12);
    const rundgang = (stufe: 'UNAUFFAELLIG' | 'DEUTLICH', angestrichen: Stelle[] = []): RundgangWissen => ({
      selbst: true,
      gesehen: Object.fromEntries(STELLEN.map((x) => [x, { stufe, variante: 0 }])),
      angestrichen,
    });
    const wie = (code: MangelCode, w: AngebotsWissen, bauteil?: 'HEIZUNG') =>
      schicksal(mit(mitMangel(code, bauteil), w), 'A')?.maengel[0]?.erkennbar;
    const heizung = (w: Partial<AngebotsWissen>) => wie('GEWERK', besichtigt(m, w), 'HEIZUNG');
    expect(heizung({ rundgang: rundgang('DEUTLICH') })).toBe('UEBERSEHEN');
    expect(heizung({ rundgang: rundgang('DEUTLICH', ['HEIZUNG']) })).toBe('ERKANNT');
    expect(heizung({ rundgang: rundgang('UNAUFFAELLIG') })).toBe('VERBORGEN');
    expect(heizung({ rundgang: { selbst: true, gesehen: {}, angestrichen: [] } })).toBe('NICHT_GEPRUEFT');
    expect(heizung({ befunde: { GEWERK: cents(1) } })).toBe('ERKANNT');
    // Unterlagen nie angefordert, dann angefordert und nicht angestrichen.
    expect(wie('SONDERUMLAGE', besichtigt(m))).toBe('NICHT_GEPRUEFT');
    const mitPapier = besichtigt(m, { dokumente: { ...neuerStapel(m, 2), offen: false } });
    const s = mit(mitMangel('MIETRUECKSTAND'), mitPapier);
    expect(stapelZu(mitPapier, s.angebote.A as Angebot, s.meta.seed).length).toBeGreaterThan(0);
    expect(schicksal(s, 'A')?.maengel[0]?.erkennbar).toBe('UEBERSEHEN');
  });

  it('nennt, wie es für dich endete; gekaufte Objekte lösen sich hier nicht auf', () => {
    const m = plusMonate(spaeter.uhr.monat, -14);
    const deal = (d: Partial<Deal>): Deal => ({
      id: 'D1',
      angebotId: 'A',
      status: 'ABGELEHNT',
      unter: 'OFFEN',
      seit: m,
      gebote: [],
      antragIds: [],
      termine: {},
      warnungen: [],
      verdeckt: { reservationCent: cents(0) },
      ...d,
    });
    const gebot = { monat: m, runde: 1, preisCent: cents(1) };
    const weg = (d: Partial<Deal>) => schicksal(mit({}, besichtigt(m), [deal(d)]), 'A')?.weg;
    expect(weg({ ende: { monat: m, grund: 'ABBRUCH' } })).toBe('ABGELEHNT');
    expect(weg({ status: 'VERLOREN', gebote: [gebot], ende: { monat: m, grund: 'WEGGEKAUFT' } })).toBe(
      'ZU_SPAET',
    );
    expect(weg({ status: 'VERLOREN', ende: { monat: m, grund: 'WEGGEKAUFT' } })).toBe('OHNE_GEBOT');
    expect(weg({ status: 'BESTAND' })).toBeUndefined();
  });
});

describe('aufloesungenDesJahres', () => {
  it('höchstens drei Fälle, keiner doppelt, jeder nur in einem Jahr, die Zählung passt', () => {
    const jahre = [0, 1, 2].map((k) => jahrVon(start.uhr.monat) + k);
    const gesehen = new Set<string>();
    let gesamt = 0;
    for (const jahr of jahre) {
      const a = aufloesungenDesJahres(spaeter, jahr);
      expect(a.faelle.length).toBeLessThanOrEqual(3);
      expect(a.zuTeuer + a.guenstig).toBeLessThanOrEqual(a.gesamt);
      for (const x of a.faelle) {
        expect(gesehen.has(x.angebotId)).toBe(false);
        gesehen.add(x.angebotId);
        expect(x.urteil !== 'FAIR' || x.maengel.length > 0).toBe(true);
        expect(x.marktBp).not.toBeNull();
      }
      gesamt += a.gesamt;
    }
    expect(gesamt).toBeGreaterThan(5);
    expect(gesehen.size).toBeGreaterThan(0);
    // Im Jahr der Entscheidung löst sich nichts auf, der Bericht kündigt es nur an.
    const erstes = aufloesungenDesJahres(spaeter, jahrVon(start.uhr.monat));
    const zweites = aufloesungenDesJahres(spaeter, jahrVon(start.uhr.monat) + 1);
    expect(erstes.gesamt).toBe(0);
    expect(erstes.wartend).toBe(zweites.gesamt);
    expect(monthIndex(jahre[0] as number, 1)).toBeLessThan(spaeter.uhr.monat);
  });

  it('nimmt den Fall mit dem größten Versäumnis auf, auch wenn andere Preise weiter daneben lagen', () => {
    const jahr = jahrVon(start.uhr.monat) + 1;
    const a = aufloesungenDesJahres(spaeter, jahr);
    const alle = Object.keys(spaeter.wissen).flatMap((id) => schicksal(spaeter, id) ?? []);
    const versaeumt = alle.filter((x) =>
      x.maengel.some((m) => m.erkennbar === 'NICHT_GEPRUEFT' || m.erkennbar === 'UEBERSEHEN'),
    );
    expect(versaeumt.length > 0).toBe(true);
    expect(a.faelle.some((x) => versaeumt.some((y) => y.angebotId === x.angebotId))).toBe(true);
  });
});

describe('auge (Z26 T3)', () => {
  it('zählt jeden aufgelösten Mangel genau einmal; eigene Objekte erst, wenn der Mangel herauskam (INV-09)', () => {
    const alle = Object.keys(spaeter.wissen).flatMap((id) => schicksal(spaeter, id)?.maengel ?? []);
    const a = auge(spaeter);
    expect(a.gesamt).toBe(alle.length);
    expect(a.gesamt).toBeGreaterThan(0);
    const summe = AUGE_BEREICHE.flatMap((b) => Object.values(a.bereiche[b])).reduce((x, y) => x + y, 0);
    expect(summe).toBe(a.gesamt);

    const gekauft = startMitObjekt(WELT, undefined, 'ETW', [
      { code: 'GEWERK', kostenCent: cents(900_000), bauteil: 'HEIZUNG' },
      { code: 'FEUCHTE', kostenCent: cents(700_000) },
    ]);
    const o = Object.values(gekauft.objekte)[0];
    if (!o) throw new Error('kein Objekt');
    const mitWissen = { ...gekauft, wissen: { [o.angebotId]: leeresWissen() } };
    // Die Heizung zeigt sich bei der Übergabe, die Feuchte ist noch verdeckt und darf sich nicht verraten.
    expect(auge(mitWissen).gesamt).toBe(1);
    expect(auge(mitWissen).bereiche.HAUS.NICHT_GEPRUEFT).toBe(1);
  });
});
