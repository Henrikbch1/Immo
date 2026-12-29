import { monatsSchritt, monthIndex, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { entscheidungAnsicht } from '../finanzierung/entscheidungAnsicht.ts';
import { ALLE, mitAntworten, tue, WELT } from '../finanzierung/testHilfe.ts';
import {
  bandText,
  beurkundungsPruefung,
  gebundenInAnderenKaeufen,
  kaeufeAnsicht,
  SCHRITT_IDS,
  trackerAnsicht,
} from './ansicht.ts';

function mitZusage(): Spielstand {
  const s = mitAntworten();
  const k = entscheidungAnsicht(s, 'D1').karten.find((x) => x.annehmen);
  if (!k?.annehmen) throw new Error('keine Zusage');
  return tue(s, k.annehmen.daten);
}

function bisTermin(s: Spielstand): Spielstand {
  const angebotId = s.deals.D1?.angebotId as string;
  const preis = s.angebote[angebotId]?.preisCent as number;
  let x = tue(s, { typ: 'kaufangebot', dealId: 'D1', preisCent: preis });
  for (let i = 0; i < 6 && x.deals.D1?.unter !== 'TERMIN'; i++) x = monatsSchritt(x, WELT);
  return x;
}

describe('trackerAnsicht', () => {
  it('unbekannter Kauf: null', () => {
    expect(trackerAnsicht(mitAntworten(), 'D99', WELT)).toBeNull();
  });

  it('neun Schritte in fester Reihenfolge, jeder mit Akteur und Zeit', () => {
    const t = trackerAnsicht(bisTermin(mitZusage()), 'D1', WELT);
    expect(t?.schritte.map((x) => x.id)).toEqual([...SCHRITT_IDS]);
    for (const x of t?.schritte ?? []) {
      expect(x.akteur.length).toBeGreaterThan(0);
      expect(x.zeit.length).toBeGreaterThan(0);
    }
  });

  it('Unterlagen vor dem Termin (Z25): fehlend, unterwegs, ungelesen und offen stehen als Risiko da, sonst nichts', () => {
    const s = mitZusage();
    const id = s.deals.D1?.angebotId as string;
    const mit = (teil: Record<string, unknown>): string =>
      trackerAnsicht(
        { ...s, wissen: { ...s.wissen, [id]: { ...s.wissen[id], ...teil } as never } },
        'D1',
        WELT,
      )?.risiken.join(' ') ?? '';
    const da = [{ art: 'UNTERLAGEN', ergebnis: 'FERTIG' }];
    const stapel = (offen: boolean, gelesen: string[]) => ({ erledigt: da, dokumente: { offen, gelesen } });
    expect(mit({ erledigt: [], laufend: [] })).toContain('keine Unterlagen zum Objekt angefordert');
    expect(mit({ erledigt: [], laufend: [{ art: 'UNTERLAGEN' }] })).toContain('noch unterwegs');
    expect(mit(stapel(true, []))).toContain('ungelesen');
    expect(mit(stapel(true, ['PROTOKOLL']))).toContain('zählen erst, wenn du ihn abschließt');
    expect(mit(stapel(false, ['PROTOKOLL']))).not.toMatch(/Unterlagen/);
  });

  it('vor dem Gebot: kein Schritt aktiv, Status nennt das fehlende Gebot', () => {
    const t = trackerAnsicht(mitZusage(), 'D1', WELT);
    expect(t?.phase).toBe('VERHANDLUNG');
    expect(t?.aktiv).toBe('ENTWURF');
    expect(t?.statusZeile).toBe('Du hast noch kein Gebot abgegeben.');
    expect(t?.beurkundenMoeglich).toBe(false);
  });

  it('Zusage erledigt, nach Entwurf ist die Beurkundung der aktive Schritt', () => {
    const s = bisTermin(mitZusage());
    const t = trackerAnsicht(s, 'D1', WELT);
    expect(t?.phase).toBe('TERMIN');
    expect(t?.schritte[0]?.status).toBe('ERLEDIGT');
    expect(t?.schritte[1]?.status).toBe('ERLEDIGT');
    expect(t?.aktiv).toBe('BEURKUNDUNG');
    expect(t?.beurkundenMoeglich).toBe(true);
    expect(t?.hatZusage).toBe(true);
  });

  it('Abweichung mit Grund (AK-S19-2): ohne Abweichung keine, abweichender Kaufpreis und späte Zusage mit Grund', () => {
    const s0 = bisTermin(mitZusage());
    const d = s0.deals.D1 as NonNullable<typeof s0.deals.D1>;
    const bankPreis = Object.values(s0.bank.antraege)[0]?.eingabe.objekt.kaufpreisCent as number;
    const mit = (einigungCent: number): Spielstand => ({
      ...s0,
      deals: { ...s0.deals, D1: { ...d, einigungCent: einigungCent as never } },
    });
    expect(trackerAnsicht(mit(bankPreis), 'D1', WELT)?.schritte[0]?.abweichung).toBeNull();
    const teurer = mit(bankPreis + 500_000);
    expect(trackerAnsicht(teurer, 'D1', WELT)?.schritte[0]?.abweichung).toMatch(
      /^Die Bank hat mit .+ Kaufpreis gerechnet, vereinbart sind .+\. Den Unterschied zahlst du aus eigenen Mitteln\.$/,
    );

    // Rückfrage: die Zusage kommt nach dem Nachreichen, später als die Bearbeitungsdauer der Bank.
    let r = mitAntworten({ unterlagen: ALLE.filter((u) => u !== 'EK_NACHWEIS') });
    for (const k of Object.values(r.bank.antraege))
      r = tue(r, { typ: 'unterlagenNachreichen', antragId: k.id, unterlagen: ['EK_NACHWEIS'] });
    for (let i = 0; i < 4 && Object.values(r.bank.antraege).some((k) => k.status === 'LAEUFT'); i++)
      r = monatsSchritt(r, WELT);
    const k = entscheidungAnsicht(r, 'D1').karten.find((x) => x.annehmen);
    if (!k?.annehmen) throw new Error('keine Zusage nach dem Nachreichen');
    const t = trackerAnsicht(tue(r, k.annehmen.daten), 'D1', WELT);
    expect(t?.schritte[0]?.abweichung).toMatch(/weil die Bank Unterlagen nachgefordert hat\.$/);
  });

  it('parallele Käufe: offene Zahlungen eines anderen Kaufs binden Geld für Höchstpreis und Liquidität', () => {
    const s = bisTermin(mitZusage());
    expect(gebundenInAnderenKaeufen(s, 'D1', WELT)).toBe(0);
    const gebunden = gebundenInAnderenKaeufen(s, null, WELT);
    const t = trackerAnsicht(s, 'D1', WELT);
    const offen = (t?.zahlungen ?? []).reduce((n, z) => n + z.betragCent, 0);
    // Für einen zweiten Kauf ist so viel gebunden, wie D1 nach seinem Darlehen noch aus eigenem Geld zahlt.
    expect(gebunden).toBe(Math.max(0, -offen));
    expect(gebunden).toBeGreaterThan(0);
  });

  it('ohne Zusage ist der erste Schritt blockiert und die Warnung steht in den Risiken', () => {
    const s = bisTermin(mitAntworten());
    const t = trackerAnsicht(s, 'D1', WELT);
    expect(t?.schritte[0]?.status).toBe('BLOCKIERT');
    expect(t?.schritte[0]?.stand).toContain('Ohne Zusage riskierst du');
    expect(t?.risiken.join(' ')).toContain('Ohne Finanzierungszusage');
  });

  it('Zahlungsplan: Nebenkosten, Kaufpreis und Darlehen als Bandbreite, Liquidität danach', () => {
    const t = trackerAnsicht(bisTermin(mitZusage()), 'D1', WELT);
    const ids = t?.zahlungen.map((z) => z.id) ?? [];
    expect(ids).toContain('KAUFPREIS');
    expect(ids).toContain('DARLEHEN');
    expect(ids).toContain('GREST');
    const kauf = t?.zahlungen.find((z) => z.id === 'KAUFPREIS');
    expect(kauf?.betragCent).toBeLessThan(0);
    expect(t?.zahlungen.find((z) => z.id === 'DARLEHEN')?.betragCent).toBeGreaterThan(0);
    expect(t?.liquiditaetDanachCent).not.toBeNull();
  });

  it('Liquidität unter der Reserve: Warnung vor der Beurkundung (AK-S19-4)', () => {
    const s0 = bisTermin(mitZusage());
    const arm: Spielstand = { ...s0, konten: { ...s0.konten, giroCent: 100_000 } };
    const t = trackerAnsicht(arm, 'D1', WELT);
    expect(t?.unterReserve).toBe(true);
    expect(t?.risiken.join(' ')).toContain('Monate Lebenshaltung');
  });

  it('nach dem Beurkunden: Zurücktreten nicht mehr möglich, mit Begründung', () => {
    const s = tue(bisTermin(mitZusage()), { typ: 'beurkunden', dealId: 'D1' });
    const t = trackerAnsicht(s, 'D1', WELT);
    expect(t?.phase).toBe('BEURKUNDET');
    expect(t?.abbrechenMoeglich).toBe(false);
    expect(t?.abbrechenGrund).toContain('Zurücktreten geht nicht mehr');
    expect(t?.schritte.find((x) => x.id === 'BEURKUNDUNG')?.status).toBe('ERLEDIGT');
    expect(t?.miete).toContain('Miete und Kosten gehören dir');
  });

  it('Wegfall des Kaufs: Schritte entfallen, kein Zahlungsplan', () => {
    const s = tue(mitZusage(), { typ: 'dealAbbrechen', dealId: 'D1' });
    const t = trackerAnsicht(s, 'D1', WELT);
    expect(t?.phase).toBe('ABGEBROCHEN');
    expect(t?.statusZeile).toBe('Du hast den Kauf abgebrochen.');
    expect(t?.zahlungen).toEqual([]);
    expect(t?.aktiv).toBeNull();
  });

  it('keine Gedankenstriche und keine Mittelpunkte in den Texten', () => {
    const t = trackerAnsicht(bisTermin(mitZusage()), 'D1', WELT);
    const alle = JSON.stringify(t);
    expect(alle).not.toMatch(/[–—]| · /);
  });
});

describe('bandText', () => {
  it('ein Monat, gleiches Jahr, über den Jahreswechsel', () => {
    const m = (jahr: number, monat: number) => monthIndex(jahr, monat);
    expect(bandText(m(2027, 2), m(2027, 2))).toBe('Februar 2027');
    expect(bandText(m(2027, 2), m(2027, 3))).toBe('Februar bis März 2027');
    expect(bandText(m(2026, 12), m(2027, 2))).toBe('Dezember 2026 bis Februar 2027');
  });
});

describe('kaeufeAnsicht', () => {
  it('laufende Käufe zuerst, beendete danach', () => {
    const s = mitZusage();
    const z = kaeufeAnsicht(s, WELT);
    expect(z).toHaveLength(1);
    expect(z[0]?.naechster).toBe('Gebot abgeben');
    expect(z[0]?.zahlungsText).toBe('Noch kein Preis vereinbart');
    expect(kaeufeAnsicht(tue(s, { typ: 'dealAbbrechen', dealId: 'D1' }), WELT)[0]?.beendet).toBe(true);
  });
});

describe('beurkundungsPruefung', () => {
  it('Zusammenfassung mit Kaufpreis und Eigenanteil, Knopf mit Betrag', () => {
    const p = beurkundungsPruefung(bisTermin(mitZusage()), 'D1', WELT);
    expect(p?.aktionText).toMatch(/^Kaufvertrag über .+\s€ beurkunden$/);
    expect(p?.zusammenfassung.some((z) => z.startsWith('Eigenanteil'))).toBe(true);
    expect(p?.zusammenfassung[0]).toMatch(/^Kaufpreis:/);
  });

  it('ohne Zusage steht der Punkt bei den offenen Punkten', () => {
    const p = beurkundungsPruefung(bisTermin(mitAntworten()), 'D1', WELT);
    expect(p?.offenePunkte.join(' ')).toContain('Finanzierungszusage');
  });
});
