import { describe, expect, it } from 'vitest';
import { anwenden, befehl, validieren } from '../befehle/befehle.ts';
import { bp, eur } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import type { MakroZustand } from '../makro/typen.ts';
import { pw } from '../parameter/parameter.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { monate, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { anschlussOptionen, anschlussUebersicht, restschuldBis, standardfolge } from './anschluss.ts';
import { beziehung } from './beziehung.ts';
import type { Darlehen } from './typen.ts';

const WELT = weltMit();

/** Darlehen, dessen Bindung in `bis` Monaten endet. */
function mitEnde(bis: number, tweak: Partial<Darlehen> = {}): Spielstand {
  const basis = standMitDarlehen(WELT, 0);
  return standMitDarlehen(WELT, 108, { bindungEnde: (basis.uhr.monat + bis) as MonthIndex, ...tweak });
}

const mitZins = (s: Spielstand, bauzins10Bp: number): Spielstand => ({
  ...s,
  makro: { ...(s.makro as MakroZustand), bauzins10Bp: bp(bauzins10Bp) },
});

describe('anschlussOptionen (Z15 T4)', () => {
  const s = mitEnde(10);
  const u = anschlussUebersicht(s, 'L1', WELT);

  it('liefert je Option Δ Rate, Restschuld am Ende, CF neu, Stresswert und Break-even', () => {
    expect(u).not.toBeNull();
    const opts = u?.optionen ?? [];
    expect(opts.map((o) => o.option)).toEqual([
      'PROLONGATION',
      'UMSCHULDUNG',
      'FORWARD',
      'ABLOESUNG',
      'VERKAUF',
    ]);
    for (const o of opts.filter((x) => ['PROLONGATION', 'UMSCHULDUNG', 'FORWARD'].includes(x.option))) {
      expect(o.verfuegbar).toBe(true);
      expect(o.rateNeuCent).toBeGreaterThan(0);
      expect(o.deltaRateCent).toBe(o.rateNeuCent - (s.darlehen.L1 as Darlehen).rateCent);
      expect(o.stressRateCent).toBeGreaterThan(o.rateNeuCent);
      expect(o.restschuldNeuEndeCent).toBeLessThan(o.restschuldBeiEndeCent);
      expect(o.breakEvenZinsBp).toBeGreaterThanOrEqual(0);
      expect(o.explain.vereinfachungen).toContain('anschlussZinsGeschaetzt');
    }
  });

  it('Restschuld am Bindungsende folgt dem Tilgungsplan des laufenden Darlehens', () => {
    const d = s.darlehen.L1 as Darlehen;
    const r = restschuldBis(d, s.uhr.monat, d.bindungEnde);
    expect(r).toBeLessThan(d.restschuldCent);
    expect(u?.restschuldBeiEndeCent).toBe(r);
  });

  it('Verkauf ist sichtbar, aber gesperrt (Z16); Ablösung nur mit Liquidität', () => {
    const verkauf = u?.optionen.find((o) => o.option === 'VERKAUF');
    expect(verkauf).toMatchObject({ verfuegbar: false, sperrGrund: 'VERKAUF_FOLGT' });
    const arm = { ...s, konten: { ...s.konten, giroCent: eur(1_000) } };
    const a = anschlussOptionen(arm, 'L1', WELT).find((o) => o.option === 'ABLOESUNG');
    expect(a).toMatchObject({ verfuegbar: false, sperrGrund: 'LIQUIDITAET' });
  });

  it('Fenster: Prolongation und Umschuldung erst in den letzten 12 Monaten, Forward bis 60 Monate vorher', () => {
    const frueh = anschlussUebersicht(mitEnde(30), 'L1', WELT);
    expect(frueh?.imFenster).toBe(false);
    expect(frueh?.optionen.find((o) => o.option === 'PROLONGATION')).toMatchObject({ sperrGrund: 'FENSTER' });
    expect(frueh?.optionen.find((o) => o.option === 'FORWARD')?.verfuegbar).toBe(true);
    const sehrFrueh = anschlussUebersicht(mitEnde(70), 'L1', WELT);
    expect(sehrFrueh?.optionen.find((o) => o.option === 'FORWARD')).toMatchObject({ sperrGrund: 'VORLAUF' });
  });

  it('Forward trägt einen Aufschlag je Jahr Vorlauf gegenüber dem Zins von heute', () => {
    const f6 = anschlussUebersicht(mitEnde(6), 'L1', WELT)?.optionen.find((o) => o.option === 'FORWARD');
    const f30 = anschlussUebersicht(mitEnde(30), 'L1', WELT)?.optionen.find((o) => o.option === 'FORWARD');
    expect((f30?.zinsBp ?? 0) - (f6?.zinsBp ?? 0)).toBe(pw('bank.forward.aufschlagJeJahrBp') * 2);
  });

  it('Umschuldung kostet laut Parameter, der Rest der Optionen nichts', () => {
    const o = u?.optionen.find((x) => x.option === 'UMSCHULDUNG');
    expect(o?.kostenCent).toBe(
      Math.round(((u?.restschuldBeiEndeCent ?? 0) * pw('bank.umschuldung.kostenBp')) / 10_000),
    );
    expect(u?.optionen.find((x) => x.option === 'PROLONGATION')?.kostenCent).toBe(0);
  });

  it('die robusteste Option steht fest, ist aber nie eine Vorauswahl der Daten', () => {
    expect(['PROLONGATION', 'UMSCHULDUNG', 'FORWARD']).toContain(u?.robusteste);
  });

  it('Vorschau ist hash-neutral (INV-08) und rein', () => {
    const vorher = spielstandHash(s);
    const a = anschlussOptionen(s, 'L1', WELT);
    expect(anschlussOptionen(s, 'L1', WELT)).toEqual(a);
    expect(spielstandHash(s)).toBe(vorher);
  });

  it('S4: bei höherem Zins steigt die Rate und der Cashflow sinkt', () => {
    const tief = anschlussOptionen(mitZins(s, 250), 'L1', WELT).find((o) => o.option === 'PROLONGATION');
    const hoch = anschlussOptionen(mitZins(s, 650), 'L1', WELT).find((o) => o.option === 'PROLONGATION');
    expect(hoch?.zinsBp).toBeGreaterThan(tief?.zinsBp ?? 0);
    expect(hoch?.rateNeuCent).toBeGreaterThan(tief?.rateNeuCent ?? 0);
    expect(hoch?.cfNeuCent).toBeLessThan(tief?.cfNeuCent ?? 0);
    expect(hoch?.deltaRateCent).toBeGreaterThan(0);
  });

  it('Bankbeziehung senkt nur den Zins der Prolongation, wächst mit Krediten und Jahren (INV-14)', () => {
    const b = beziehung(s, (s.darlehen.L1 as Darlehen).bankId);
    expect(b.darlehen).toBe(1);
    expect(b.punkte).toBe(pw('bank.beziehung.punkteJeDarlehen') + 9 * pw('bank.beziehung.punkteJeJahr'));
    expect(b.rabattBp).toBeLessThanOrEqual(pw('bank.beziehung.rabattMaxBp'));
    const fremd = beziehung(s, 'unbekannt');
    expect(fremd.punkte).toBe(0);
  });
});

