/** Ein Papier, eine Wahrheit (Z25 T2): Gemeinschaft und Vertragsgeschichte stehen vor dem Kauf fest und bleiben danach dieselben. */
import { describe, expect, it } from 'vitest';
import type { Angebot } from '../angebote/typen.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { monate, SEED, startMitObjekt, weltMit } from '../testhelfer/bestand.ts';
import { uebernahmeAnlegen, uebernahmenMfhAnlegen, vorgeschichteVorKauf } from '../vermietung/uebernahme.ts';
import { ruecklageZufuehrungMonat, wegVonObjekt, wegVorKauf } from './hausgeld.ts';

const WELT = weltMit();
const ANGEBOTE = vieleAngebote(400);

describe('Gemeinschaft vor dem Kauf', () => {
  it('Anteil und Wirtschaftsplan bleiben, die Rücklage wächst genau um die Zuführungen', () => {
    ANGEBOTE.filter((a) => a.objektart === 'ETW').forEach((a, i) => {
      const n = 1 + (i % 12);
      const { ruecklageCent: davor, ...vorher } = wegVorKauf(a, SEED, a.eingestellt, 'O1');
      const spaeter = wegVorKauf(a, SEED, (a.eingestellt + n) as MonthIndex, 'O1');
      const { ruecklageCent: danach, ...nachher } = spaeter;
      expect(nachher).toEqual(vorher);
      expect(danach - davor).toBe(n * ruecklageZufuehrungMonat(spaeter));
    });
  });

  it('der Bestand übernimmt sie beim ersten Hausgeld', () => {
    const s = monate(startMitObjekt(WELT), WELT, 1);
    const a = s.angebote[s.objekte.O1?.angebotId as string] as Angebot;
    const weg = wegVonObjekt(s, 'O1');
    const papier = wegVorKauf(a, s.meta.seed, s.objekte.O1?.nlw as MonthIndex, 'O1');
    // A03 bucht im selben Monat die erste Zuführung.
    expect(weg).toEqual({
      ...papier,
      ruecklageCent: papier.ruecklageCent + ruecklageZufuehrungMonat(papier),
    });
  });
});

describe('Mietvertrag vor dem Kauf', () => {
  it('Mietbeginn und letzte Erhöhung sind vor und nach dem Kauf gleich und liegen vor dem Einstellen', () => {
    let einheiten = 0;
    ANGEBOTE.forEach((a, i) => {
      const objekt = { id: `O${i}`, nlw: (a.eingestellt + 1 + (i % 12)) as MonthIndex };
      const args = { seed: SEED, objekt, angebot: a, mvNr: 1 };
      const haus = a.objektart === 'MFH';
      const liste = haus ? uebernahmenMfhAnlegen(args) : [uebernahmeAnlegen(args)];
      liste.forEach((u, k) => {
        const papier = vorgeschichteVorKauf(a, SEED, haus ? k + 1 : undefined);
        expect(u.vertrag === undefined).toBe(papier === null);
        if (!papier || !u.vertrag) return;
        einheiten += 1;
        expect(u.vertrag).toMatchObject(papier);
        expect(u.vertrag.letzteErhoehung).toBe(papier.letzteErhoehung);
        expect(papier.beginn).toBeLessThan(a.eingestellt);
        expect(papier.letzteErhoehung ?? papier.beginn).toBeLessThan(a.eingestellt);
      });
    });
    expect(einheiten).toBeGreaterThan(300);
  });
});
