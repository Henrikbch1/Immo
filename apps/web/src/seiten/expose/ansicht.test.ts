import { type AngebotSicht, MERKMALE, type Wissensstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { anzeigeFuer, dauerText, geprueftAnzahl, papierZeilen, wissensZeilen } from './ansicht.ts';

const expose: AngebotSicht['expose'] = {
  flaecheM2x100: 6400,
  istMieteCent: 82000 as never,
  baujahr: 1978,
  textBausteine: [],
};
const t = (s: string | null) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ');

describe('anzeigeFuer', () => {
  it('unbekannt: nie leer, mit Prüfweg bis Stufe 2', () => {
    const w: Wissensstand = { stufe: 'UNBEKANNT' };
    const a = anzeigeFuer('FEUCHTE', w, expose, 1);
    expect(a).toMatchObject({ art: 'unbekannt', text: 'unbekannt' });
    expect(t(a.hinweis)).toBe('prüfen mit: Besichtigung oder Gutachter');
    expect(anzeigeFuer('FEUCHTE', w, expose, 3).hinweis).toBeNull();
  });

  it('Feuchte nach erledigter Besichtigung ohne Verdacht: kein Prüfhinweis auf die Besichtigung', () => {
    const w: Wissensstand = { stufe: 'UNBEKANNT' };
    const erledigt = [
      {
        art: 'BESICHTIGUNG' as const,
        beauftragt: 11 as never,
        fertig: 12 as never,
        kostenCent: 5000 as never,
        ergebnis: 'FERTIG' as const,
      },
    ];
    const a = anzeigeFuer('FEUCHTE', w, expose, 1, erledigt);
    expect(t(a.text)).toBe('bei der Besichtigung kein Verdacht');
    expect(a.quelle).toMatch(/^Besichtigung, /);
    expect(a.hinweis).toBe('Sicher klärt das erst ein Gutachter.');
    expect(anzeigeFuer('FEUCHTE', w, expose, 2, erledigt).hinweis).toBe(
      'Sicher klärt das erst ein Gutachter.',
    );
    expect(anzeigeFuer('FEUCHTE', w, expose, 3, erledigt).hinweis).toBeNull();
    for (const stufe of [1, 2, 3] as const) {
      expect(anzeigeFuer('FEUCHTE', w, expose, stufe, erledigt).hinweis ?? '').not.toContain('prüfen mit');
    }
    const abgebrochen = [{ ...erledigt[0], ergebnis: 'ABGEBROCHEN' as const }];
    expect(t(anzeigeFuer('FEUCHTE', w, expose, 1, abgebrochen as never).hinweis)).toBe(
      'prüfen mit: Besichtigung oder Gutachter',
    );
  });

  it('Angabe: „prüfen mit“ nennt nur Prüfschritte, die noch offen sind', () => {
    const w: Wissensstand = { stufe: 'ANGABE', quelle: 'EXPOSE', wert: 82000 };
    const fertig = (art: 'BESICHTIGUNG' | 'UNTERLAGEN') => ({
      art,
      beauftragt: 11 as never,
      fertig: 12 as never,
      kostenCent: 5000 as never,
      ergebnis: 'FERTIG' as const,
    });
    expect(t(anzeigeFuer('WEG', w, expose, 1).hinweis)).toBe(
      'noch nicht geprüft, prüfen mit: Besichtigung oder Unterlagen',
    );
    expect(t(anzeigeFuer('WEG', w, expose, 1, [fertig('BESICHTIGUNG'), fertig('UNTERLAGEN')]).hinweis)).toBe(
      'noch nicht geprüft',
    );
  });

  it('Angabe laut Exposé, Hinweis nach Hilfestufe', () => {
    const w: Wissensstand = { stufe: 'ANGABE', quelle: 'EXPOSE', wert: 6400 };
    expect(t(anzeigeFuer('WOHNFLAECHE', w, expose, 1).text)).toBe('64 m² laut Exposé');
    expect(t(anzeigeFuer('WOHNFLAECHE', w, expose, 1).hinweis)).toContain('noch nicht geprüft');
    expect(anzeigeFuer('WOHNFLAECHE', w, expose, 3).hinweis).toBeNull();
  });

  it('Spanne: zwischen … und …, geschätzt', () => {
    const w: Wissensstand = { stufe: 'SCHAETZUNG', spanne: [5800, 6200], basis: 'BESICHTIGUNG' };
    const a = anzeigeFuer('WOHNFLAECHE', w, expose, 2);
    expect(t(a.text)).toBe('zwischen 58 m² und 62 m²');
    expect(a.quelle).toBe('geschätzt');
    expect(t(a.hinweis)).toContain('im Exposé 64 m²');
  });

  it('geprüft: Quelle, Monat und Abweichung zum Exposé', () => {
    const w: Wissensstand = {
      stufe: 'GEPRUEFT',
      wert: 6120,
      genauigkeitBp: 0 as never,
      quelle: 'UNTERLAGE',
      monat: 12 as never,
    };
    const a = anzeigeFuer('WOHNFLAECHE', w, expose, 2);
    expect(t(a.text)).toBe('laut Aufmaß 61,2 m² statt 64 m² im Exposé');
    expect(a.art).toBe('geprueft');
    expect(a.quelle).toMatch(/^Unterlagen, /);
    const gleich = anzeigeFuer('WOHNFLAECHE', { ...w, wert: 6400 }, expose, 2);
    expect(t(gleich.text)).toBe('laut Aufmaß 64 m², wie im Exposé');
  });
});

describe('Zähler und Dauer', () => {
  it('zählt nur geprüfte Merkmale', () => {
    const wissen = {
      MIKROLAGE: { stufe: 'GEPRUEFT' },
      IST_MIETE: { stufe: 'ANGABE' },
      WOHNFLAECHE: { stufe: 'SCHAETZUNG' },
      GEWERKE: { stufe: 'UNBEKANNT' },
      FEUCHTE: { stufe: 'UNBEKANNT' },
      WEG: { stufe: 'AMTLICH' },
      GRUNDBUCH: { stufe: 'UNBEKANNT' },
    } as unknown as AngebotSicht['wissen'];
    expect(geprueftAnzahl({ wissen })).toEqual({ geprueft: 2, gesamt: 7 });
  });
  it('Dauer', () => {
    expect(dauerText(1, 1)).toBe('ca. 1 Monat');
    expect(dauerText(1, 2)).toBe('1 bis 2 Monate');
  });
});

describe('selbst gelesene Unterlagen (Z25)', () => {
  const wissen = Object.fromEntries(
    MERKMALE.map((m) => [m, { stufe: 'UNBEKANNT' }]),
  ) as AngebotSicht['wissen'];
  wissen.IST_MIETE = { stufe: 'ANGABE', quelle: 'EXPOSE', wert: 82000 };
  const erledigt = (['UNTERLAGEN'] as const).map((art) => ({
    art,
    beauftragt: 11 as never,
    fertig: 12 as never,
    kostenCent: 0 as never,
    ergebnis: 'FERTIG' as const,
  }));
  const zeile = (dokumente: AngebotSicht['dokumente'], merkmal: string) =>
    wissensZeilen({ wissen, expose, erledigt, ...(dokumente ? { dokumente } : {}) }, 1).find(
      (z) => z.merkmal === merkmal,
    )?.anzeige;

  it('ohne Anstrich steht nur, dass du gelesen hast; „kein Mangel“ oder „kein Verdacht“ steht nirgends', () => {
    const d: AngebotSicht['dokumente'] = {
      offen: false,
      selbst: true,
      gelesen: ['PROTOKOLL', 'MIETVERTRAG'],
    };
    expect(zeile(d, 'WEG')?.text).toBe('im Protokoll nichts angestrichen');
    expect(zeile(d, 'GRUNDBUCH')?.text).toBe('Baulastenverzeichnis nicht geöffnet');
    expect(zeile(d, 'IST_MIETE')?.hinweis).toBe('im Mietvertrag nichts angestrichen');
    expect(zeile(d, 'HAUSGELD')?.hinweis).toBe('Wirtschaftsplan nicht geöffnet');
    const alles = wissensZeilen({ wissen, expose, erledigt, dokumente: d }, 1)
      .map((z) => `${z.anzeige.text} ${z.anzeige.quelle} ${z.anzeige.hinweis}`)
      .join(' ');
    expect(alles).not.toMatch(/kein(en)? (Verdacht|Mangel)/);
  });

  it('offener Stapel: Die Zeile verweist auf die Unterlagen, Hausgeld kommt erst mit dem Abschluss dazu', () => {
    const d = { offen: true, selbst: false, gelesen: [] };
    expect(zeile(d, 'WEG')?.hinweis).toBe('die Unterlagen liegen bereit');
    expect(zeile(d, 'HAUSGELD')).toBeUndefined();
    expect(zeile(undefined, 'HAUSGELD')).toBeUndefined();
  });

  it('Angestrichenes Hausgeld, Rücklage und Mieterhöhung stehen mit ihrer Quelle da', () => {
    const z = papierZeilen({
      dokumente: { offen: false, selbst: true, gelesen: ['WIRTSCHAFTSPLAN'] },
      hausgeld: { gesamtCent: 27700 as never, eigenCent: 11200 as never },
      ruecklageAnteilCent: 184000 as never,
      letzteErhoehung: { monat: 24300 as never, naechsteAb: 24315 as never },
    });
    expect(z.map((x) => x.merkmal)).toEqual(['HAUSGELD', 'RUECKLAGE', 'ERHOEHUNG']);
    expect(t(z[0]?.anzeige.text ?? '')).toBe('277,00 €, davon 112,00 € bei dir');
    expect(z.every((x) => x.anzeige.art === 'geprueft' && x.anzeige.quelle)).toBe(true);
  });
});
