import { cents, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { MPB_GILT, tue, weltMit } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { standMitDarlehen } from '../../../../../packages/sim-core/src/testhelfer/darlehen.ts';
import { verkaufAnsicht, vorschlagPreis } from './ansicht.ts';

const WELT = weltMit(MPB_GILT);
const s: Spielstand = standMitDarlehen(WELT, 24);

describe('verkaufAnsicht (AK-S26-1, AK-S26-2)', () => {
  it('Wert, Vorschlag und Netto-Vorschau je Vertriebsweg vor dem Inserat', () => {
    const a = verkaufAnsicht(s, 'O1', WELT);
    expect(a?.wert?.mitteCent).toBeGreaterThan(0);
    expect(a?.vorschlagCent).toBe(vorschlagPreis(a?.wert?.mitteCent ?? 0));
    expect(a?.vorschau.map((v) => v.kanal)).toEqual(['MAKLER', 'PRIVAT']);
    const [m, p] = a?.vorschau ?? [];
    expect(m && p && m.nettoCent < p.nettoCent).toBe(true);
    expect(m?.zeilen[0]?.label).toBe('Verkaufspreis');
    expect(m?.zeilen.at(-1)?.wertCent).toBe(m?.nettoCent);
  });

  it('der Wert gleicht der zentralen Wertfunktion: die Ansicht liest keine Wahrheit, nur die Wertsicht', () => {
    const a = verkaufAnsicht(s, 'O1', WELT);
    const b = verkaufAnsicht({ ...s, konten: { ...s.konten, giroCent: cents(1) } }, 'O1', WELT);
    expect(a?.wert?.mitteCent).toBe(b?.wert?.mitteCent);
    expect(a?.wert?.methode).toBe('MODELL');
  });

  it('ein Gutachten ändert die Methode, nicht die Wahrheit; der Wert des Gutachtens erscheint erst im Fertigmonat', () => {
    const mit = tue(s, WELT, { typ: 'gutachtenBeauftragen', objektId: 'O1' });
    const a = verkaufAnsicht(mit, 'O1', WELT);
    expect(a?.gutachten.gueltig).toBe(true);
    expect(a?.gutachten.wertCent).toBeNull();
    expect(a?.gutachten.fertig).toBe(mit.uhr.monat + 1);
  });

  it('Verlauf: laufender Verkauf mit Statustext; unbekanntes Objekt: null', () => {
    const l = tue(s, WELT, {
      typ: 'verkaufStarten',
      objektId: 'O1',
      kanal: 'MAKLER',
      listenpreisCent: 300_000_00,
    });
    const a = verkaufAnsicht(l, 'O1', WELT);
    expect(a?.vorgang?.status).toBe('VORBEREITUNG');
    expect(a?.vorgangText).toMatch(/vorbereitet/);
    expect(verkaufAnsicht(s, 'O9', WELT)).toBeNull();
  });

  it('Preis auf volle 1.000 Euro gerundet', () => {
    expect(vorschlagPreis(30_049_999)).toBe(30_000_000);
    expect(vorschlagPreis(30_050_000)).toBe(30_100_000);
  });
});
