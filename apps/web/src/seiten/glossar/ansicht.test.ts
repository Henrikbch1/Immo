import { GLOSSAR } from '@immo/content';
import { describe, expect, it } from 'vitest';
import { anfang, detailAnsicht, glossarAnsicht, standText, vaultName, ZIFFERN } from './ansicht.ts';

describe('glossarAnsicht (S-34)', () => {
  it('gruppiert alle Begriffe nach Anfangsbuchstaben, Ziffern zuerst', () => {
    const a = glossarAnsicht('');
    expect(a.treffer).toBe(GLOSSAR.length);
    expect(a.gruppen.flatMap((g) => g.begriffe)).toHaveLength(GLOSSAR.length);
    expect(a.gruppen[0]?.zeichen).toBe(ZIFFERN);
    expect(a.register.find((r) => r.zeichen === 'Q')?.belegt).toBe(false);
    expect(a.register.find((r) => r.zeichen === 'A')?.belegt).toBe(true);
  });

  it('Umlaute zählen zum Grundbuchstaben', () => {
    const ue = GLOSSAR.find((b) => b.id === 'uebersanierung');
    expect(ue && anfang(ue)).toBe('U');
  });

  it('die Suche findet Synonyme und behält die Rangfolge', () => {
    const a = glossarAnsicht('NKA');
    expect(a.gruppen).toHaveLength(1);
    expect(a.gruppen[0]?.begriffe[0]?.id).toBe('nebenkostenabrechnung');
    expect(glossarAnsicht('xyzxyz').treffer).toBe(0);
  });
});

describe('detailAnsicht', () => {
  it('liefert Verwandte und Rückverweise ohne Doppelte', () => {
    const d = detailAnsicht('cashflow');
    expect(d?.verwandt.map((b) => b.id)).toContain('operativer-cashflow');
    const alle = [...(d?.verwandt ?? []), ...(d?.rueckverweise ?? [])].map((b) => b.id);
    expect(new Set(alle).size).toBe(alle.length);
    expect(alle).not.toContain('cashflow');
    expect(detailAnsicht('gibtesnicht')).toBeNull();
  });

  it('formatiert Stand und Vault-Namen', () => {
    expect(standText('2026-09')).toBe('September 2026');
    expect(standText('2026-09-27')).toBe('September 2026');
    expect(vaultName('[[Selbst-abzahlende-Immobilie]]')).toBe('Selbst abzahlende Immobilie');
  });
});
