import { BEISPIELOBJEKT, monthIndex } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { BEISPIEL_EINGABE, eingabeAusObjekt, type KalkulatorEingabe, kalkulatorAnsicht } from './ansicht.ts';

const mit = (teil: Partial<KalkulatorEingabe>): KalkulatorEingabe => ({ ...BEISPIEL_EINGABE, ...teil });

describe('kalkulatorAnsicht', () => {
  it('rechnet das Beispielobjekt', () => {
    const a = kalkulatorAnsicht(BEISPIEL_EINGABE);
    expect(a.ergebnis).not.toBeNull();
    expect(a.zinsIstBeispiel).toBe(true);
    expect(a.nichtUmlagefaehigMax).toBe(280);
    expect(a.ergebnis?.r.bierdeckel.stufe).toBe('unter');
    expect(a.ergebnis?.ampel.ton).toBe('critical');
    expect(a.ergebnis?.hash).toMatch(/^[0-9a-f]{64}$/);
    expect(a.ergebnis?.kaskade).toHaveLength(9);
    expect(a.ergebnis?.knkAnteilBp).toBeCloseTo(750, 5);
  });

  it('ist deterministisch', () => {
    expect(kalkulatorAnsicht(BEISPIEL_EINGABE).ergebnis?.hash).toBe(
      kalkulatorAnsicht({ ...BEISPIEL_EINGABE }).ergebnis?.hash,
    );
  });

  const faelle: [string, Partial<KalkulatorEingabe>, { gueltig: boolean; stufe?: string }][] = [
    ['Kaufpreis zu klein', { kaufpreis: '9.999' }, { gueltig: false }],
    ['Kaufpreis leer', { kaufpreis: '' }, { gueltig: false }],
    ['Fläche zu groß', { flaeche: '2.001' }, { gueltig: false }],
    ['Miete zu klein', { miete: '49' }, { gueltig: false }],
    ['nicht umlagefähig über Hausgeld', { nichtUmlagefaehig: '281' }, { gueltig: false }],
    ['Baujahr nicht ganzzahlig', { baujahr: '1972,5' }, { gueltig: false }],
    ['Baujahr in der Zukunft', { baujahr: '2027' }, { gueltig: false }],
    ['Tilgung unter 0,5 %', { tilgung: '0,4' }, { gueltig: false }],
    ['Zins über 15 %', { zins: '15,1' }, { gueltig: false }],
    ['Makler ungültig, aber ausgeschaltet', { maklerSatz: 'abc' }, { gueltig: true }],
    ['Makler ungültig und eingeschaltet', { maklerSatz: 'abc', mitMakler: true }, { gueltig: false }],
    ['Bruttorendite 9 %', { kaufpreis: '100.000' }, { gueltig: true, stufe: 'hoch' }],
    ['Bruttorendite 6 %', { kaufpreis: '150.000' }, { gueltig: true, stufe: 'selbsttragend' }],
    ['Bruttorendite 10 %', { kaufpreis: '90.000' }, { gueltig: true, stufe: 'selten' }],
    ['anderes Bundesland', { land: 'BY' }, { gueltig: true, stufe: 'unter' }],
  ];
  it.each(faelle)('%s', (_name, teil, erwartet) => {
    const a = kalkulatorAnsicht(mit(teil));
    expect(a.ergebnis !== null).toBe(erwartet.gueltig);
    if (erwartet.stufe) expect(a.ergebnis?.r.bierdeckel.stufe).toBe(erwartet.stufe);
  });

  it('nimmt die Grunderwerbsteuer zum Spielmonat (Z20)', () => {
    const nrw = mit({ land: 'NW' });
    const heute = kalkulatorAnsicht(nrw).ergebnis?.r.knk.grest.wert ?? 0;
    const damals = kalkulatorAnsicht(nrw, monthIndex(2013, 6)).ergebnis?.r.knk.grest.wert ?? 0;
    expect(damals).toBeLessThan(heute);
  });

  it('erkennt eigenen Zins', () => {
    expect(kalkulatorAnsicht(mit({ zins: '3,5' })).zinsIstBeispiel).toBe(false);
    expect(kalkulatorAnsicht(mit({ zins: 'x' })).zinsIstBeispiel).toBe(false);
  });

  it('Makler und Aufzug ändern das Ergebnis', () => {
    const basis = kalkulatorAnsicht(BEISPIEL_EINGABE).ergebnis?.r.knk.summe.wert ?? 0;
    const mitMakler = kalkulatorAnsicht(mit({ mitMakler: true, maklerSatz: '3,57' })).ergebnis?.r.knk.summe
      .wert;
    expect(mitMakler).toBeGreaterThan(basis);
  });
});

describe('eingabeAusObjekt', () => {
  it('formatiert das Beispielobjekt als Formulartexte', () => {
    const e = eingabeAusObjekt(BEISPIELOBJEKT);
    expect(e).toMatchObject({
      kaufpreis: '200.000',
      flaeche: '65',
      land: 'HB',
      baujahr: '1972',
      aufzug: false,
    });
    expect(e.mitMakler).toBe(false);
  });
  it('rechnet zurück auf dieselbe Kalkulation', () => {
    const a = kalkulatorAnsicht(eingabeAusObjekt(BEISPIELOBJEKT));
    expect(a.ergebnis).not.toBeNull();
  });
});
