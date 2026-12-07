import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { cents } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monatVon, monthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, SEED, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { type AbrechnungsEingabe, berechneAbrechnung, fehlerRateBp } from './abrechnung.ts';
import { abrechnungsFehler } from './befehle.ts';
import { erstattbarCent } from './engine.ts';
import { BETRKV_KATALOG } from './katalog.ts';
import { STANDARD_VEREINBARUNG } from './pruefkette.ts';
import { abrechnungsFrist, abrechnungVorschau, jahresKosten, mietZeitraum } from './select.ts';
import { KOSTENARTEN, type KostenArt } from './typen.ts';

const WELT = weltMit(MPB_GILT);
const JAN = monthIndex(2027, 1);
const DEZ = monthIndex(2027, 12);

const eingabe = (extra: Partial<AbrechnungsEingabe> = {}): AbrechnungsEingabe => ({
  id: 'NKA-T-2027',
  jahr: 2027,
  von: JAN,
  bis: DEZ,
  frist: abrechnungsFrist(2027),
  fruehesterZugang: monthIndex(2028, 2),
  kosten: [
    { art: 'GRUNDSTEUER', kostenCent: cents(30_000) },
    { art: 'HEIZUNG', kostenCent: cents(90_000) },
    { art: 'WASSER', kostenCent: cents(20_000) },
    { art: 'HAUSWART', kostenCent: cents(10_000) },
    { art: 'VERWALTUNG', kostenCent: cents(50_000) },
    { art: 'RUECKLAGE', kostenCent: cents(40_000) },
  ],
  vorauszahlungCent: cents(150_000),
  leerstandCent: cents(0),
  vertrag: STANDARD_VEREINBARUNG,
  einheit: { flaecheM2x100: 6_000, baujahr: 1985 },
  modus: 'PRUEFEN',
  erfahrung: 0,
  zufall: null,
  ...extra,
});

