import { cents, eur } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { MPB_GILT, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import {
  bindungSatz,
  kreditUebersicht,
  restschuldKurve,
  sondertilgungAnsicht,
  tilgungsplan,
} from './ansicht.ts';

const WELT = weltMit(MPB_GILT);
const s = standMitDarlehen(WELT, 24);
const d = s.darlehen.L1 as NonNullable<(typeof s.darlehen)['L1']>;

describe('kreditUebersicht', () => {
  it('Zeile trägt Jahresrecht, genutzt, frei und Monate bis Bindungsende', () => {
    const z = kreditUebersicht(s).zeilen[0];
    expect(z?.stRechtCent).toBe(eur(7_500));
    expect(z?.stFreiCent).toBe(eur(7_500));
    expect(z?.monateBisEnde).toBe(d.bindungEnde - s.uhr.monat);
  });

  it('Klumpen: zwei Darlehen im selben Jahr ergeben den Satz „2 Darlehen enden …“', () => {
    const zwei = {
      ...s,
      darlehen: { ...s.darlehen, L2: { ...d, id: 'L2', dealId: 'D2', objektId: 'O2' } },
    };
    const k = kreditUebersicht(zwei);
    expect(k.bindungen).toHaveLength(1);
    expect(k.bindungen[0]?.klumpen).toBe(true);
    expect(k.bindungen[0]?.satz).toMatch(/^2 Darlehen enden \d{4}$/);
    expect(bindungSatz(2031, 1)).toBe('1 Darlehen endet 2031');
  });
});

describe('tilgungsplan (AK-S28-2)', () => {
  const plan = tilgungsplan(d, s.uhr.monat);
  const monate = plan.flatMap((j) => j.monate);

  it('Zins plus Tilgung ergibt die Rate, solange Restschuld bleibt', () => {
    for (const m of monate.slice(0, -1)) expect(m.zinsCent + m.tilgungCent).toBe(d.rateCent);
  });

  it('Restschuld fällt monoton und endet auf der Restschuld am Bindungsende', () => {
    for (let i = 1; i < monate.length; i++)
      expect(monate[i]?.restschuldCent ?? 0).toBeLessThan(monate[i - 1]?.restschuldCent ?? 0);
    expect(monate.length).toBe(d.bindungEnde - s.uhr.monat);
  });

  it('Jahressummen stimmen mit den Monaten überein', () => {
    for (const j of plan) {
      expect(j.zinsCent).toBe(j.monate.reduce((a, m) => a + m.zinsCent, 0));
      expect(j.restschuldCent).toBe(j.monate.at(-1)?.restschuldCent);
    }
  });

  it('Kurve beginnt bei der Restschuld und endet bei der Restschuld am Bindungsende', () => {
    const k = restschuldKurve(d, s.uhr.monat);
    expect(k[0]).toBe(d.restschuldCent);
    expect(k.at(-1)).toBe(monate.at(-1)?.restschuldCent);
  });
});

describe('sondertilgungAnsicht', () => {
  it('im Jahresrecht: keine Entschädigung, weniger Zinsen, kein Prüfschritt bei viel Geld', () => {
    const reich = { ...s, konten: { ...s.konten, giroCent: cents(eur(500_000)) } };
    const v = sondertilgungAnsicht(reich, 'L1', eur(5_000), WELT);
    expect(v?.ok).toBe(true);
    expect(v?.vfeCent).toBe(0);
    expect(v?.zinsersparnisCent).toBeGreaterThan(0);
    expect(v?.restschuldNeuCent).toBe(d.restschuldCent - eur(5_000));
    expect(v?.pruefschrittNoetig).toBe(false);
  });

  it('unter der Reserve-Schwelle: Prüfschritt nötig (AK-S28-4)', () => {
    const knapp = {
      ...s,
      konten: { ...s.konten, giroCent: cents(eur(6_000)) },
      einstellungen: { ...s.einstellungen, reserveSchwelleCent: cents(eur(5_000)) },
    };
    const v = sondertilgungAnsicht(knapp, 'L1', eur(5_000), WELT);
    expect(v?.unterReserve).toBe(true);
    expect(v?.pruefschrittNoetig).toBe(true);
  });

  it('über dem Recht in der Bindung: Entschädigung in der Vorschau, sonst Fehler', () => {
    const reich = { ...s, konten: { ...s.konten, giroCent: cents(eur(500_000)) } };
    const v = sondertilgungAnsicht(reich, 'L1', eur(30_000), WELT);
    if (v?.ok) {
      expect(v.vfeCent).toBeGreaterThan(0);
      expect(v.ueberRechtCent).toBe(eur(30_000) - eur(7_500));
      expect(v.pruefschrittNoetig).toBe(true);
    } else {
      expect(v?.fehler).toBe('UEBER_RECHT');
    }
  });

  it('ungültiger Betrag und unbekanntes Darlehen', () => {
    expect(sondertilgungAnsicht(s, 'L1', 0, WELT)?.fehler).toBe('BETRAG');
    expect(sondertilgungAnsicht(s, 'L9', 100, WELT)).toBeNull();
  });

  it('Geld fehlt: nicht ausführbar', () => {
    const arm = { ...s, konten: { ...s.konten, giroCent: cents(eur(100)) } };
    const v = sondertilgungAnsicht(arm, 'L1', eur(5_000), WELT);
    expect(v?.ok).toBe(false);
    expect(v?.fehler).toBe('GELD_FEHLT');
  });
});
