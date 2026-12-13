import { KAPITEL, kapitelSpiel } from '@immo/content';
import { spielstandHash } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../spiel/welt.ts';
import {
  gruppeVon,
  istVereinfacht,
  STUFEN,
  stufeFuerSpiel,
  stufenBanner,
  vereinfachtText,
} from './modellStufe.ts';

describe('Stufentabelle gegen 03 §3.11', () => {
  it('Stufe 1: Nebenkosten, Instandhaltung, Leerstand und Steuern sind vereinfacht, die Basis ist voll', () => {
    for (const g of ['NEBENKOSTEN', 'INSTANDHALTUNG', 'LEERSTAND', 'STEUERN'] as const)
      expect(istVereinfacht(1, g)).toBe(true);
    expect(istVereinfacht(1, 'BASIS')).toBe(false);
  });
  it('Stufe 2: Bewirtschaftung ist voll, Steuern bleiben pauschal', () => {
    for (const g of ['NEBENKOSTEN', 'INSTANDHALTUNG', 'LEERSTAND', 'MIETERHOEHUNG'] as const)
      expect(istVereinfacht(2, g)).toBe(false);
    expect(istVereinfacht(2, 'STEUERN')).toBe(true);
  });
  it('Stufe 3: Steuern voll, Anschluss über Standardannahme', () => {
    expect(istVereinfacht(3, 'STEUERN')).toBe(false);
    expect(istVereinfacht(3, 'STEUERDETAIL')).toBe(false);
    expect(istVereinfacht(3, 'ANSCHLUSS')).toBe(true);
  });
  it('Stufe 4: Anschluss voll, Bankrahmen vereinfacht; Stufe 5: nichts vereinfacht', () => {
    expect(istVereinfacht(4, 'ANSCHLUSS')).toBe(false);
    expect(istVereinfacht(4, 'BANKRAHMEN')).toBe(true);
    for (const g of Object.keys(STUFEN[5].vereinfacht)) expect(istVereinfacht(5, g as never)).toBe(false);
    expect(STUFEN[5].vereinfacht).toEqual([]);
  });
  it('ohne Stufe (Standard, Profi, freies Spiel) ist nichts vereinfacht', () => {
    for (const g of ['NEBENKOSTEN', 'STEUERN', 'ANSCHLUSS', 'BANKRAHMEN'] as const)
      expect(istVereinfacht(null, g)).toBe(false);
  });
});

describe('Kennzeichnung', () => {
  it('nennt „geschätzt“, das Kapitel und keine Gedankenstriche oder Mittelpunkte', () => {
    const t = vereinfachtText('STEUERN');
    expect(t.text).toContain('pauschal geschätzt');
    expect(t.text).toContain(t.kapitel);
    expect(t.text).not.toMatch(/[–—]| · /);
  });
  it('ordnet Schlüssel der Kennzahlen Gruppen zu', () => {
    expect(gruppeVon('steuer.wirkung')).toBe('STEUERN');
    expect(gruppeVon('steuer.afa.jahresbetrag')).toBe('STEUERDETAIL');
    expect(gruppeVon('reserve.mietausfallJahr')).toBe('LEERSTAND');
    expect(gruppeVon('reserve.instandhaltungJahr')).toBe('INSTANDHALTUNG');
    expect(gruppeVon('kosten.nichtUmlagefaehigJahr')).toBe('NEBENKOSTEN');
    expect(gruppeVon('rendite.brutto')).toBe('BASIS');
    expect(gruppeVon('darlehen.zinsJahr1')).toBe('BASIS');
  });
});

describe('Stufe eines Spiels', () => {
  const welt = weltDerApp();
  const stufeVon = (id: string) => KAPITEL.find((k) => k.szenario === id)?.modellStufe;
  const k2 = KAPITEL.find((k) => k.id === 'K2');
  const k3 = KAPITEL.find((k) => k.id === 'K3');

  it('K2 steht auf Stufe 1, K3 auf Stufe 2, nur mit Hilfestufe 1', () => {
    if (!k2 || !k3) throw new Error('Kapitel fehlen');
    const s2 = kapitelSpiel(k2, welt, '0'.repeat(32));
    expect(stufeFuerSpiel(s2, stufeVon)).toBe(1);
    expect(stufeFuerSpiel(kapitelSpiel(k3, welt, '0'.repeat(32)), stufeVon)).toBe(2);
    const profi = { ...s2, einstellungen: { ...s2.einstellungen, hilfestufe: 3 as const } };
    expect(stufeFuerSpiel(profi, stufeVon)).toBeNull();
    expect(stufeFuerSpiel(null, stufeVon)).toBeNull();
  });

  it('der Kern-Hash hängt nicht von der Darstellung ab', () => {
    if (!k2) throw new Error('Kapitel fehlt');
    const s = kapitelSpiel(k2, welt, '0'.repeat(32));
    const vorher = spielstandHash(s);
    stufeFuerSpiel(s, stufeVon);
    for (const g of Object.keys(STUFEN[1].neu)) istVereinfacht(1, g as never);
    expect(spielstandHash(s)).toBe(vorher);
  });
});

describe('Banner bei Stufenwechsel', () => {
  it('zeigt „Neu: …“ erst, wenn die Stufe über der gesehenen liegt', () => {
    expect(stufenBanner(1, 1)).toBeNull();
    expect(stufenBanner(1, null)).toBeNull();
    const b = stufenBanner(1, 2);
    expect(b?.text).toMatch(/^Neu: /);
    expect(b?.kapitel).toBe('K3');
    expect(stufenBanner(2, 2)).toBeNull();
  });
});
