import {
  aktiveAngebotIds,
  anwenden,
  type BefehlDaten,
  befehl,
  bucheSofort,
  cents,
  neuesSpiel,
  type Spielstand,
  weiter,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../../spiel/welt.ts';
import {
  anfrageAnsicht,
  anfrageSucheAus,
  formularSchema,
  monateText,
  standardFormular,
  UNTERLAGEN_TEXT,
  wunschAusFormular,
} from './ansicht.ts';

const SEED = '00112233445566778899aabbccddeeff';
const WELT = weltDerApp();

function mitKauf(): Spielstand {
  let s = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
  for (let i = 0; i < 2; i++) s = weiter(s, { typ: 'MONAT' }, WELT).stand;
  s = bucheSofort(s, { art: 'START', betragCent: 200_000_00 });
  const region = Object.keys(s.regionen)[0] as string;
  const id = aktiveAngebotIds(s, region)[0] as string;
  const daten: BefehlDaten = { typ: 'dealStarten', angebotId: id };
  return anwenden(s, befehl(s, daten), WELT);
}

const ALLE_PERSOENLICH = [
  'SELBSTAUSKUNFT',
  'GEHALTSNACHWEISE',
  'ARBEITSVERTRAG',
  'STEUERBESCHEIDE',
  'KONTOAUSZUEGE',
  'EK_NACHWEIS',
] as const;

describe('Suchparameter und Prüfung', () => {
  it('Deep-Link: nur gültiger Kauf und Schritt 1 bis 4', () => {
    expect(anfrageSucheAus({ deal: 'D1', schritt: '2' })).toEqual({ deal: 'D1', schritt: 2 });
    expect(anfrageSucheAus({ deal: 'x', schritt: '9' })).toEqual({});
  });

  it('Fehlertexte stehen am Feld und sagen, was zu tun ist', () => {
    const r = formularSchema.safeParse({ darlehen: 'abc', zinsbindung: '7', tilgung: '15' });
    expect(r.success).toBe(false);
    const felder = r.success ? [] : r.error.issues.map((i) => String(i.path[0]));
    expect(felder).toEqual(expect.arrayContaining(['darlehen', 'zinsbindung', 'tilgung']));
    expect(wunschAusFormular({ darlehen: '150.000', zinsbindung: '10', tilgung: '2' })).toEqual({
      darlehenCent: 15_000_000,
      zinsbindungJahre: 10,
      anfTilgungBp: 200,
    });
    expect(wunschAusFormular({ darlehen: '0', zinsbindung: '10', tilgung: '2' })).toBeNull();
  });
});

describe('anfrageAnsicht', () => {
  it('Vorbelegung: Darlehen unter dem Kaufpreis, 10 Jahre, 2 % Tilgung', () => {
    const s = mitKauf();
    const f = standardFormular(s, 'D1');
    const w = wunschAusFormular(f);
    const preis = s.angebote[s.deals.D1?.angebotId as string]?.preisCent as number;
    expect(w?.darlehenCent).toBeGreaterThan(0);
    expect(w?.darlehenCent).toBeLessThan(preis);
    expect(f.zinsbindung).toBe('10');
  });

  it('Sollzins ungefähr: Spanne über die Banken, längere Bindung kostet mehr, Rate aus Zins und Tilgung', () => {
    const s = mitKauf();
    const f = standardFormular(s, 'D1');
    const z10 = anfrageAnsicht(s, 'D1', f, ALLE_PERSOENLICH, ['B1'], WELT).eckdaten.zins;
    const z20 = anfrageAnsicht(s, 'D1', { ...f, zinsbindung: '20' }, ALLE_PERSOENLICH, ['B1'], WELT).eckdaten
      .zins;
    expect(z10).not.toBeNull();
    expect(z10?.vonBp).toBeGreaterThan(0);
    expect(z10?.bisBp).toBeGreaterThanOrEqual(z10?.vonBp ?? 0);
    expect(z20?.vonBp).toBeGreaterThan(z10?.vonBp ?? 0);
    const w = wunschAusFormular(f);
    const rate = Math.round(
      ((w?.darlehenCent ?? 0) * ((z10?.vonBp ?? 0) + (w?.anfTilgungBp ?? 0))) / 120_000,
    );
    expect(z10?.rateVonCent).toBe(rate);
  });

  it('Haushaltsrechnung zweispaltig: vier Zeilen, die Bank rechnet strenger (Überschuss nie höher)', () => {
    const s = mitKauf();
    const a = anfrageAnsicht(s, 'D1', standardFormular(s, 'D1'), ALLE_PERSOENLICH, ['B1'], WELT);
    expect(a.haushalt.map((z) => z.zeile)).toEqual(['Einnahmen', 'Ausgaben', 'Kapitaldienst', 'Überschuss']);
    const ueber = a.haushalt[3];
    expect(ueber?.bank.wert).toBeLessThanOrEqual(ueber?.deine.wert ?? 0);
    // Jede Zeile lässt sich erklären: Herleitung vorhanden, Schlüssel in der Erklärung auffindbar.
    for (const z of a.haushalt) {
      expect(z.bank.herleitung.length).toBeGreaterThan(0);
      expect(a.erklaerung.bank[z.bank.schluessel]).toBeDefined();
      expect(a.erklaerung.deine[z.deine.schluessel]).toBeDefined();
    }
    expect(a.eckdaten.beleihungsauslauf?.einheit).toBe('BP');
  });

  it('Unterlagen: persönliche abhakbar, Objektunterlagen aus dem Wissen, Fehlendes ist Rückfrage und keine Sperre', () => {
    const s = mitKauf();
    const f = standardFormular(s, 'D1');
    const ohne = anfrageAnsicht(s, 'D1', f, ALLE_PERSOENLICH.slice(1), ['B1'], WELT);
    expect(ohne.unterlagen.find((u) => u.id === 'SELBSTAUSKUNFT')?.status).toBe('FEHLT');
    expect(ohne.unterlagen.find((u) => u.id === 'EXPOSE')?.status).toBe('VORHANDEN');
    expect(ohne.unterlagen.find((u) => u.id === 'GRUNDBUCHAUSZUG')?.status).toBe('FEHLT');
    expect(ohne.haushalt.length).toBe(4);
    // Was die Liste als vorhanden zeigt, geht auch an die Bank: sonst fragt sie nach Unterlagen, die du hast.
    expect(ohne.vorhanden).toContain('EXPOSE');
    expect(ohne.vorhanden).not.toContain('SELBSTAUSKUNFT');
    expect(ohne.vorhanden).not.toContain('GRUNDBUCHAUSZUG');
    for (const u of ohne.unterlagen) expect(UNTERLAGEN_TEXT[u.id]).toBeTruthy();
  });

  it('Banken mit Profil-Hinweisen und Antwortfenster', () => {
    const s = mitKauf();
    const a = anfrageAnsicht(s, 'D1', standardFormular(s, 'D1'), ALLE_PERSOENLICH, ['B1', 'B3'], WELT);
    expect(a.banken.map((b) => b.id)).toEqual(['B1', 'B2', 'B3']);
    for (const b of a.banken) {
      expect(b.profilHinweise.length).toBeGreaterThan(0);
      expect(b.antwortZwischen[0]).toBeGreaterThan(s.uhr.monat - 1);
      expect(b.antwortZwischen[1]).toBeGreaterThanOrEqual(b.antwortZwischen[0]);
    }
    expect(a.antwortZwischen[0]).toBeLessThanOrEqual(a.antwortZwischen[1]);
  });

  it('INV-09: zwei Stände, die sich nur in der Wahrheit des Angebots unterscheiden, ergeben dieselbe Ansicht', () => {
    const s = mitKauf();
    const id = s.deals.D1?.angebotId as string;
    const a = s.angebote[id];
    if (!a) throw new Error('Angebot fehlt');
    const t: Spielstand = {
      ...s,
      angebote: {
        ...s.angebote,
        [id]: { ...a, wahr: { ...a.wahr, istMieteCent: cents(a.wahr.istMieteCent + 12_345) } },
      },
    };
    const f = standardFormular(s, 'D1');
    const x = anfrageAnsicht(s, 'D1', f, ALLE_PERSOENLICH, ['B1'], WELT);
    const y = anfrageAnsicht(t, 'D1', f, ALLE_PERSOENLICH, ['B1'], WELT);
    expect(y).toEqual(x);
  });
});

describe('Zeitbedarf der Unterlagen', () => {
  it('nennt den Zeitbedarf in Worten mit geschütztem Leerzeichen', () => {
    expect(monateText(1)).toBe('1\u00a0Monat');
    expect(monateText(1, 2)).toBe('1 bis 2\u00a0Monate');
  });

  it('fehlende Unterlagen nennen, wie lange es dauert', () => {
    const s = mitKauf();
    const a = anfrageAnsicht(s, 'D1', standardFormular(s, 'D1'), [], ['B1'], WELT);
    const fehlend = a.unterlagen.filter((u) => u.status === 'FEHLT');
    expect(fehlend.length).toBeGreaterThan(0);
    for (const u of fehlend) expect(u.hinweis).toMatch(/\d(\u00a0| bis \d\u00a0)Monat/);
  });
});
