import { type AngebotSicht, cents, monthIndex, PLATTFORMEN } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import {
  aufPlattform,
  filtere,
  type MarktZeile,
  marktSucheAus,
  mitAbstand,
  sortiere,
  zeileAus,
} from './ansicht.ts';
import { deutung, inserateAnsicht, orteText } from './plattformen.ts';
import { PLATTFORM_WERTE } from './suche.ts';
import { median, vergleiche } from './vergleichspreis.ts';

const NOV = monthIndex(2026, 11);
const MAI = monthIndex(2027, 5);

function sicht(teil: Partial<AngebotSicht> = {}): AngebotSicht {
  return {
    id: 'A-R03-1-1',
    regionId: 'R03',
    objektart: 'ETW',
    kanal: 'PORTAL',
    eingestellt: NOV,
    preisCent: cents(18_000_000),
    preisschritt: 1,
    preisverlauf: {
      staende: [
        { ab: NOV, preisCent: cents(20_000_000) },
        { ab: MAI, preisCent: cents(18_000_000) },
      ],
      vollstaendig: true,
    },
    strasse: 'Lindenstraße',
    inserate: [
      { plattform: 'KLINGELSCHILD', seit: NOV, preisCent: cents(18_000_000) },
      { plattform: 'SCHWARZES_BRETT', seit: MAI, preisCent: cents(20_000_000) },
    ],
    expose: { flaecheM2x100: 6_000, istMieteCent: cents(60_000), baujahr: 1974, textBausteine: [] },
    wissen: {} as AngebotSicht['wissen'],
    alterMonate: 6,
    status: 'AKTIV',
    laufend: [],
    erledigt: [],
    befunde: {},
    befundBauteile: {},
    rundgang: null,
    einbauJahre: {},
    ...teil,
  };
}
const zeile = (teil: Partial<AngebotSicht> = {}) => zeileAus(sicht(teil), { name: 'Hannover', land: 'NDS' });

describe('Inserate im Exposé', () => {
  it('nennt den echten Beginn, die Senkung und was an einem Inserat nicht stimmt', () => {
    const a = inserateAnsicht(sicht());
    expect(a.satz).toMatch(
      /^Seit November 2026 am Markt, auf 2 Plattformen\. Der Preis fiel einmal, um 10,0\s%\.$/,
    );
    expect(a.inserate.map((i) => i.hinweise)).toEqual([
      [],
      ['gelöscht und neu eingestellt', 'zeigt noch den alten Preis'],
    ]);
    expect(a.preise.map((p) => p.aenderungBp)).toEqual([null, -1_000]);
    expect(a.luecke).toBeNull();
  });

  it('ohne Inserat, ohne Senkung und mit altem Spielstand', () => {
    const still = inserateAnsicht(
      sicht({
        kanal: 'OFFMARKET',
        inserate: [],
        preisschritt: 0,
        preisverlauf: { staende: [{ ab: NOV, preisCent: cents(18_000_000) }], vollstaendig: true },
      }),
    );
    expect(still.satz).toBe(
      'Seit November 2026 am Markt, nirgends öffentlich inseriert. Der Preis ist seitdem gleich.',
    );
    expect(still.preise).toEqual([]);
    const alt = inserateAnsicht(
      sicht({
        preisschritt: 2,
        preisverlauf: { staende: [{ ab: NOV, preisCent: cents(18_000_000) }], vollstaendig: false },
      }),
    );
    expect(alt.satz).toContain('Der Preis fiel zweimal.');
    expect(alt.luecke).not.toBeNull();
    // Eine weitere Senkung nach dem Update: Der erste gespeicherte Preis ist nicht der erste, also keine Summe und keine Tabelle.
    const spaeter = inserateAnsicht(
      sicht({ preisschritt: 2, preisverlauf: { ...sicht().preisverlauf, vollstaendig: false } }),
    );
    expect(spaeter.satz).toMatch(/Der Preis fiel zweimal\.$/);
    expect(spaeter.preise).toEqual([]);
  });

  it('deutet nur, wenn es etwas zu deuten gibt', () => {
    expect(deutung({ alterMonate: 1, preisschritt: 0, inserate: sicht().inserate }, false)).toBeNull();
    expect(deutung({ alterMonate: 4, preisschritt: 0, inserate: sicht().inserate }, true)).toContain(
      'frisch',
    );
    expect(deutung({ alterMonate: 4, preisschritt: 0, inserate: [] }, false)).toBeNull();
  });

  it('keine Gedankenstriche, keine Mittelpunkte', () => {
    expect(JSON.stringify(inserateAnsicht(sicht()))).not.toMatch(/[–—]| · /);
  });
});

