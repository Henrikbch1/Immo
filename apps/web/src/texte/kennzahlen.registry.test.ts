import {
  anschlussUebersicht,
  BUCHUNGS_ARTEN,
  bestaetigungErklaerung,
  bp,
  bucheSofort,
  erloesWasserfall,
  eur,
  jahrVon,
  type Kennzahl,
  kaufReview,
  kernkennzahlen,
  kontoErklaerung,
  kreditrahmen,
  liquiditaet,
  monatsbericht,
  neubauAfaPlan,
  neuesSpiel,
  nkaErklaerung,
  objektDetail,
  plusMonate,
  regionStatisch,
  sichtSpieler,
  vergleicheRechtsformen,
  vfe,
  wegErklaerung,
  wegVonObjekt,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { MPB_GILT, monate, weltMit } from '../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { imJanuar } from '../seiten/abrechnung/testHilfe.ts';
import { mitBestandsmieter, TEST_WELT } from '../seiten/vermietung/testHilfe.ts';
import { EINGABE_TEXTE, kennzahlText, titelVon } from './kennzahlen.ts';

/** Sammelt rekursiv alles, was wie eine Kennzahl (Schlüssel, Wert, Herleitung) aussieht. */
function kennzahlenIn(x: unknown, aus = new Map<string, Kennzahl>()): Map<string, Kennzahl> {
  if (Array.isArray(x)) for (const e of x) kennzahlenIn(e, aus);
  else if (x && typeof x === 'object') {
    const o = x as Record<string, unknown>;
    if (typeof o.schluessel === 'string' && Array.isArray(o.herleitung) && typeof o.wert === 'number')
      aus.set(o.schluessel, o as unknown as Kennzahl);
    for (const v of Object.values(o)) kennzahlenIn(v, aus);
  }
  return aus;
}

describe('Texte des Rechtsform-Vergleichs (Review Z22)', () => {
  const karte = (ueberschuss: number, form: number, schluessel: string) => {
    const r = vergleicheRechtsformen({
      jahr: 2026,
      ueberschussCent: eur(ueberschuss),
      zveUebrigCent: eur(80_000),
      splitting: false,
      hebesatzBp: bp(40_000),
      kuerzung: false,
      ausschuettungBp: bp(0),
    })[form];
    const k = r?.kennzahlen[schluessel];
    if (!r || !k) throw new Error(schluessel);
    return kennzahlText(schluessel)?.satz(k, r.kennzahlen) ?? '';
  };

  it('0 Euro Gewerbesteuer ohne Kürzung nennt nicht die Kürzung als Grund', () => {
    expect(karte(3_000, 1, 'rechtsform.gmbh.gewst')).toMatch(/^Ohne erweiterte Kürzung/);
  });

  it('Verlust senkt die private Steuer', () => {
    expect(karte(-10_000, 0, 'rechtsform.privat.steuer')).toMatch(/senkt dein Verlust .* um 4\.4/);
  });
});

describe('Rechenweg des Kontostands', () => {
  it('jeder Posten hat einen lesbaren Namen, auch nach Verkauf, Schaden und Krise', () => {
    let s = neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff' });
    BUCHUNGS_ARTEN.forEach((art, i) => {
      s = bucheSofort(s, { art, betragCent: 1_000 + i });
    });
    const ohneText = kontoErklaerung(s)
      .herleitung.map((p) => p.schluessel)
      .filter((k) => !Object.hasOwn(EINGABE_TEXTE, k.replace('eingabe.', '')));
    expect(ohneText).toEqual([]);
  });
});

describe('Erklär-Karten decken alle Kennzahlen ab (AK-O01-1)', () => {
  const s = monate(mitBestandsmieter(), TEST_WELT, 8);
  const quellen = {
    monatsbericht: monatsbericht(s, s.uhr.monat),
    bestaetigung: bestaetigungErklaerung(eur(30_000), {
      typ: 'BESTAETIGT',
      hoechstDarlehenCent: eur(70_000),
      kaufpreisBisCent: eur(90_000),
      grenze: 'HAUSHALT',
    }),
    liquiditaet: liquiditaet(s),
    objektDetail: objektDetail(s, TEST_WELT, 'O1'),
    kaufReview: kaufReview(s, 'O1'),
    abrechnung: nkaErklaerung({
      positionen: [
        { art: 'WASSER', betragCent: 30_000 },
        { art: 'HAUSWART', betragCent: 10_000 },
      ],
      vorauszahlungCent: 20_000,
      fristVerpasst: true,
    }),
    jahresbericht: (() => {
      const j = imJanuar();
      return kernkennzahlen(j, jahrVon(j.uhr.monat) - 1) ?? {};
    })(),
    kredite: (() => {
      const welt = weltMit(MPB_GILT);
      const x = standMitDarlehen(welt, 24);
      const d = x.darlehen.L1;
      const bank = Object.values(x.bank.banken)[0];
      if (!d || !bank) return {};
      return {
        rahmen: kreditrahmen(x, bank, welt),
        vfe: vfe(d, eur(30_000), x.uhr.monat, bp(300)),
        anschluss: anschlussUebersicht(x, 'L1', welt),
      };
    })(),
    verkauf: (() => {
      const welt = weltMit(MPB_GILT);
      const x = standMitDarlehen(welt, 24);
      const o = x.objekte.O1;
      if (!o) return {};
      return {
        wasserfall: erloesWasserfall(x, 'O1', eur(300_000), plusMonate(x.uhr.monat, 2), 'MAKLER'),
        notlage: erloesWasserfall(x, 'O1', eur(100_000), plusMonate(x.uhr.monat, 2), 'ZWANG', {
          teilweise: true,
        }),
        wert: sichtSpieler(x, regionStatisch(welt, o.regionId), 'O1'),
      };
    })(),
    rechtsform: [
      { kuerzung: true, ausschuettungBp: bp(10_000), kostenGmbhCent: eur(2_000) },
      { kuerzung: false, ausschuettungBp: bp(5_000), kostenHoldingCent: eur(0) },
    ].map((x) =>
      vergleicheRechtsformen({
        jahr: 2026,
        ueberschussCent: eur(30_000),
        zveUebrigCent: eur(60_000),
        splitting: false,
        hebesatzBp: bp(40_000),
        ...x,
      }),
    ),
    neubau: [true, false].map((degressiv) =>
      neubauAfaPlan({
        gebaeudeAkCent: eur(400_000),
        wohnflaecheM2: degressiv ? 80 : 60,
        startMonat: 3,
        jahre: 12,
        degressiv,
        sonderAfa: true,
        wechselLinear: false,
      }),
    ),
    weg: (() => {
      const weg = wegVonObjekt(s, 'O1');
      return weg ? wegErklaerung(weg) : {};
    })(),
  };

  for (const [name, wert] of Object.entries(quellen)) {
    it(`${name}: jede Kennzahl und jeder Herleitungsposten hat einen Text`, () => {
      const alle = kennzahlenIn(wert);
      // Die Objekt-Detail-Projektion liefert Rohwerte; ihre Kennzahlen entstehen in den anderen Projektionen.
      if (name !== 'objektDetail') expect(alle.size).toBeGreaterThan(0);
      const fehlend: string[] = [];
      for (const k of alle.values()) {
        if (!kennzahlText(k.schluessel)) fehlend.push(k.schluessel);
        for (const p of k.herleitung) {
          if (p.schluessel.startsWith('eingabe.')) {
            const name = p.schluessel.slice('eingabe.'.length);
            if (titelVon(p.schluessel) === name && !EINGABE_TEXTE[name]) fehlend.push(p.schluessel);
          } else if (
            !p.schluessel.startsWith('param.') &&
            !p.schluessel.startsWith('konst.') &&
            !alle.has(p.schluessel)
          ) {
            if (titelVon(p.schluessel) === p.schluessel) fehlend.push(p.schluessel);
          }
        }
      }
      expect([...new Set(fehlend)]).toEqual([]);
    });
  }
});
