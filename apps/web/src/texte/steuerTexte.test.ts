import {
  type AfaBasis,
  afaErklaerung,
  bp,
  cents,
  type Kennzahl,
  monthIndex,
  steuerwirkung,
  TARIF_JAHRGANG,
  type Variante,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { EINGABE_TEXTE, KENNZAHL_TEXTE, VEREINFACHUNG_TEXTE } from './kennzahlen.ts';

const HINWEISE = [
  'VEREINFACHUNG_OHNE_SOLI',
  'VEREINFACHUNG_OHNE_BRUTTO_NETTO',
  'VEREINFACHUNG_OHNE_VERLUSTVORTRAG',
  'VEREINFACHUNG_GRENZSTEUERSATZ',
  'VEREINFACHUNG_SPLITTING_PAAR',
  'VEREINFACHUNG_OHNE_UST',
  'VEREINFACHUNG_ZEITANTEIL',
  'VEREINFACHUNG_KAUFNEBENKOSTEN',
  'VEREINFACHUNG_AUFTEILUNG_REFERENZ',
  'VEREINFACHUNG_FENSTER_NLW',
  'VEREINFACHUNG_RUECKLAGE',
];
const SCHLUESSEL = [
  'steuer.wirkung',
  'steuer.est.grenzsteuersatz',
  `steuer.est.tarif.${TARIF_JAHRGANG}`,
  'steuer.ergebnisVv',
  'steuer.afa',
  'steuer.afa.basisAnteilig',
  'steuer.afa.monate',
  'steuer.afa.jahresbetrag',
];

function alle(k: Kennzahl): Kennzahl[] {
  return [k];
}

describe('Texte der Steuer-Kennzahlen (Z12)', () => {
  it('jeder Hinweis der Engine hat einen Text ohne Gedankenstrich', () => {
    for (const h of HINWEISE) {
      const t = VEREINFACHUNG_TEXTE[h];
      expect(t, h).toBeDefined();
      expect(t).not.toMatch(/[–—]/);
      expect(t).toMatch(/^Vereinfachung im Spiel:/);
    }
  });

  it('jeder Schlüssel der Steuer hat Titel und Satz', () => {
    for (const s of SCHLUESSEL) {
      const t = KENNZAHL_TEXTE[s];
      expect(t, s).toBeDefined();
      expect(t?.titel).not.toMatch(/[–—]/);
    }
  });

  it('jeder Posten und jeder Hinweis der echten Erklärungen ist übersetzt', () => {
    const basis: AfaBasis = {
      gebaeudeAkCent: cents(16_000_000),
      bodenAkCent: cents(4_000_000),
      satzBp: bp(200),
      methode: 'LINEAR',
      start: monthIndex(2027, 4),
      quelleAufteilung: 'REFERENZ',
      tranchen: [{ monat: monthIndex(2027, 8), betragCent: cents(3_500_000) }],
    };
    const varianten: Variante[] = ['A_GRENZSTEUERSATZ', 'TARIF'];
    const ks: Kennzahl[] = [
      ...alle(afaErklaerung(basis, 2027).kennzahl),
      ...varianten.flatMap((v) =>
        alle(steuerwirkung(cents(3_000_000), cents(50_000), TARIF_JAHRGANG, v, bp(4_200)).erklaerung),
      ),
    ];
    for (const k of ks) {
      expect(KENNZAHL_TEXTE[k.schluessel] ?? { x: 1 }, k.schluessel).toBeDefined();
      for (const p of k.herleitung) {
        if (p.schluessel.startsWith('eingabe.')) {
          const n = p.schluessel.slice('eingabe.'.length);
          expect(EINGABE_TEXTE[n], n).toBeDefined();
        }
      }
      for (const v of k.vereinfachungen) expect(VEREINFACHUNG_TEXTE[v], v).toBeDefined();
    }
  });
});
