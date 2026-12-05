import { describe, expect, it } from 'vitest';
import { entscheidungAnsicht } from './entscheidungAnsicht.ts';
import { ALLE, mitAntworten, tue } from './testHilfe.ts';

describe('entscheidungAnsicht', () => {
  it('Zusage: Angebot mit Zins und Rate, Annahme-Knopf mit echten Werten, Vergleich mit günstigstem Wert', () => {
    const a = entscheidungAnsicht(mitAntworten(), 'D1');
    const zusagen = a.karten.filter((k) => k.typ === 'ZUSAGE');
    expect(zusagen.length).toBeGreaterThan(0);
    const k = zusagen[0];
    expect(k?.titel).toMatch(/: Zusage$/);
    expect(k?.angebot?.rateCent).toBeGreaterThan(0);
    expect(k?.annehmen?.text).toMatch(/^Angebot der .+ annehmen: \d+,\d+\s%\sfür\s10\sJahre$/);
    expect(a.vergleich?.zeilen.map((z) => z.merkmal)).toContain('Effektivzins (Näherung)');
    expect(a.alleAbsagen).toBe(false);
    expect(a.keineBank).toBe(false);
  });

  it('Rückfrage: nennt die fehlende Unterlage und keinen Grund', () => {
    const a = entscheidungAnsicht(
      mitAntworten({ unterlagen: ALLE.filter((u) => u !== 'EK_NACHWEIS') }),
      'D1',
    );
    const k = a.karten[0];
    expect(k?.typ).toBe('RUECKFRAGE');
    expect(k?.fehlend).toEqual(['EK_NACHWEIS']);
    expect(k?.hauptgrund).toBeNull();
    expect(k?.annehmen).toBeNull();
  });

  it('Absage: Hauptgrund mit Zahl zuerst; alle Absagen beginnen mit dem häufigsten Grund', () => {
    const s = mitAntworten({ schufa: true });
    const a = entscheidungAnsicht(s, 'D1');
    expect(a.karten.every((k) => k.typ === 'ABSAGE')).toBe(true);
    expect(a.alleAbsagen).toBe(true);
    expect(a.haeufigsterGrund).toBe(a.karten[0]?.hauptgrund);
    expect(a.karten[0]?.hauptgrund).toContain('Schufa');
    expect(a.vergleich).toBeNull();
    // Gegen die Schufa hilft kein Hebel: Mit diesem Profil finanziert keine Bank (AK-S17-2).
    expect(a.karten.every((k) => k.hebel.length === 0)).toBe(true);
    expect(a.keineBank).toBe(true);
  });

  it('Gegenangebot und Absage durch den Haushalt: Hauptgrund nennt Beträge, Hebel mit berechneter Wirkung oder Hinweis', () => {
    const s = mitAntworten({ anteilBp: 10_000, netto: 300_000 });
    const a = entscheidungAnsicht(s, 'D1');
    const art = a.karten.filter((k) => k.typ === 'ABSAGE' || k.typ === 'GEGENANGEBOT');
    expect(art.length).toBeGreaterThan(0);
    for (const k of art) {
      expect(k.hauptgrund).toMatch(/\d/);
      // AK-S17-2: ein Hebel oder die Begründung, dass keine Bank finanziert.
      expect(k.hebel.length > 0 || k.keinHebel !== null).toBe(true);
      for (const h of k.hebel) expect(h.text).toMatch(/\d/);
    }
  });

  it('nach der Annahme gibt es keinen zweiten Annehmen-Knopf', () => {
    const s = mitAntworten();
    const a0 = entscheidungAnsicht(s, 'D1');
    const k = a0.karten.find((x) => x.annehmen);
    if (!k?.annehmen) throw new Error('keine Zusage');
    const s2 = tue(s, k.annehmen.daten);
    const a1 = entscheidungAnsicht(s2, 'D1');
    expect(a1.angenommen).toBe(k.antragId);
    expect(a1.karten.every((x) => x.annehmen === null)).toBe(true);
  });
});
