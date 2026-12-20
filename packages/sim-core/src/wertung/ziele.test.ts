import { describe, expect, it } from 'vitest';
import { befehl, validieren } from '../befehle/befehle.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, reichesSpiel, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { aktiveZiele, vollstaendigePruefungen, zielFortschritt, zielPrognose } from './ziele.ts';

const WELT = weltMit(MPB_GILT);

describe('Ziele mit Vorlagen (01 §9, 03 S-37)', () => {
  it('Ziel setzen, ändern und aufgeben; der Verlauf bleibt sichtbar', () => {
    const s = reichesSpiel(WELT);
    const bis = (s.uhr.monat + 48) as MonthIndex;
    let x = tue(s, WELT, { typ: 'zielSetzen', art: 'NETTOVERMOEGEN', wert: 30_000_000, bis });
    expect(aktiveZiele(x).map((z) => z.id)).toEqual(['Z1']);
    x = tue(x, WELT, { typ: 'zielAendern', zielId: 'Z1', wert: 40_000_000 });
    expect(aktiveZiele(x)[0]?.wert).toBe(40_000_000);
    x = tue(x, WELT, { typ: 'zielAendern', zielId: 'Z1', aufgeben: true });
    expect(aktiveZiele(x)).toEqual([]);
    expect(x.wertung?.zielVerlauf?.map((v) => v.art)).toEqual(['GESETZT', 'GEAENDERT', 'AUFGEGEBEN']);
    expect(x.wertung?.zielVerlauf?.[1]?.alt).toEqual({ wert: 30_000_000, bis });
  });

  it('hält den Ausgang am Monatsende fest; erst eine Änderung öffnet das Ziel wieder', () => {
    const s = reichesSpiel(WELT);
    const bis = (s.uhr.monat + 1) as MonthIndex;
    let x = tue(s, WELT, { typ: 'zielSetzen', art: 'NETTOVERMOEGEN', wert: 1, bis });
    x = tue(x, WELT, { typ: 'zielSetzen', art: 'NETTOVERMOEGEN', wert: 10_000_000_000, bis });
    x = monate(x, WELT, 1);
    const [leicht, schwer] = aktiveZiele(x);
    expect(leicht?.ausgang).toEqual({ status: 'ERREICHT', monat: s.uhr.monat });
    expect(schwer?.ausgang).toBeUndefined();
    // Später gesunkene Messgröße ändert den festgehaltenen Ausgang nicht.
    const arm = { ...x, konten: { ...x.konten, giroCent: cents(-1_000_000_000) } };
    expect(leicht && zielFortschritt(arm, WELT, leicht).erreicht).toBe(true);
    x = monate(x, WELT, 1);
    const verfehlt = aktiveZiele(x)[1];
    expect(verfehlt?.ausgang).toEqual({ status: 'VERFEHLT', monat: bis });
    expect(verfehlt && zielFortschritt(x, WELT, verfehlt).verfehlt).toBe(true);
    expect(x.wertung?.zielVerlauf?.map((v) => v.art)).toEqual(['GESETZT', 'GESETZT', 'ERREICHT', 'VERFEHLT']);
    x = tue(x, WELT, { typ: 'zielAendern', zielId: 'Z2', bis: (x.uhr.monat + 12) as MonthIndex });
    const offen = aktiveZiele(x)[1];
    expect(offen?.ausgang).toBeUndefined();
    expect(offen && zielFortschritt(x, WELT, offen).verfehlt).toBe(false);
  });

  it('prüft Wert, Datum, Doppelung und Höchstzahl', () => {
    const s = reichesSpiel(WELT);
    const pruefe = (d: Parameters<typeof befehl>[1]) => validieren(s, befehl(s, d), WELT)?.code ?? null;
    expect(pruefe({ typ: 'zielSetzen', art: 'NETTOVERMOEGEN', wert: 1, bis: s.uhr.monat })).toBe(
      'ZIEL_UNGUELTIG',
    );
    expect(
      pruefe({ typ: 'zielSetzen', art: 'CASHFLOW_MONAT', wert: -5, bis: (s.uhr.monat + 2) as MonthIndex }),
    ).toBe('ZIEL_UNGUELTIG');
    expect(
      pruefe({ typ: 'zielSetzen', art: 'PRUEFUNGEN', wert: 3, bis: (s.uhr.monat + 2) as MonthIndex }),
    ).toBe('ZIEL_UNGUELTIG');
    expect(pruefe({ typ: 'zielAendern', zielId: 'Z9', wert: 3 })).toBe('ZIEL_UNBEKANNT');
    let x = tue(s, WELT, { typ: 'zielSetzen', art: 'STRESSTEST', wert: 0 });
    expect(validieren(x, befehl(x, { typ: 'zielSetzen', art: 'STRESSTEST', wert: 0 }), WELT)?.code).toBe(
      'ZIEL_DOPPELT',
    );
    for (let i = 1; i < pw('ziele.max'); i++)
      x = tue(x, WELT, {
        typ: 'zielSetzen',
        art: 'CASHFLOW_MONAT',
        wert: 10_000 * i,
        bis: (x.uhr.monat + 12 * i) as MonthIndex,
      });
    expect(
      validieren(
        x,
        befehl(x, {
          typ: 'zielSetzen',
          art: 'NETTOVERMOEGEN',
          wert: 5,
          bis: (x.uhr.monat + 3) as MonthIndex,
        }),
        WELT,
      )?.code,
    ).toBe('ZIELE_VOLL');
  });

  it('Lernziel „3 vollständige Prüfungen“ zählt Besichtigung und Unterlagen je Angebot', () => {
    let s = reichesSpiel(WELT);
    s = tue(s, WELT, { typ: 'zielSetzen', art: 'PRUEFUNGEN', wert: 3 });
    const ids = Object.keys(s.angebote).sort().slice(0, 3);
    for (const id of ids) {
      s = tue(s, WELT, { typ: 'besichtigungBuchen', angebotId: id });
      s = tue(s, WELT, { typ: 'unterlagenAnfordern', angebotId: id });
    }
    const z = aktiveZiele(s)[0];
    if (!z) throw new Error('kein Ziel');
    expect(vollstaendigePruefungen(s)).toBe(3);
    const f = zielFortschritt(s, WELT, z);
    expect(f.erreicht).toBe(true);
    expect(f.explain.wert).toBe(3);
  });

  it('Prognose ist hash-neutral, reproduzierbar und liefert ein geordnetes Band', () => {
    const s0 = standMitDarlehen(WELT, 6);
    const s = tue(s0, WELT, {
      typ: 'zielSetzen',
      art: 'NETTOVERMOEGEN',
      wert: 1,
      bis: (s0.uhr.monat + 6) as MonthIndex,
    });
    const z = aktiveZiele(s)[0];
    if (!z) throw new Error('kein Ziel');
    const h = spielstandHash(s);
    const a = zielPrognose(s, WELT, z, 3);
    const b = zielPrognose(s, WELT, z, 3);
    expect(spielstandHash(s)).toBe(h);
    expect(a).toEqual(b);
    if (!a) throw new Error('keine Prognose');
    expect(a.band.p10).toBeLessThanOrEqual(a.band.p50);
    expect(a.band.p50).toBeLessThanOrEqual(a.band.p90);
    expect(a.monate).toBe(6);
    expect(a.erreichtAb).toBe(s.uhr.monat + 1);
    expect(a.explain.wert).toBe(a.band.p50);
  });

  it('Lernziele haben keine Prognose', () => {
    const s = tue(reichesSpiel(WELT), WELT, { typ: 'zielSetzen', art: 'STRESSTEST', wert: 0 });
    const z = aktiveZiele(s)[0];
    if (!z) throw new Error('kein Ziel');
    expect(zielPrognose(s, WELT, z)).toBeNull();
    expect(zielFortschritt(s, WELT, z).erreicht).toBe(false);
    expect(zielFortschritt(s, WELT, z, true).erreicht).toBe(true);
  });
});
