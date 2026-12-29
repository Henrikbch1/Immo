import {
  type AngebotSicht,
  bp,
  cents,
  MERKMALE,
  type Merkmal,
  monthIndex,
  type RegionStatisch,
  type Wissensstand,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { BEISPIEL_EINGABE, kalkulatorAnsicht } from './ansicht.ts';
import { vorbelegungAusSicht } from './vorbelegung.ts';

const WERT = { wert: 1, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' } as const;
const region = (land: RegionStatisch['land']): RegionStatisch => ({
  id: 'R01',
  ars: '04011',
  name: 'Teststadt',
  land,
  lageklasse: 'B',
  etwPreisCentJeM2: WERT,
  mieteCentJeM2: WERT,
});

function sicht(wissen: Partial<Record<Merkmal, Wissensstand>> = {}): AngebotSicht {
  const expose = { flaecheM2x100: 6_500, istMieteCent: cents(700_00), baujahr: 1985, textBausteine: [] };
  const alle = {} as Record<Merkmal, Wissensstand>;
  for (const m of MERKMALE) alle[m] = { stufe: 'UNBEKANNT' };
  alle.WOHNFLAECHE = { stufe: 'ANGABE', quelle: 'EXPOSE', wert: expose.flaecheM2x100 };
  alle.IST_MIETE = { stufe: 'ANGABE', quelle: 'EXPOSE', wert: expose.istMieteCent };
  return {
    id: 'A-R01-1-1',
    regionId: 'R01',
    objektart: 'ETW',
    kanal: 'PORTAL',
    eingestellt: monthIndex(2026, 11),
    preisCent: cents(200_000_00),
    preisschritt: 1,
    expose,
    wissen: { ...alle, ...wissen },
    alterMonate: 0,
    status: 'AKTIV',
    laufend: [],
    erledigt: [],
    befunde: {},
  } as unknown as AngebotSicht;
}

const MAERZ_2027 = monthIndex(2027, 3);
const norm = (t: string | undefined) => (t ?? '').replace(/[\u00a0\u202f]/g, ' ');

describe('vorbelegungAusSicht', () => {
  const tabelle: {
    name: string;
    wissen: Partial<Record<Merkmal, Wissensstand>>;
    land: RegionStatisch['land'];
    erwartet: { flaeche: string; miete: string; land: string };
    herkunft: { flaeche: string; miete: string };
  }[] = [
    {
      name: 'Exposé-Angaben',
      wissen: {},
      land: 'NRW',
      erwartet: { flaeche: '65', miete: '700', land: 'NW' },
      herkunft: { flaeche: 'aus Exposé', miete: 'aus Exposé' },
    },
    {
      name: 'Spanne aus Besichtigung: Mitte',
      wissen: {
        WOHNFLAECHE: { stufe: 'SCHAETZUNG', spanne: [6_000, 7_000], basis: 'BESICHTIGUNG' },
        IST_MIETE: { stufe: 'SCHAETZUNG', spanne: [cents(600_00), cents(800_00)], basis: 'BESICHTIGUNG' },
      },
      land: 'NDS',
      erwartet: { flaeche: '65', miete: '700', land: 'NI' },
      herkunft: {
        flaeche: 'Spanne aus Besichtigung, Mitte (60 m² bis 70 m²)',
        miete: 'Spanne aus Besichtigung, Mitte (600 € bis 800 €)',
      },
    },
    {
      name: 'geprüft aus Unterlagen schlägt Exposé',
      wissen: {
        WOHNFLAECHE: {
          stufe: 'GEPRUEFT',
          wert: 6_200,
          genauigkeitBp: bp(100),
          quelle: 'UNTERLAGE',
          monat: MAERZ_2027,
        },
        IST_MIETE: {
          stufe: 'GEPRUEFT',
          wert: cents(650_00),
          genauigkeitBp: bp(100),
          quelle: 'UNTERLAGE',
          monat: MAERZ_2027,
        },
      },
      land: 'HB',
      erwartet: { flaeche: '62', miete: '650', land: 'HB' },
      herkunft: { flaeche: 'geprüft, Unterlagen 03/2027', miete: 'geprüft, Unterlagen 03/2027' },
    },
  ];

  it.each(tabelle)('$name', ({ wissen, land, erwartet, herkunft }) => {
    const v = vorbelegungAusSicht(sicht(wissen), region(land));
    expect(v.eingabe.kaufpreis).toBe('200.000');
    expect(v.eingabe.flaeche).toBe(erwartet.flaeche);
    expect(v.eingabe.miete).toBe(erwartet.miete);
    expect(v.eingabe.land).toBe(erwartet.land);
    expect(v.eingabe.baujahr).toBe('1985');
    expect(norm(v.herkunft.flaeche)).toBe(herkunft.flaeche);
    expect(norm(v.herkunft.miete)).toBe(herkunft.miete);
    expect(v.herkunft.kaufpreis).toBe('Angebotspreis');
    expect(v.herkunft.baujahr).toBe('aus Exposé');
  });

  it('Provision nur bei Maklerangeboten: Wohnung halb, Haus ganz, privat keine', () => {
    const satz = (teil: Partial<AngebotSicht>) => {
      const e = vorbelegungAusSicht({ ...sicht(), ...teil } as AngebotSicht, undefined).eingabe;
      return e.mitMakler ? e.maklerSatz : null;
    };
    expect(satz({})).toBeNull();
    expect(satz({ kanal: 'OFFMARKET' })).toBeNull();
    expect(satz({ kanal: 'MAKLER' })).toBe('3,57');
    expect(satz({ kanal: 'MAKLER', objektart: 'MFH' })).toBe('5,95');
  });

  it('Hausgeld folgt der Fläche: doppelt so groß, doppelt so teuer', () => {
    const h = (x100: number) =>
      vorbelegungAusSicht(
        sicht({ WOHNFLAECHE: { stufe: 'ANGABE', quelle: 'EXPOSE', wert: x100 } }),
        undefined,
      ).eingabe;
    expect(h(5_000).hausgeld).toBe('200');
    expect(h(10_000).hausgeld).toBe('400');
    expect(Number(h(10_000).nichtUmlagefaehig)).toBe(2 * Number(h(5_000).nichtUmlagefaehig));
  });

  it('eigene Annahme über dem Richtwert: Das Hausgeld steigt mit, die Rechnung bleibt gültig', () => {
    const e = vorbelegungAusSicht(sicht(), undefined, { nichtUmlagefJeM2Cent: cents(450) }).eingabe;
    expect(e.hausgeld).toBe(e.nichtUmlagefaehig);
    expect(kalkulatorAnsicht(e).ergebnis).not.toBeNull();
    const klein = vorbelegungAusSicht(sicht(), undefined, { nichtUmlagefJeM2Cent: cents(200) }).eingabe;
    expect(klein.hausgeld).toBe(vorbelegungAusSicht(sicht(), undefined).eingabe.hausgeld);
  });

  it('Hausgeld, Eigenkapital, Zins und Tilgung sind Annahmen (das Exposé nennt kein Hausgeld)', () => {
    const v = vorbelegungAusSicht(sicht(), undefined);
    expect(v.eingabe.zins).toBe(BEISPIEL_EINGABE.zins);
    expect(v.eingabe.tilgung).toBe(BEISPIEL_EINGABE.tilgung);
    expect(v.herkunft.hausgeld).toContain('Richtwert');
    expect(v.herkunft.nichtUmlagefaehig).toContain('Richtwert');
    expect(v.herkunft.eigenkapital).toBe('Annahme');
    expect(v.herkunft.land).toBe('Annahme');
  });

  it('Gelesenes Hausgeld ersetzt die Annahme und nennt das Dokument (Z25)', () => {
    const hausgeld = { gesamtCent: cents(277_00), eigenCent: cents(112_00) };
    const v = vorbelegungAusSicht({ ...sicht(), hausgeld }, undefined);
    expect(v.eingabe.hausgeld).toBe('277');
    expect(v.eingabe.nichtUmlagefaehig).toBe('112');
    expect(v.herkunft.hausgeld).toBe('laut Wirtschaftsplan');
    const haus = vorbelegungAusSicht({ ...sicht(), objektart: 'MFH', hausgeld }, undefined);
    expect(haus.herkunft.nichtUmlagefaehig).toBe('laut Kostenaufstellung');
  });
});