describe('Marktzeile auf einer Plattform', () => {
  it('trägt deren Datum und Preis, die Kennzahlen folgen dem Preis', () => {
    const z = zeile();
    expect(z.senkungBp).toBe(1_000);
    expect(orteText(z)).toBe('Klingelschild, Schwarzes Brett');
    const dort = aufPlattform(z, 'SCHWARZES_BRETT') as MarktZeile;
    expect(dort.alterMonate).toBe(0);
    expect(dort.preisCent).toBe(20_000_000);
    expect(dort.preisJeM2Cent).toBe(333_333);
    expect(dort.bruttorenditeBp).toBe(360);
    expect(orteText(dort)).toBe('Stand auf Schwarzes Brett');
    expect(aufPlattform(z, 'MAKLERSEITE')).toBeNull();
  });

  it('Falle: „Nur neue“ findet das neu eingestellte Inserat auf seiner Plattform, im ganzen Markt nicht', () => {
    expect(filtere([zeile()], { nurNeu: true })).toHaveLength(0);
    expect(filtere([zeile()], { nurNeu: true, plattform: 'SCHWARZES_BRETT' })).toHaveLength(1);
  });

  it('Filter Preis gesenkt, lange am Markt, Mindestrendite', () => {
    const neu = zeile({ id: 'b', alterMonate: 0, preisschritt: 0 });
    expect(filtere([zeile(), neu], { gesenkt: true }).map((z) => z.id)).toEqual(['A-R03-1-1']);
    expect(filtere([zeile(), neu], { lange: true }).map((z) => z.id)).toEqual(['A-R03-1-1']);
    expect(filtere([zeile()], { renditeMin: 400 })).toHaveLength(1);
    expect(filtere([zeile()], { renditeMin: 500 })).toHaveLength(0);
  });

  it('Suche liest die neuen Angaben tolerant und kennt alle Plattformen des Kerns', () => {
    expect([...PLATTFORM_WERTE]).toEqual([...PLATTFORMEN]);
    expect(
      marktSucheAus({ plattform: 'KLINGELSCHILD', gesenkt: 'true', lange: true, renditeMin: '500' }),
    ).toEqual({ plattform: 'KLINGELSCHILD', gesenkt: true, lange: true, renditeMin: 500 });
    expect(marktSucheAus({ plattform: 'X', gesenkt: 'ja', renditeMin: 123 })).toEqual({});
  });
});

describe('Preis im Vergleich', () => {
  const markt = (n: number, art: 'ETW' | 'MFH' = 'ETW') =>
    Array.from({ length: n }, (_, i) =>
      zeile({ id: `v${i}`, objektart: art, preisCent: cents(20_000_000 + i * 1_000_000) }),
    );

  it('Median gerade und ungerade', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBe(0);
  });

  it('vergleicht mit ähnlich großen, das eigene zählt nicht mit', () => {
    const v = vergleiche(zeile(), [zeile(), ...markt(5)]);
    expect(v?.umfang).toBe('AEHNLICH');
    expect(v?.andere).toHaveLength(5);
    expect(v?.medianJeM2Cent).toBe(366_667);
    expect(v?.abstandBp).toBe(-1_818);
  });

  it('unter fünf Vergleichen kein Urteil; fehlen ähnlich große, zählen alle derselben Art', () => {
    expect(vergleiche(zeile(), markt(4))).toBeNull();
    expect(vergleiche(zeile(), markt(9, 'MFH'))).toBeNull();
    const gross = markt(6).map((z) => ({ ...z, flaecheM2: 120 }));
    expect(vergleiche(zeile(), gross)?.umfang).toBe('REGION');
  });

  it('sortiert nach Abstand, Angebote ohne Vergleich ans Ende', () => {
    const alle = mitAbstand([...markt(6), zeile({ id: 'einzeln', regionId: 'R09' })]);
    const ids = sortiere(alle, 'abstand').map((z) => z.id);
    expect(ids[0]).toBe('v0');
    expect(ids.at(-1)).toBe('einzeln');
  });
});
