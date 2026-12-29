import { cents, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { monate, tue } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import {
  bewerberZeilen,
  offenePruefungen,
  risikoVon,
  vermietungAnsicht,
  vertragsVorschlag,
} from './ansicht.ts';
import { mitLeererEinheit, TEST_WELT } from './testHilfe.ts';

function mitBewerbern(): Spielstand {
  const s0 = mitLeererEinheit();
  const a = vermietungAnsicht(s0, TEST_WELT, 'E1');
  const miete = a?.grenze.grenzeCent ?? 0;
  let s = tue(s0, TEST_WELT, { typ: 'inserieren', einheitId: 'E1', kaltmieteCent: miete, kanal: 'SELBST' });
  for (let i = 0; i < 6 && (s.einheiten.E1?.bewerberIds.length ?? 0) === 0; i++) s = monate(s, TEST_WELT, 1);
  return s;
}

describe('Vermietungsansicht', () => {
  it('Preisstufen: drei Mieten, die niedrigere lockt mehr Bewerber an, die höhere schöpft die Grenze aus', () => {
    const a = vermietungAnsicht(mitLeererEinheit(), TEST_WELT, 'E1');
    expect(a?.preisstufen).toHaveLength(3);
    const [niedrig, mitte, hoch] = a?.preisstufen ?? [];
    expect(niedrig?.erwartetBp ?? 0).toBeGreaterThan(mitte?.erwartetBp ?? 0);
    expect(mitte?.erwartetBp ?? 0).toBeGreaterThan(hoch?.erwartetBp ?? 0);
    // Zehn Prozent über der Vergleichsmiete ist genau die Grenze: Auf volle Euro abgerundet bleibt der Preis erlaubt.
    expect(hoch?.pruefung.ueberGrenze).toBe(false);
    expect((hoch?.pruefung.grenze.grenzeCent ?? 0) - (hoch?.kaltmieteCent ?? 0)).toBeLessThan(100);
    expect(niedrig?.pruefung.ueberGrenze).toBe(false);
  });

  it('unbekannte Einheit: keine Ansicht', () => {
    expect(vermietungAnsicht(mitLeererEinheit(), TEST_WELT, 'E99')).toBeNull();
  });

  it('Bewerber ohne Prüfung: Risiko unklar; die Ansicht enthält nichts Verdecktes (INV-09)', () => {
    const s = mitBewerbern();
    const zeilen = bewerberZeilen(s, 'E1', s.einheiten.E1?.inserat?.kaltmieteCent ?? 0);
    expect(zeilen.length).toBeGreaterThan(0);
    for (const z of zeilen) {
      expect(JSON.stringify(z)).not.toMatch(/zahlungsneigung|zahlungsfaehigkeit|latent/i);
    }
    expect(zeilen.some((z) => z.risiko.stufe === 'UNKLAR' || z.risiko.stufe === 'HOCH')).toBe(true);
  });

  it('Alles prüfen: ein Befehl für alle offenen Prüfungen; danach steht das kleinste Risiko oben', () => {
    let s = mitBewerbern();
    const miete = s.einheiten.E1?.inserat?.kaltmieteCent ?? 0;
    for (const z of bewerberZeilen(s, 'E1', miete)) {
      const { arten, kostenCent } = offenePruefungen(z);
      expect(arten).toHaveLength(3);
      expect(kostenCent).toBe(0);
      s = tue(s, TEST_WELT, { typ: 'bewerberPruefen', bewerberId: z.id, pruefungen: arten });
    }
    const laeuft = bewerberZeilen(s, 'E1', miete);
    expect(laeuft.every((z) => offenePruefungen(z).arten.length === 0)).toBe(true);
    const rang = { NIEDRIG: 0, MITTEL: 1, UNKLAR: 2, HOCH: 3 };
    const stufen = bewerberZeilen(monate(s, TEST_WELT, 1), 'E1', miete).map((z) => rang[z.risiko.stufe]);
    expect(stufen).toEqual([...stufen].sort((x, y) => x - y));
  });

  it('AK-S23-2: ein auffälliges Prüfergebnis hebt das Risiko an und nennt den Grund', () => {
    const basis = {
      id: 'B1',
      eingang: 0 as never,
      einzug: 0 as never,
      beruf: 'ANGESTELLT' as const,
      haushalt: 'SINGLE' as const,
      angabeEinkommenCent: 400_000,
      mietbelastungBp: 2_000,
      geprueftEinkommenCent: null,
      pruefungen: [
        { art: 'GEHALT' as const, status: 'OFFEN' as const },
        { art: 'SCHUFA' as const, status: 'OFFEN' as const },
        { art: 'VORVERMIETER' as const, status: 'OFFEN' as const },
      ],
    };
    expect(risikoVon(basis, 80_000).stufe).toBe('UNKLAR');
    const schlecht = {
      ...basis,
      pruefungen: [
        { art: 'GEHALT' as const, status: 'FERTIG' as const, wert: 380_000 },
        { art: 'SCHUFA' as const, status: 'FERTIG' as const, wert: 6_000 },
        { art: 'VORVERMIETER' as const, status: 'OFFEN' as const },
      ],
      geprueftEinkommenCent: 380_000,
    };
    const r = risikoVon(schlecht, 80_000);
    expect(r.stufe).toBe('HOCH');
    expect(r.grund).toMatch(/SCHUFA/);
    const gut = {
      ...schlecht,
      pruefungen: schlecht.pruefungen.map((p) =>
        p.art === 'GEHALT' ? p : { ...p, status: 'FERTIG' as const, wert: 9_800 },
      ),
    };
    expect(risikoVon(gut, 80_000).stufe).toBe('NIEDRIG');
  });

  it('Vertragsvorschlag: Kaution höchstens im gesetzlichen Rahmen', () => {
    const v = vertragsVorschlag(mitLeererEinheit(), 'E1', cents(80_000));
    expect(v.kautionCent).toBeLessThanOrEqual(80_000 * 3);
    expect(v.bkCent).toBeGreaterThanOrEqual(0);
  });
});
