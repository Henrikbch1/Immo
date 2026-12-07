import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cents } from '../kern/geld.ts';
import { monthIndex } from '../kern/kalender.ts';
import { BETRKV_KATALOG, eigentuemerKonto, stichtagMonat } from './katalog.ts';
import { pruefePosition, STANDARD_VEREINBARUNG } from './pruefkette.ts';
import { KOSTENARTEN, type KostenArt, type KostenPosition, type PruefKontext } from './typen.ts';

const BEGINN = monthIndex(2026, 1);
const ENDE = monthIndex(2026, 12);

const kontext = (extra: Partial<PruefKontext> = {}): PruefKontext => ({
  periodeBeginn: BEGINN,
  periodeEnde: ENDE,
  verbrauchErfasst: true,
  fernablesbar: true,
  warmwasserGetrennt: true,
  co2Ausgewiesen: true,
  wegWohnung: true,
  formell: { zeitraumMonate: 12, fristVerpasst: false, mindestangaben: true },
  ...extra,
});

const pos = (art: KostenArt, extra: Partial<KostenPosition> = {}): KostenPosition => ({
  id: `p-${art}`,
  art,
  betragCent: cents(10_000),
  schluessel: BETRKV_KATALOG[art].schluessel,
  ...extra,
});

describe('Prüfkette: je Stufe ein Scheitern', () => {
  it('Stufe 1: nicht in § 2 BetrKV genannt, mit Konto des Eigentümers', () => {
    const nicht: KostenArt[] = [
      'VERWALTUNG',
      'INSTANDHALTUNG',
      'MODERNISIERUNG',
      'ANSCHAFFUNG',
      'RUECKLAGE',
      'SONDERUMLAGE',
      'KONTOFUEHRUNG',
      'VERSAMMLUNG',
      'VERSICHERUNG_NU',
      'CO2_VERMIETER',
      'KABEL_GRUNDGEBUEHR',
      'RAUCHMELDER_MIETE',
      'VERWALTUNGSPAUSCHALE',
      'LEERSTAND',
    ];
    for (const art of nicht) {
      const e = pruefePosition(pos(art), STANDARD_VEREINBARUNG, kontext());
      expect(e, art).toMatchObject({ umlagefaehig: false, stufe: 1, code: 'NICHT_IN_BETRKV' });
      expect(eigentuemerKonto(art)).not.toBe('');
    }
  });

  it('Stufe 1: Kabel-Grundgebühr galt vor dem Stichtag als Nr. 15', () => {
    const vor = pos('KABEL_GRUNDGEBUEHR', { monat: monthIndex(2024, 6) });
    const nach = pos('KABEL_GRUNDGEBUEHR', { monat: stichtagMonat('opex.stichtag.kabelGrundgebuehr') });
    const k = kontext({ periodeBeginn: monthIndex(2024, 1), periodeEnde: monthIndex(2024, 12) });
    expect(pruefePosition(vor, STANDARD_VEREINBARUNG, k).umlagefaehig).toBe(true);
    expect(pruefePosition(nach, STANDARD_VEREINBARUNG, k)).toMatchObject({ umlagefaehig: false, stufe: 1 });
  });

  it('Stufe 2: im Vertrag nicht vereinbart', () => {
    const vertrag = { vereinbart: [1, 2] as const, sonstigeBenannt: [] };
    expect(pruefePosition(pos('GRUNDSTEUER'), vertrag, kontext()).umlagefaehig).toBe(true);
    expect(pruefePosition(pos('MUELL'), vertrag, kontext())).toMatchObject({
      umlagefaehig: false,
      stufe: 2,
      code: 'NICHT_VEREINBART',
    });
  });

  it('Stufe 2: Nr. 17 nur bei Einzelnennung im Vertrag', () => {
    const p = pos('SONSTIGE', { nr17Name: 'Rauchmelder-Wartung' });
    expect(pruefePosition(p, STANDARD_VEREINBARUNG, kontext())).toMatchObject({
      stufe: 2,
      code: 'NICHT_VEREINBART',
    });
    const benannt = { vereinbart: 'ALLE' as const, sonstigeBenannt: ['Rauchmelder-Wartung'] };
    expect(pruefePosition(p, benannt, kontext()).umlagefaehig).toBe(true);
    // pauschaler Verweis ohne Namen
    expect(pruefePosition(pos('SONSTIGE'), benannt, kontext())).toMatchObject({ stufe: 2 });
  });

  it('Stufe 3: Verbrauch erfasst, dann ist Fläche als Schlüssel unzulässig', () => {
    const e = pruefePosition(pos('WASSER', { schluessel: 'FLAECHE' }), STANDARD_VEREINBARUNG, kontext());
    expect(e).toMatchObject({ umlagefaehig: false, stufe: 3, code: 'SCHLUESSEL_UNZULAESSIG' });
    // ohne Zähler ist Fläche in Ordnung
    const ohne = pruefePosition(
      pos('WASSER', { schluessel: 'FLAECHE' }),
      STANDARD_VEREINBARUNG,
      kontext({ verbrauchErfasst: false }),
    );
    expect(ohne.umlagefaehig).toBe(true);
  });

  it('Stufe 3: vereinbarter Schlüssel geht vor, ohne Vereinbarung Fläche oder bei einer ETW der WEG-Schlüssel', () => {
    const ohneZaehler = { verbrauchErfasst: false, wegWohnung: false };
    const flaecheVereinbart = { ...STANDARD_VEREINBARUNG, schluessel: 'FLAECHE' as const };
    // § 556a Abs. 1 S. 1 BGB: die Vereinbarung geht vor, auch gegen MEA und Einheit
    expect(
      pruefePosition(
        pos('MUELL', { schluessel: 'MEA' }),
        flaecheVereinbart,
        kontext({ ...ohneZaehler, wegWohnung: true }),
      ),
    ).toMatchObject({ stufe: 3, code: 'SCHLUESSEL_UNZULAESSIG' });
    expect(pruefePosition(pos('SCHORNSTEIN'), flaecheVereinbart, kontext(ohneZaehler))).toMatchObject({
      stufe: 3,
    });
    expect(pruefePosition(pos('MUELL'), flaecheVereinbart, kontext(ohneZaehler)).umlagefaehig).toBe(true);
    // ohne Vereinbarung: Fläche immer, MEA und Einheit nur bei einer vermieteten ETW (§ 556a Abs. 3 BGB)
    expect(
      pruefePosition(pos('MUELL', { schluessel: 'MEA' }), STANDARD_VEREINBARUNG, kontext(ohneZaehler)),
    ).toMatchObject({
      stufe: 3,
    });
    expect(pruefePosition(pos('SCHORNSTEIN'), STANDARD_VEREINBARUNG, kontext(ohneZaehler))).toMatchObject({
      stufe: 3,
    });
    const etw = kontext({ ...ohneZaehler, wegWohnung: true });
    expect(pruefePosition(pos('MUELL', { schluessel: 'MEA' }), STANDARD_VEREINBARUNG, etw).umlagefaehig).toBe(
      true,
    );
    expect(pruefePosition(pos('SCHORNSTEIN'), STANDARD_VEREINBARUNG, etw).umlagefaehig).toBe(true);
    expect(
      pruefePosition(pos('MUELL', { schluessel: 'PERSONEN' }), STANDARD_VEREINBARUNG, etw),
    ).toMatchObject({ stufe: 3 });
  });

  it('Stufe 3: Schlüsselwechsel nur zum Verbrauch und vor Periodenbeginn', () => {
    const wechsel = (nach: 'VERBRAUCH' | 'PERSONEN', ab: ReturnType<typeof monthIndex>) =>
      kontext({ verbrauchErfasst: false, schluesselWechsel: { nach, ab } });
    const p = pos('MUELL', { schluessel: 'FLAECHE' });
    expect(
      pruefePosition(p, STANDARD_VEREINBARUNG, wechsel('VERBRAUCH', monthIndex(2025, 12))).umlagefaehig,
    ).toBe(true);
    expect(pruefePosition(p, STANDARD_VEREINBARUNG, wechsel('VERBRAUCH', monthIndex(2026, 6)))).toMatchObject(
      {
        stufe: 3,
      },
    );
    expect(pruefePosition(p, STANDARD_VEREINBARUNG, wechsel('PERSONEN', monthIndex(2025, 12)))).toMatchObject(
      {
        stufe: 3,
      },
    );
  });

  it('Stufe 4: Heizkosten werden gekürzt, die Position bleibt umlagefähig', () => {
    const heiz = pos('HEIZUNG');
    const ok = pruefePosition(heiz, STANDARD_VEREINBARUNG, kontext());
    expect(ok).toMatchObject({ umlagefaehig: true, code: 'OK' });
    const ohneVerbrauch = pruefePosition(
      pos('HEIZUNG', { schluessel: 'FLAECHE' }),
      STANDARD_VEREINBARUNG,
      kontext({ verbrauchErfasst: false }),
    );
    expect(ohneVerbrauch).toMatchObject({
      umlagefaehig: true,
      stufe: 4,
      code: 'HEIZKOSTEN_REGEL',
      kuerzungBp: 1_500,
      kuerzungGruende: ['VERBRAUCH'],
    });
    // mehrere Verstöße summieren sich: kein CO₂-Ausweis plus fehlende Fernablesung (Periode nach dem Stichtag)
    const mehr = pruefePosition(
      heiz,
      STANDARD_VEREINBARUNG,
      kontext({
        co2Ausgewiesen: false,
        fernablesbar: false,
        periodeBeginn: monthIndex(2027, 1),
        periodeEnde: monthIndex(2027, 12),
      }),
    );
    expect(mehr.kuerzungBp).toBe(600);
    expect(mehr.kuerzungGruende).toEqual(['FERNABLESUNG', 'CO2']);
    expect(mehr.regelRef).toBe('opex.kuerzung.fernablesung');
    // Warmwasser ohne Trennung: 15 %
    expect(
      pruefePosition(pos('WARMWASSER'), STANDARD_VEREINBARUNG, kontext({ warmwasserGetrennt: false }))
        .kuerzungBp,
    ).toBe(1_500);
  });

  it('Stufe 4: fehlende Fernablesung wirkt erst ab dem Stichtag', () => {
    const vor = pruefePosition(pos('HEIZUNG'), STANDARD_VEREINBARUNG, kontext({ fernablesbar: false }));
    expect(vor.code).toBe('OK');
    const nach = pruefePosition(
      pos('HEIZUNG'),
      STANDARD_VEREINBARUNG,
      kontext({ fernablesbar: false, periodeEnde: stichtagMonat('opex.stichtag.fernablesung') }),
    );
    expect(nach).toMatchObject({
      code: 'HEIZKOSTEN_REGEL',
      kuerzungBp: 300,
      kuerzungGruende: ['FERNABLESUNG'],
    });
  });

  it('Stufe 5: formell (Frist, Zeitraum über 12 Monate, fehlende Mindestangabe)', () => {
    const f = (formell: PruefKontext['formell']) =>
      pruefePosition(pos('GRUNDSTEUER'), STANDARD_VEREINBARUNG, kontext({ formell }));
    expect(f({ zeitraumMonate: 12, fristVerpasst: true, mindestangaben: true })).toMatchObject({
      umlagefaehig: false,
      stufe: 5,
      code: 'FORMELL',
      regelRef: 'opex.fristen.abrechnung',
    });
    expect(f({ zeitraumMonate: 13, fristVerpasst: false, mindestangaben: true })).toMatchObject({
      code: 'FORMELL',
      regelRef: 'opex.fristen.zeitraumMax',
    });
    expect(f({ zeitraumMonate: 12, fristVerpasst: false, mindestangaben: false }).code).toBe('FORMELL');
  });

  it('jede Position hat genau ein Ergebnis mit Regelverweis', () => {
    for (const art of KOSTENARTEN) {
      const e = pruefePosition(pos(art, { nr17Name: 'x' }), STANDARD_VEREINBARUNG, kontext());
      expect(e.regelRef).toMatch(/^opex\./);
      expect([1, 2, 3, 4, 5]).toContain(e.stufe);
    }
  });
});

