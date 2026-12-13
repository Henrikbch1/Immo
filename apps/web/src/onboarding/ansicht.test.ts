import { aktiveAngebotIds, kalkuliere, spielerSicht, weiter } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { kalkulationsEingabeAus } from '../seiten/kalkulator/ansicht.ts';
import { vorbelegungAusSicht } from '../seiten/kalkulator/vorbelegung.ts';
import { weltDerApp } from '../spiel/welt.ts';
import { musterSchritte, PRUEFLISTE, pruefeAntwort, SELBST_SCHRITTE } from './ansicht.ts';
import { k2Start } from './k2Start.ts';
import { aktuellerSchritt, SKRIPT } from './skript.ts';

const WELT = weltDerApp();

function k2Stand(monate: number) {
  let s = k2Start(WELT);
  for (let i = 0; i < monate; i++) s = weiter(s, { typ: 'MONAT' }, WELT).stand;
  return s;
}

describe('Szenario K2 in der echten Welt', () => {
  it('liefert nach wenigen Monaten mindestens drei Angebote in der Startregion, reproduzierbar', () => {
    const lauf = () => {
      const s = k2Stand(3);
      const region = Object.keys(s.regionen)[0] as string;
      return aktiveAngebotIds(s, region).slice(0, 3);
    };
    const a = lauf();
    expect(a).toHaveLength(3);
    expect(lauf()).toEqual(a);
  });
});

describe('Skript (03 §3.8.1)', () => {
  it('hat die Schritte 0 bis 12 lückenlos, je Bildschirm höchstens einen Hinweis je Schritt', () => {
    expect(SKRIPT.map((s) => s.nr)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
    expect(SKRIPT.filter((s) => s.coachmark).every((s) => (s.coachmark?.text.length ?? 0) > 20)).toBe(true);
  });
  it('Hinweistexte ohne Gedankenstrich und Mittelpunkt', () => {
    for (const s of SKRIPT)
      for (const t of [s.titel, s.coachmark?.text ?? '']) expect(t).not.toMatch(/[–—]| · /);
  });
  it('Der aktuelle Schritt folgt dem Spielstand', () => {
    const s0 = k2Stand(0);
    expect(aktuellerSchritt(s0)?.nr).toBe(2);
    const alt = k2Stand(3);
    const s1 = {
      ...alt,
      posteingang: Object.fromEntries(
        Object.entries(alt.posteingang).map(([k, n]) => [k, { ...n, gelesen: true }]),
      ),
    };
    // Nach drei Monaten sind Angebote da; als Nächstes steht die Musterprüfung an.
    expect(aktuellerSchritt(s1)?.nr).toBe(5);
    expect(aktuellerSchritt(s1, { muster: [1] })?.nr).toBe(6);
    expect(aktuellerSchritt(s1, { muster: [1, 2, 3] })?.nr).toBe(8);
  });
});

describe('Musterprüfung (AK-K2-2)', () => {
  const s = k2Stand(3);
  const region = Object.keys(s.regionen)[0] as string;
  const id = aktiveAngebotIds(s, region)[0] as string;
  const sicht = spielerSicht(s, id);
  const v = vorbelegungAusSicht(
    sicht,
    WELT.regionen.find((r) => r.id === sicht.regionId),
  );
  const eingabe = kalkulationsEingabeAus(v.eingabe);
  if (!eingabe) throw new Error('keine Eingabe');
  const r = kalkuliere(eingabe);
  const schritte = musterSchritte(r);

  it('fünf Schritte mit den Kennzahl-Schlüsseln des Kalkulators', () => {
    expect(schritte.map((x) => x.nr)).toEqual([1, 2, 3, 4, 5]);
    for (const x of schritte) {
      expect(r.kennzahlen[x.schluessel], x.schluessel).toBeDefined();
      expect(x.loesung).not.toMatch(/[–—]| · /);
    }
  });

  it('die Lösungswerte stammen aus der Kalkulation', () => {
    expect(schritte[1]?.loesungCent).toBe(r.gesamtkosten.wert);
    expect(schritte[4]?.loesungCent).toBe(Math.round(r.kaskade.nachFinanzierung.wert / 12));
  });

  it('Fading: richtige, knapp danebenliegende und falsche Antworten bekommen eine konkrete Rückmeldung', () => {
    expect(SELBST_SCHRITTE).toEqual([3, 5]);
    const schritt = schritte[2];
    if (!schritt?.loesungCent) throw new Error('keine Lösung');
    expect(pruefeAntwort(schritt, schritt.loesungCent).art).toBe('richtig');
    const fast = pruefeAntwort(schritt, schritt.loesungCent + 2_800);
    expect(fast.art).toBe('fast');
    expect(fast.text).toContain('zu hoch');
    expect(pruefeAntwort(schritt, schritt.loesungCent * 5 + 100_000).art).toBe('falsch');
  });

  it('Prüfliste für Angebot 3 hat fünf Punkte', () => {
    expect(PRUEFLISTE).toHaveLength(5);
  });
});
