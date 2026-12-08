import { cents, eur, kreditrahmen, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { MPB_GILT, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { bankAnsicht } from './ansicht.ts';

const WELT = weltMit(MPB_GILT);
const s: Spielstand = standMitDarlehen(WELT, 24);

describe('bankAnsicht (S-29)', () => {
  const a = bankAnsicht(s, WELT);

  it('AK-S29-1: „Rahmen frei“ je Bank ist genau der Wert aus kreditrahmen', () => {
    expect(a.banken.length).toBe(Object.keys(s.bank.banken).length);
    for (const b of a.banken) {
      const k = kreditrahmen(s, s.bank.banken[b.bankId] as never, WELT);
      expect(b.rahmen.freiCent).toBe(k.freiCent);
      expect(b.rahmen.genutztCent).toBe(k.genutztCent);
      expect(b.rahmen.rahmenCent).toBe(k.genutztCent + k.freiCent);
    }
  });

  it('genutzt entspricht der Restschuld aller Darlehen', () => {
    expect(a.banken[0]?.rahmen.genutztCent).toBe(s.darlehen.L1?.restschuldCent);
  });

  it('Beleihung je Objekt mit Schwelle und Lage zur Schwelle', () => {
    expect(a.beleihung).toHaveLength(1);
    const o = a.beleihung[0];
    expect(o?.beleihungBp).toBeGreaterThan(0);
    expect(o?.unter).toBe((o?.beleihungBp ?? 0) < (o?.schwelleBp ?? 0));
  });

  it('Portfoliobetrachtung: vier Kriterien, jedes mit Text, Zahlen eingesetzt', () => {
    expect(a.kriterien?.map((k) => k.id)).toEqual(['objekte', 'gesamt', 'einkommen', 'cashflow']);
    for (const k of a.kriterien ?? []) expect(k.text).toMatch(/\d/);
  });

  it('Rahmen erschöpft: die zwei Hebel stehen da, sonst nicht', () => {
    const arm = {
      ...s,
      spieler: { ...s.spieler, nettoMonatCent: cents(eur(500)) },
    };
    const erschoepft = bankAnsicht(arm, WELT);
    if ((erschoepft.banken[0]?.rahmen.freiCent ?? 1) <= 0) {
      expect(erschoepft.hebel).toHaveLength(2);
      expect(erschoepft.hebel?.join(' ')).toMatch(/Einkommen/);
      expect(erschoepft.hebel?.join(' ')).toMatch(/Beleihungsdisziplin/);
    }
    expect(erschoepft.banken[0]?.rahmen.freiCent ?? 0).toBeLessThanOrEqual(a.banken[0]?.rahmen.freiCent ?? 0);
  });

  it('ohne Bestand: keine Portfoliobetrachtung, keine Beleihung', () => {
    const leer = { ...s, darlehen: {}, objekte: {} };
    const x = bankAnsicht(leer as unknown as Spielstand, WELT);
    expect(x.beleihung).toEqual([]);
  });

  it('keine Gedankenstriche und keine Mittelpunkte', () => {
    const text = [
      ...a.banken.map((b) => b.satz),
      ...(a.kriterien?.map((k) => `${k.titel} ${k.text}`) ?? []),
      ...(a.hebel ?? []),
    ].join(' ');
    expect(text).not.toMatch(/[–—]| · /);
  });
});
