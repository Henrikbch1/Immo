import { beforeAll, describe, expect, it } from 'vitest';
import { sichtSpieler } from '../bewertung/sichten.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { regionStatisch } from '../welt/typen.ts';
import { geschlosseneAkte } from './akte.ts';
import { gehoertZu } from './zerlegung.ts';

const welt = weltMit(MPB_GILT);

function verkaufe(start: Spielstand, kanal: 'MAKLER' | 'PRIVAT'): Spielstand {
  const wert = sichtSpieler(start, regionStatisch(welt, 'R01'), 'O1')?.mitteCent ?? 0;
  let s = tue(start, welt, { typ: 'verkaufStarten', objektId: 'O1', kanal, listenpreisCent: wert });
  for (let i = 0; i < 36 && !s.verkauf.vollzogen.O1; i++) {
    const v = s.verkauf.vorgaenge.V1;
    const g = v?.status === 'VERMARKTUNG' ? v.gebote.find((x) => x.status === 'OFFEN') : undefined;
    if (g) s = tue(s, welt, { typ: 'angebotAnnehmen', vorgangId: 'V1', geboteId: g.id });
    s = monate(s, welt, 1);
  }
  if (!s.verkauf.vollzogen.O1) throw new Error('nicht verkauft');
  return s;
}

describe('Geschlossene Akte (Z27 T5)', () => {
  let vorher: Spielstand;
  let nachher: Spielstand;
  beforeAll(() => {
    vorher = standMitDarlehen(welt, 24);
    nachher = verkaufe(vorher, 'MAKLER');
  });

  it('gibt es erst nach dem Vollzug', () => {
    expect(geschlosseneAkte(vorher, 'O1')).toBeNull();
    expect(geschlosseneAkte(nachher, 'O9')).toBeNull();
    expect(geschlosseneAkte(nachher, 'O1')?.verkaufspreisCent).toBe(
      nachher.verkauf.vollzogen.O1?.wasserfall.preisCent,
    );
  });

  for (const kanal of ['MAKLER', 'PRIVAT'] as const)
    it(`Gewinn ist die Summe aller Buchungen des Objekts, auf den Cent (${kanal})`, () => {
      const s = verkaufe(vorher, kanal);
      const v = s.verkauf.vollzogen.O1;
      const akte = geschlosseneAkte(s, 'O1');
      if (!v || !akte) throw new Error('Akte fehlt');
      const gehoert = gehoertZu(v.objekt);
      // Das Test-Objekt entsteht ohne Kaufbuchung und mit fertigem Darlehen; beides fehlt im Journal und kommt hier dazu.
      const gebucht = s.journal.filter(gehoert);
      const summe = gebucht.reduce((n, b) => n + b.betragCent, 0);
      const kaufGebucht = gebucht.some((b) => b.art === 'KAUFPREIS');
      const auszahlung = gebucht
        .filter((b) => b.art === 'DARLEHEN_AUSZAHLUNG')
        .reduce((n, b) => n + b.betragCent, 0);
      const getilgt = gebucht.filter((b) => b.art === 'TILGUNG').reduce((n, b) => n - b.betragCent, 0);
      expect(akte.gewinnCent).toBe(summe - (kaufGebucht ? 0 : akte.einstandCent) - auszahlung + getilgt);
      const teil = Object.fromEntries(akte.teile.map((t) => [t.teil, t.cent]));
      const w = v.wasserfall;
      expect(teil.VERKAUF).toBe(-(w.maklerCent + w.inseratCent + w.notarLoeschungCent + w.vfeCent));
      expect(teil.STEUER).toBe(w.steuerCent === 0 ? 0 : -w.steuerCent);
      expect(teil.PREIS).toBe(w.preisCent - akte.einstandCent);
      expect(teil.MIETE).toBeGreaterThan(0);
    });

  it('nennt verdeckte Mängel erst jetzt, und wie sich der Markt seither bewegt', () => {
    const o = nachher.verkauf.vollzogen.O1;
    if (!o) throw new Error('fehlt');
    const mangel = { code: 'FEUCHTE_KELLER', kostenCent: 800_000, status: 'VERDECKT' };
    const mitMangel = {
      ...nachher,
      verkauf: {
        ...nachher.verkauf,
        vollzogen: {
          O1: { ...o, objekt: { ...o.objekt, maengel: [mangel, { ...mangel, status: 'BEHOBEN' }] } },
        },
      },
    } as unknown as Spielstand;
    expect(geschlosseneAkte(mitMangel, 'O1')?.uebersehen).toHaveLength(1);
    const frisch = geschlosseneAkte({ ...nachher, uhr: { ...nachher.uhr, monat: o.monat } }, 'O1');
    expect(frisch?.marktSeitherBp).toBeNull();
    expect(geschlosseneAkte(monate(nachher, welt, 12), 'O1')?.marktSeitherBp).not.toBeNull();
  });

  it('Verkauf ohne Darlehen: kein Zins, keine Ablösung', () => {
    const s = verkaufe(monate(startMitObjekt(welt), welt, 3), 'PRIVAT');
    const teil = Object.fromEntries((geschlosseneAkte(s, 'O1')?.teile ?? []).map((t) => [t.teil, t.cent]));
    expect(teil.ZINS).toBe(0);
  });
});