describe('Abrechnung (pure Berechnung)', () => {
  it('nicht umlagefähige Positionen bleiben beim Eigentümer, der CO₂-Vermieteranteil mindert die Heizkosten', () => {
    const r = berechneAbrechnung(eingabe());
    const p = (art: KostenArt) => r.positionen.find((x) => x.art === art);
    expect(p('VERWALTUNG')).toMatchObject({ umlageCent: 0, gefordertCent: 0 });
    expect(p('VERWALTUNG')?.ergebnis).toMatchObject({ umlagefaehig: false, code: 'NICHT_IN_BETRKV' });
    expect(p('RUECKLAGE')?.umlageCent).toBe(0);
    expect(r.co2?.stufe).toBe(6);
    expect(r.co2?.vermieterCent).toBeGreaterThan(0);
    expect(p('HEIZUNG')?.umlageCent).toBe(90_000 - (r.co2?.vermieterCent ?? 0));
    // Hauswart mit Abzug
    expect(p('HAUSWART')?.umlageCent).toBe(6_500);
  });

  it('Property: Σ Umlage + Eigentümeranteil = Σ Kosten (+ Leerstand)', () => {
    const arbArt = fc.constantFrom(...KOSTENARTEN.filter((a) => a !== 'CO2_VERMIETER'));
    fc.assert(
      fc.property(
        fc.uniqueArray(fc.tuple(arbArt, fc.integer({ min: 0, max: 300_000 })), {
          selector: (x) => x[0],
          maxLength: 12,
        }),
        fc.integer({ min: 0, max: 400_000 }),
        fc.integer({ min: 0, max: 200_000 }),
        fc.constantFrom<'PRUEFEN' | 'EINSZUEINS'>('PRUEFEN', 'EINSZUEINS'),
        fc.integer({ min: 1, max: 12 }),
        (zeilen, voraus, leer, modus, mon) => {
          const r = berechneAbrechnung(
            eingabe({
              kosten: zeilen.map(([art, c]) => ({ art, kostenCent: cents(c) })),
              vorauszahlungCent: cents(voraus),
              leerstandCent: cents(leer),
              modus,
              bis: (JAN + mon - 1) as MonthIndex,
              zufall: (...k) => strom(SEED, 'OPEX', ...k),
            }),
          );
          const echte = r.positionen.filter((p) => p.art !== 'CO2_VERMIETER');
          const kosten = echte.reduce((a, p) => a + p.kostenCent, 0);
          const umlage = echte.reduce((a, p) => a + p.umlageCent, 0);
          expect(r.kostenCent).toBe(kosten);
          expect(r.umlageCent).toBe(umlage);
          expect(r.umlageCent + r.eigentuemerCent).toBe(r.kostenCent + r.leerstandCent);
          expect(r.umlageCent).toBeLessThanOrEqual(r.kostenCent);
          // Scheitern führt aufs Eigentümerkonto: umlagefähig false ⇒ Umlage 0
          for (const p of echte) {
            if (!p.ergebnis.umlagefaehig && p.ergebnis.stufe < 5) expect(p.umlageCent).toBe(0);
          }
          // Saldo und Aufteilung
          expect(r.nachforderungCent === 0 || r.guthabenCent === 0).toBe(true);
        },
      ),
    );
  });

  it('INV-26: Frist verpasst ⇒ Nachforderung 0, ein Guthaben bleibt', () => {
    const spaet = { fruehesterZugang: monthIndex(2029, 1) };
    const nachzahlung = berechneAbrechnung(eingabe({ ...spaet, vorauszahlungCent: cents(10_000) }));
    expect(nachzahlung.nachforderungCent).toBe(0);
    expect(nachzahlung.saldoCent).toBeLessThanOrEqual(0);
    const guthaben = berechneAbrechnung(eingabe({ ...spaet, vorauszahlungCent: cents(400_000) }));
    expect(guthaben.nachforderungCent).toBe(0);
    expect(guthaben.guthabenCent).toBeGreaterThan(0);
    expect(guthaben.positionen.find((p) => p.art === 'WASSER')?.ergebnis).toMatchObject({ code: 'FORMELL' });
    // rechtzeitig: die Nachzahlung gilt
    expect(
      berechneAbrechnung(eingabe({ vorauszahlungCent: cents(10_000) })).nachforderungCent,
    ).toBeGreaterThan(0);
  });

  it('Zeitraum über zwölf Monate ist ein formeller Fehler', () => {
    const r = berechneAbrechnung(eingabe({ bis: monthIndex(2028, 1), vorauszahlungCent: cents(10_000) }));
    expect(r.nachforderungCent).toBe(0);
    expect(r.positionen.find((p) => p.art === 'WASSER')?.ergebnis.code).toBe('FORMELL');
  });

  it('1:1-Übernahme fordert zu viel (Verwaltung, Rücklage, fehlender CO₂-Ausweis) und meldet die Fehlerklassen', () => {
    const r = berechneAbrechnung(eingabe({ modus: 'EINSZUEINS' }));
    expect(r.gefordertCent).toBe(r.kostenCent);
    expect(r.umlageCent).toBeLessThan(r.gefordertCent);
    const klassen = new Set(r.fehler.map((f) => f.klasse));
    expect(klassen.has('WEG_UEBERNAHME')).toBe(true);
    expect(klassen.has('HKV_CO2')).toBe(true);
    const zuViel = r.fehler.reduce((a, f) => a + f.zuVielCent, 0);
    expect(zuViel).toBe(r.gefordertCent - r.umlageCent);
  });

  it('Fehlerrate steigt mit Komplexität und sinkt mit Erfahrung (Property)', () => {
    expect(fehlerRateBp('HAUSWART', 0)).toBeGreaterThan(fehlerRateBp('MUELL', 0));
    fc.assert(
      fc.property(fc.constantFrom(...KOSTENARTEN), fc.integer({ min: 0, max: 20 }), (art, n) => {
        expect(fehlerRateBp(art, n + 1)).toBeLessThanOrEqual(fehlerRateBp(art, n));
        expect(fehlerRateBp(art, 50)).toBeGreaterThan(0);
      }),
    );
  });

  it('Determinismus: gleiche Eingabe und gleicher Zufall ergeben dieselbe Abrechnung', () => {
    const mit = () => eingabe({ zufall: (...k) => strom(SEED, 'OPEX', ...k) });
    expect(berechneAbrechnung(mit())).toEqual(berechneAbrechnung(mit()));
  });
});