describe('Prüfkette: Eigenschaften', () => {
  const arbArt = fc.constantFrom(...KOSTENARTEN);
  const arbSchluessel = fc.constantFrom('FLAECHE', 'VERBRAUCH', 'PERSONEN', 'EINHEIT', 'MEA' as const);
  it('Scheitern ergibt immer ein Eigentümerkonto, Erfolg nie einen Code ungleich OK oder HEIZKOSTEN_REGEL', () => {
    fc.assert(
      fc.property(
        arbArt,
        arbSchluessel,
        fc.boolean(),
        fc.boolean(),
        fc.boolean(),
        fc.integer({ min: 1, max: 14 }),
        (art, schluessel, verbrauch, frist, mindest, monate) => {
          const e = pruefePosition(
            { id: 'p', art, betragCent: cents(500), schluessel, nr17Name: 'x' },
            STANDARD_VEREINBARUNG,
            kontext({
              verbrauchErfasst: verbrauch,
              formell: { zeitraumMonate: monate, fristVerpasst: frist, mindestangaben: mindest },
            }),
          );
          if (!e.umlagefaehig) {
            expect(e.code).not.toBe('OK');
            expect(eigentuemerKonto(art).length).toBeGreaterThan(0);
          } else {
            expect(['OK', 'HEIZKOSTEN_REGEL']).toContain(e.code);
          }
          expect(e.kuerzungBp === undefined || (e.kuerzungBp > 0 && e.kuerzungBp <= 10_000)).toBe(true);
        },
      ),
    );
  });
});