describe('Stopp-Regeln, Wahl und Standardfolge', () => {
  it('der Posteingang hält 12, 6 und 3 Monate vor dem Ende an und nennt die Standardfolge', () => {
    let x = mitEnde(14);
    const nachrichten: Array<[number, number]> = [];
    for (let i = 0; i < 15; i++) {
      x = monate(x, WELT, 1);
      for (const n of Object.values(x.posteingang)) {
        if (n.code === 'ANSCHLUSS_FENSTER' && n.monat === x.uhr.monat)
          nachrichten.push([n.monat, Number(n.params.monateBisEnde)]);
      }
    }
    expect(nachrichten.map(([, rest]) => rest)).toEqual([12, 6, 3]);
    const n = x.posteingang['ANSCHLUSS_FENSTER-L1-1'];
    expect(n?.params.standardZinsBp).toBeGreaterThan(0);
    expect(n?.frist).toBe(Number(n?.params.bindungEnde));
  });

  it('Standardfolge greift genau im Monat des Bindungsendes: variabel, neue Rate, Nachricht, keine Zinsbindung', () => {
    let x = mitEnde(3);
    const ende = (x.darlehen.L1 as Darlehen).bindungEnde;
    const erwartet = standardfolge({ ...x, uhr: { ...x.uhr, monat: ende } }, 'L1', WELT);
    while (x.uhr.monat < ende - 1) {
      x = monate(x, WELT, 1);
      expect((x.darlehen.L1 as Darlehen).variabel).toBeUndefined();
    }
    x = monate(x, WELT, 1);
    expect(x.uhr.monat).toBe(ende);
    const d = x.darlehen.L1 as Darlehen;
    expect(d.variabel).toBe(true);
    expect(d.sollzinsBp).toBeGreaterThan(0);
    expect(d.rateCent).toBeGreaterThan(0);
    expect(Object.values(x.posteingang).some((n) => n.code === 'ANSCHLUSS_STANDARDFOLGE')).toBe(true);
    expect(erwartet?.zinsBp).toBeGreaterThan(0);
  });

  it('Umschuldung gewählt: wirkt am Bindungsende, kostet laut Parameter, Darlehen trägt die neue Kondition', () => {
    let x = mitEnde(8);
    const alt = x.darlehen.L1 as Darlehen;
    const o = anschlussOptionen(x, 'L1', WELT).find((v) => v.option === 'UMSCHULDUNG');
    x = tue(x, WELT, { typ: 'anschlussWaehlen', darlehenId: 'L1', option: 'UMSCHULDUNG' });
    expect((x.darlehen.L1 as Darlehen).anschluss?.option).toBe('UMSCHULDUNG');
    expect((x.darlehen.L1 as Darlehen).sollzinsBp).toBe(alt.sollzinsBp);
    x = monate(x, WELT, 8);
    const d = x.darlehen.L1 as Darlehen;
    expect(d.anschluss).toBeUndefined();
    expect(d.bankId).toBe(o?.bankId);
    expect(d.sollzinsBp).toBe(o?.zinsBp);
    expect(d.bindungEnde).toBe(alt.bindungEnde + 120);
    expect(d.variabel).toBeUndefined();
    const kosten = x.journal.find(
      (b) => b.darlehenId === 'L1' && b.ursache?.typ === 'BEFEHL' && b.art === 'ZINS_DARLEHEN',
    );
    expect(-(kosten?.betragCent ?? 0)).toBe(o?.kostenCent);
    // Keine Standardfolge-Nachricht, wenn gewählt wurde.
    expect(Object.values(x.posteingang).some((n) => n.code === 'ANSCHLUSS_STANDARDFOLGE')).toBe(false);
  });

  it('die Wahl schließt die Stopp-Nachrichten', () => {
    let x = mitEnde(13);
    x = monate(x, WELT, 1);
    expect(x.posteingang['ANSCHLUSS_FENSTER-L1-1']?.stoppt).toBe(true);
    x = tue(x, WELT, { typ: 'anschlussWaehlen', darlehenId: 'L1', option: 'PROLONGATION' });
    expect(x.posteingang['ANSCHLUSS_FENSTER-L1-1']).toMatchObject({ stoppt: false, status: 'ENTSCHIEDEN' });
  });

  it('gesperrte Optionen und doppelte Wahl werden abgelehnt', () => {
    const x = mitEnde(30);
    const f = validieren(
      x,
      befehl(x, { typ: 'anschlussWaehlen', darlehenId: 'L1', option: 'PROLONGATION' }),
      WELT,
    );
    expect(f).toMatchObject({ code: 'ANSCHLUSS_GESPERRT', params: { grund: 'FENSTER' } });
    const y = tue(x, WELT, {
      typ: 'anschlussWaehlen',
      darlehenId: 'L1',
      option: 'FORWARD',
      bindungJahre: 15,
    });
    const w = (y.darlehen.L1 as Darlehen).anschluss;
    expect(w).toMatchObject({ option: 'FORWARD', bindungJahre: 15 });
    expect(
      validieren(y, befehl(y, { typ: 'anschlussWaehlen', darlehenId: 'L1', option: 'FORWARD' }), WELT)?.code,
    ).toBe('ANSCHLUSS_GEWAEHLT');
    expect(
      validieren(x, befehl(x, { typ: 'anschlussWaehlen', darlehenId: 'X', option: 'FORWARD' }), WELT)?.code,
    ).toBe('DARLEHEN_UNBEKANNT');
  });

  it('Ablösung am Bindungsende zahlt aus dem Giro zurück', () => {
    let x = mitEnde(4);
    x = tue(x, WELT, { typ: 'anschlussWaehlen', darlehenId: 'L1', option: 'ABLOESUNG' });
    x = monate(x, WELT, 4);
    const d = x.darlehen.L1 as Darlehen;
    expect(d.status).toBe('ABGELOEST');
    expect(d.restschuldCent).toBe(0);
    // Abgelöst: kein Zins und keine Tilgung mehr im Folgemonat.
    const n = x.journal.length;
    x = monate(x, WELT, 1);
    expect(x.journal.slice(n).some((b) => b.darlehenId === 'L1')).toBe(false);
  });

  it('Befehl nach dem Bindungsende (variable Kondition) wirkt sofort', () => {
    let x = mitEnde(1);
    x = monate(x, WELT, 1);
    expect((x.darlehen.L1 as Darlehen).variabel).toBe(true);
    const vorher = (x.darlehen.L1 as Darlehen).sollzinsBp;
    x = anwenden(
      x,
      befehl(x, { typ: 'anschlussWaehlen', darlehenId: 'L1', option: 'PROLONGATION', bindungJahre: 10 }),
      WELT,
    );
    const d = x.darlehen.L1 as Darlehen;
    expect(d.variabel).toBeUndefined();
    expect(d.bindungEnde).toBe(x.uhr.monat + 120);
    expect(d.sollzinsBp).not.toBe(vorher);
  });
});
