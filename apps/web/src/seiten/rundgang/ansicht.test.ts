import { type Blick, type RundgangWissen, STELLEN, sichtAus, type Wissensstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { anzeigeFuer } from '../expose/ansicht.ts';
import { ergebnisZeilen, gruppen, mentorFrage, mitArbeiten, zaehler } from './ansicht.ts';

const expose = { flaecheM2x100: 6400, istMieteCent: 82000 as never, baujahr: 1978, textBausteine: [] };
const ruhig: Blick = { stufe: 'UNAUFFAELLIG', variante: 0 };
const sicht = (r: Partial<RundgangWissen>, objektart: 'ETW' | 'MFH' = 'ETW') => {
  const s = sichtAus({ selbst: true, gesehen: {}, angestrichen: [], ...r }, { objektart, expose });
  if (!s) throw new Error('Rundgang fehlt');
  return s;
};
const alle = Object.fromEntries(STELLEN.map((s) => [s, ruhig]));
const fertigB = [
  { art: 'BESICHTIGUNG', beauftragt: 1, fertig: 2, kostenCent: 0, ergebnis: 'FERTIG' },
] as never;
const unbekannt: Wissensstand = { stufe: 'UNBEKANNT' };

describe('Ansicht des Rundgangs', () => {
  it('14 Stellen in drei Stationen, der Zähler nennt nur Gesehenes', () => {
    const r = sicht({ gesehen: { BAD: ruhig } });
    expect(gruppen(r).flatMap((g) => g.stellen)).toHaveLength(14);
    expect(zaehler(r)).toBe('1 von 14 Stellen angesehen');
  });

  it('der Mentor fragt nach der teuersten offenen Stelle und schweigt, wenn alles gesehen ist', () => {
    const heizung = mentorFrage(sicht({}));
    expect(heizung).not.toBeNull();
    expect(mentorFrage(sicht({ gesehen: { HEIZUNG: ruhig } }))).not.toBe(heizung);
    expect(mentorFrage(sicht({ gesehen: alle }))).toBeNull();
  });

  it('Ungesehenes heißt nie „nichts aufgefallen“, ohne Anstrich gibt es keine Kosten', () => {
    const leer = sicht({});
    for (const z of ergebnisZeilen(leer, 'ETW'))
      expect(z).toMatchObject({ stand: 'nicht alles angesehen', kosten: null });
    expect(mitArbeiten(leer, 200_000_00)).toBeNull();
    for (const z of ergebnisZeilen(sicht({ gesehen: alle }), 'ETW'))
      expect(z.stand).toBe('nichts aufgefallen');
  });

  it('ein Anstrich ergibt eine Spanne, die auf den Preis kommt', () => {
    const r = sicht({ gesehen: { HEIZUNG: { ...ruhig, stufe: 'DEUTLICH' } }, angestrichen: ['HEIZUNG'] });
    expect(ergebnisZeilen(r, 'ETW')[0]).toMatchObject({ merkmal: 'GEWERKE', stand: 'angestrichen' });
    const [von, bis] = r.urteil.GEWERKE.spanne as [number, number];
    expect(bis).toBeGreaterThan(von);
    expect(mitArbeiten(r, 200_000_00)).toMatch(/^2\d\d\.\d{3}.* bis 2\d\d\.\d{3}/);
  });

  it('ein Gutachten ersetzt die Schätzung in Zeile und Summe', () => {
    const r = sicht({ gesehen: { BAD: { ...ruhig, stufe: 'DEUTLICH' } }, angestrichen: ['BAD'] });
    const wissen = {
      FEUCHTE: { stufe: 'GEPRUEFT', wert: 0, genauigkeitBp: 0, quelle: 'GUTACHTEN', monat: 1 } as never,
    };
    const zeile = ergebnisZeilen(r, 'ETW', wissen)[1];
    expect(zeile?.stand).toBe('angestrichen, inzwischen geprüft');
    expect(zeile?.kosten).toMatch(/^0/);
    expect(mitArbeiten(r, 200_000_00, wissen)).toMatch(/^200\.000/);
  });

  it('im Mehrfamilienhaus gibt es keine Zeile für Gemeinschaftseigentum', () => {
    expect(ergebnisZeilen(sicht({}, 'MFH'), 'MFH').map((z) => z.merkmal)).toEqual(['GEWERKE', 'FEUCHTE']);
  });

  it('das Exposé übernimmt den Eindruck, verspricht aber keine Mängelfreiheit', () => {
    const fertig = anzeigeFuer('FEUCHTE', unbekannt, expose, 1, [], sicht({ gesehen: alle }));
    expect(fertig).toMatchObject({
      art: 'unbekannt',
      text: 'bei der Besichtigung nichts aufgefallen',
      hinweis: 'Sicher klärt das erst ein Gutachter.',
    });
    const halb = anzeigeFuer('FEUCHTE', unbekannt, expose, 1, [], sicht({ gesehen: { BAD: ruhig } }));
    const offen = sicht({ offenSeit: 1 as never });
    expect(anzeigeFuer('FEUCHTE', unbekannt, expose, 1, fertigB, offen).text).toBe('Besichtigung steht an');
    expect(anzeigeFuer('WEG', unbekannt, expose, 1, fertigB).text).toBe('unbekannt');
    expect(halb.text).toBe('bei der Besichtigung nicht alles angesehen');
  });
});