/** Spielt bis zum Januar des Folgejahres und liefert den Stand, in dem die Aufgabe für das Vorjahr liegt. */
function bisJahreswechsel(s: Spielstand): Spielstand {
  let x = s;
  for (
    let i = 0;
    i < 14 && !(monatVon(x.uhr.monat) === 1 && jahrVon(x.uhr.monat) > jahrVon(s.uhr.monat));
    i++
  ) {
    x = monate(x, WELT, 1);
  }
  return x;
}

describe('Abrechnungslauf im Spiel (Jahreswechsel, Versand, Zugang, Saldo)', () => {
  it('Aufgabe nach dem Jahreswechsel, Kosten nur aus dem Hauptbuch und ab dem Nutzen-Lasten-Wechsel', () => {
    const s0 = startMitObjekt(WELT);
    const s = bisJahreswechsel(s0);
    const a = s.abrechnungen['NKA-MV1-2027'];
    expect(a?.status).toBe('OFFEN');
    expect(Object.values(s.posteingang).some((n) => n.code === 'NKA_ERSTELLEN')).toBe(true);
    const mv = s.mietvertraege.MV1 as NonNullable<(typeof s.mietvertraege)[string]>;
    const nlw = s.objekte.O1?.nlw as number;
    const z = mietZeitraum(mv, 2027, nlw);
    expect(z?.von).toBe(nlw);
    const j = jahresKosten(s, mv, 2027);
    expect(j?.kosten.length).toBeGreaterThan(5);
    expect(j?.leerstandCent).toBe(0);
    // INV-04: eine Änderung außerhalb des Hauptbuchs (Hausgeld im Angebot, Plan der WEG) ändert die Kosten nicht.
    const o = s.objekte.O1;
    const angebot = s.angebote[o?.angebotId as string];
    const verstellt: Spielstand = {
      ...s,
      angebote: {
        ...s.angebote,
        [angebot?.id as string]: {
          ...(angebot as NonNullable<typeof angebot>),
          wahr: { ...(angebot as NonNullable<typeof angebot>).wahr, hausgeldCent: cents(1) },
        },
      },
    };
    expect(jahresKosten(verstellt, mv, 2027)).toEqual(j);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('erstellen, versenden, Zugang im Folgemonat, Saldo im Monat darauf; Vorauszahlung wirkt ab dem Folgemonat', () => {
    let s = bisJahreswechsel(startMitObjekt(WELT));
    const vorschau = abrechnungVorschau(s, 'NKA-MV1-2027', 'PRUEFEN');
    expect(vorschau).not.toBeNull();
    s = tue(s, WELT, { typ: 'nkaErstellen', abrechnungId: 'NKA-MV1-2027', modus: 'PRUEFEN' });
    const a = s.abrechnungen['NKA-MV1-2027'];
    expect(a?.status).toBe('ERSTELLT');
    expect(a?.umlageCent).toBe(vorschau?.umlageCent);
    s = tue(s, WELT, { typ: 'nkaVersenden', abrechnungId: 'NKA-MV1-2027' });
    const giro0 = s.konten.giroCent;
    s = monate(s, WELT, 1);
    expect(s.abrechnungen['NKA-MV1-2027']?.status).toBe('ZUGEGANGEN');
    expect(s.abrechnungen['NKA-MV1-2027']?.zugangMonat).toBe(s.uhr.monat);
    expect(Object.values(s.posteingang).some((n) => n.code === 'NKA_ZUGEGANGEN')).toBe(true);
    // Saldo erst im Monat nach dem Zugang
    expect(s.journal.some((b) => b.art === 'NKA_SALDO')).toBe(false);
    s = monate(s, WELT, 1);
    const saldo = s.journal.filter((b) => b.art === 'NKA_SALDO');
    const x = s.abrechnungen['NKA-MV1-2027'];
    expect(x?.saldoGebucht).toBe(true);
    expect(saldo.reduce((acc, b) => acc + b.betragCent, 0)).toBe(
      (x?.nachforderungCent ?? 0) - (x?.guthabenCent ?? 0),
    );
    expect(s.konten.giroCent).not.toBe(giro0);
    // Vorauszahlung anpassen: zu hoch wird abgelehnt, angemessen wirkt ab dem Folgemonat
    expect(() =>
      tue(s, WELT, { typ: 'vorauszahlungAnpassen', mvId: 'MV1', betragCent: 10_000_000 }),
    ).toThrow();
    const alt = s.mietvertraege.MV1?.bkVorauszahlungCent;
    s = tue(s, WELT, { typ: 'vorauszahlungAnpassen', mvId: 'MV1', betragCent: 12_345 });
    expect(s.mietvertraege.MV1?.bkVorauszahlungCent).toBe(alt);
    s = monate(s, WELT, 1);
    expect(s.mietvertraege.MV1?.bkVorauszahlungCent).toBe(12_345);
    expect(s.mietvertraege.MV1?.bkAnpassung).toBeUndefined();
    expect(Object.values(s.posteingang).some((n) => n.code === 'VORAUSZAHLUNG_ANGEPASST')).toBe(true);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Frist verpasst: ohne Versand keine Nachforderung, Guthaben wird erstattet (INV-26)', () => {
    let s = bisJahreswechsel(startMitObjekt(WELT));
    const frist = s.abrechnungen['NKA-MV1-2027']?.frist as number;
    while (s.uhr.monat <= frist) s = monate(s, WELT, 1);
    const a = s.abrechnungen['NKA-MV1-2027'];
    expect(a?.status).toBe('FRIST_VERSTRICHEN');
    expect(a?.nachforderungCent).toBe(0);
    const gebucht = s.journal.filter((b) => b.art === 'NKA_SALDO').reduce((x, b) => x + b.betragCent, 0);
    expect(gebucht).toBe(0 - (a?.guthabenCent ?? 0));
    expect(gebucht).toBeLessThanOrEqual(0);
    // Die Abrechnung behält ihre Zahlen: Saldo passt zum gebuchten Guthaben, nichts über das Umlagefähige hinaus.
    expect(a?.vorauszahlungCent).toBeGreaterThan(0);
    expect(a?.positionen.length).toBeGreaterThan(0);
    expect(a?.saldoCent).toBe(0 - (a?.guthabenCent ?? 0));
    expect(a?.positionen.every((p) => p.gefordertCent === p.umlageCent)).toBe(true);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Versand nach der Frist: Zugang zu spät, Nachforderung entfällt, Hinweis in der Nachricht', () => {
    let s = bisJahreswechsel(startMitObjekt(WELT));
    s = tue(s, WELT, { typ: 'nkaErstellen', abrechnungId: 'NKA-MV1-2027', modus: 'PRUEFEN' });
    const frist = s.abrechnungen['NKA-MV1-2027']?.frist as number;
    while (s.uhr.monat < frist) s = monate(s, WELT, 1);
    s = tue(s, WELT, { typ: 'nkaVersenden', abrechnungId: 'NKA-MV1-2027' });
    s = monate(s, WELT, 1);
    const a = s.abrechnungen['NKA-MV1-2027'];
    expect(a?.status).toBe('ZUGEGANGEN');
    expect(a?.nachforderungCent).toBe(0);
    expect(a?.fehler.some((f) => f.klasse === 'FORMELL')).toBe(true);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Entdeckung durch den Mieter innerhalb der Einwendungsfrist: Widerspruch, Rückzahlung (1:1-Übernahme)', () => {
    let gefunden = false;
    for (const x of ['a', 'b', 'c', 'd', 'e', 'f']) {
      let s = bisJahreswechsel(startMitObjekt(WELT, SEED.slice(0, -1) + x));
      s = tue(s, WELT, { typ: 'nkaErstellen', abrechnungId: 'NKA-MV1-2027', modus: 'EINSZUEINS' });
      s = tue(s, WELT, { typ: 'nkaVersenden', abrechnungId: 'NKA-MV1-2027' });
      s = monate(s, WELT, 14);
      const w = Object.values(s.posteingang).find((n) => n.code === 'NKA_WIDERSPRUCH');
      if (!w) continue;
      gefunden = true;
      const a = s.abrechnungen['NKA-MV1-2027'];
      expect(a?.fehler.some((f) => f.entdeckt !== undefined)).toBe(true);
      expect(w.params.zuVielCent).toBeGreaterThan(0);
      break;
    }
    expect(gefunden).toBe(true);
  });

  it('Erstattung nach Entdeckung höchstens in Höhe des tatsächlich zu viel Gezahlten (INV-26)', () => {
    const basis = {
      umlageCent: cents(100_000),
      gefordertCent: cents(150_000),
      vorauszahlungCent: cents(120_000),
      fehler: [{ klasse: 'MATERIELL' as const, zuVielCent: cents(50_000) }],
    };
    // rechtzeitig: Nachzahlung 300 € gezahlt, richtig wäre Guthaben 200 €, also 500 € zurück
    expect(erstattbarCent({ ...basis, nachforderungCent: cents(30_000), guthabenCent: cents(0) })).toBe(
      50_000,
    );
    // Frist verpasst: die Nachzahlung entfiel, richtig ist Guthaben 200 €, nur das geht zurück
    expect(erstattbarCent({ ...basis, nachforderungCent: cents(0), guthabenCent: cents(0) })).toBe(20_000);
    // schon erstattet: nichts mehr offen
    const erstattet = {
      klasse: 'MATERIELL' as const,
      zuVielCent: cents(50_000),
      entdeckt: monthIndex(2028, 3),
      erstattetCent: cents(20_000),
    };
    expect(
      erstattbarCent({ ...basis, fehler: [erstattet], nachforderungCent: cents(0), guthabenCent: cents(0) }),
    ).toBe(0);
    // ohne Guthaben im richtigen Ergebnis und entfallener Nachzahlung gibt es nichts zu erstatten
    expect(
      erstattbarCent({
        ...basis,
        vorauszahlungCent: cents(80_000),
        nachforderungCent: cents(0),
        guthabenCent: cents(0),
      }),
    ).toBe(0);
  });

  it('Grundsteuer zählt je Mietmonat, auch wenn die Vierteljahresbuchung außerhalb der Mietzeit liegt', () => {
    const s = bisJahreswechsel(startMitObjekt(WELT));
    const mv = s.mietvertraege.MV1 as NonNullable<(typeof s.mietvertraege)[string]>;
    const grund = (x: ReturnType<typeof jahresKosten>) =>
      x?.kosten.find((k) => k.art === 'GRUNDSTEUER')?.kostenCent ?? 0;
    const quartal = -(s.journal.find((b) => b.art === 'GRUNDSTEUER')?.betragCent ?? 0);
    // Mietzeit März bis April: die Mai-Buchung deckt April bis Juni, also zählt ein Drittel davon.
    const kurz = { ...mv, beginn: monthIndex(2027, 3), ende: monthIndex(2027, 5) };
    const k = jahresKosten({ ...s, mietvertraege: { ...s.mietvertraege, MV1: kurz } }, kurz, 2027);
    expect(quartal).toBeGreaterThan(0);
    expect(Math.abs(grund(k) - Math.round(quartal / 3))).toBeLessThanOrEqual(1);
  });

  it('Leerstand zwischen zwei Mietern zählt nur in einer Abrechnung', () => {
    const s = bisJahreswechsel(startMitObjekt(WELT));
    const mv = s.mietvertraege.MV1 as NonNullable<(typeof s.mietvertraege)[string]>;
    const a = { ...mv, ende: monthIndex(2027, 5) };
    const { ende: _ende, ...ohneEnde } = mv;
    const b = { ...ohneEnde, id: 'MV2', beginn: monthIndex(2027, 7) };
    const zwei: Spielstand = { ...s, mietvertraege: { ...s.mietvertraege, MV1: a, MV2: b } };
    const ka = jahresKosten(zwei, a, 2027);
    const kb = jahresKosten(zwei, b, 2027);
    expect(ka?.leerstandCent).toBe(0);
    expect(kb?.leerstandCent).toBeGreaterThan(0);
  });

  it('Erstellen ohne Mietzeitraum wird abgelehnt statt still nichts zu tun', () => {
    const s = bisJahreswechsel(startMitObjekt(WELT));
    const b = {
      id: 'x',
      monat: s.uhr.monat,
      typ: 'nkaErstellen' as const,
      abrechnungId: 'NKA-MV1-2027',
      modus: 'PRUEFEN' as const,
    };
    expect(abrechnungsFehler(s, b)).toBeNull();
    const ohneEinheit: Spielstand = { ...s, einheiten: {} };
    expect(abrechnungsFehler(ohneEinheit, b)).toMatchObject({ code: 'ABRECHNUNG_STATUS' });
  });

  it('Hausgeld aus Spielständen vor Schema 6 ohne `betrkvNr` bleibt umlagefähig (Migration v5 zu v6)', () => {
    const s = bisJahreswechsel(startMitObjekt(WELT));
    const mv = s.mietvertraege.MV1 as NonNullable<(typeof s.mietvertraege)[string]>;
    const umlagef = (x: ReturnType<typeof jahresKosten>) =>
      (x?.kosten ?? [])
        .filter((k) => BETRKV_KATALOG[k.art].umlagefaehig)
        .reduce((a, k) => a + k.kostenCent, 0);
    const neu = jahresKosten(s, mv, 2027);
    // Wie ein alter Spielstand: die Nummer der Position fehlt, die Buchung ist nur „umlagefähiges Hausgeld“.
    const alt: Spielstand = {
      ...s,
      journal: s.journal.map((b) => {
        if (b.art !== 'HAUSGELD_UMLAGEF') return b;
        const { betrkvNr: _, ...rest } = b;
        return rest;
      }),
    };
    const ohneNr = jahresKosten(alt, mv, 2027);
    expect(umlagef(neu)).toBeGreaterThan(0);
    expect(Math.abs(umlagef(ohneNr) - umlagef(neu))).toBeLessThanOrEqual(12);
  });

  it('Leerstand trägt der Eigentümer (INV-36): Monate ohne Vertrag zählen nicht zur Umlage', () => {
    const s0 = startMitObjekt(WELT);
    const s = bisJahreswechsel(s0);
    const mv = s.mietvertraege.MV1 as NonNullable<(typeof s.mietvertraege)[string]>;
    // Der Vertrag endet im Juli: ab Juli ist die Einheit leer, das Hausgeld läuft weiter.
    const ende = monthIndex(2027, 7);
    const gekuerzt: Spielstand = {
      ...s,
      mietvertraege: { ...s.mietvertraege, MV1: { ...mv, ende } },
    };
    const voll = jahresKosten(s, mv, 2027);
    const teil = jahresKosten(gekuerzt, { ...mv, ende }, 2027);
    const summe = (x: typeof voll) => (x?.kosten ?? []).reduce((a, k) => a + k.kostenCent, 0);
    expect(summe(teil)).toBeLessThan(summe(voll));
    expect(teil?.leerstandCent).toBeGreaterThan(0);
    // Mieter plus Leerstand ergeben das Jahr (Rundung je Buchung höchstens ein paar Cent)
    expect(Math.abs(summe(teil) + (teil?.leerstandCent ?? 0) - summe(voll))).toBeLessThanOrEqual(40);
  });
});
