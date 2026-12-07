import { describe, expect, it } from 'vitest';
import { jahrVon, monatVon, monthIndex } from '../kern/kalender.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { muss } from '../steuer/testhelfer.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { bereiteAbschluesse, jahresabschlussOrNull, schnappschuss } from './jahresabschluss.ts';
import { offenePflichten, pflichten } from './pflichten.ts';

const welt = weltMit(MPB_GILT);
const start = startMitObjekt(welt);

function bisMonat(s: Spielstand, ziel: number): Spielstand {
  let x = s;
  while (x.uhr.monat < ziel) x = monate(x, welt, 1);
  return x;
}
const nlwJahr = jahrVon(muss(start.objekte.O1).nlw);
const meldung = (s: Spielstand, code: string, jahr: number) =>
  muss(Object.values(s.posteingang).find((m) => m.code === code && m.params.jahr === jahr));
const november = bisMonat(start, monthIndex(nlwJahr, 11));
const dezember = bisMonat(start, monthIndex(nlwJahr, 12));
const januar = bisMonat(start, monthIndex(nlwJahr + 1, 1));

describe('Jahresabschluss', () => {
  it('Phase A: der Monatswechsel im November kündigt den Abschluss an (Information ohne Halt)', () => {
    expect(monatVon(november.uhr.monat)).toBe(11);
    expect(
      Object.values(november.posteingang).some(
        (m) => m.code === 'JAHRESABSCHLUSS_VORAUS' && m.params.jahr === nlwJahr,
      ),
    ).toBe(false);
    const n = meldung(dezember, 'JAHRESABSCHLUSS_VORAUS', nlwJahr);
    expect(n.status).toBe('INFO');
    expect(n.stoppt).toBe(false);
    expect(n.params.jahr).toBe(nlwJahr);
  });

  it('der Vermögensstand des Jahres wird im Dezember festgehalten, vor dem Jahreswechsel nicht bereit', () => {
    expect(jahresabschlussOrNull(dezember, nlwJahr)).toBeUndefined();
    expect(bereiteAbschluesse(dezember).some((j) => j.jahr === nlwJahr)).toBe(false);
    const z = muss(jahresabschlussOrNull(januar, nlwJahr));
    expect(z.bereitMonat).toBe(monthIndex(nlwJahr + 1, 1));
    expect(z.debrief).toBe('OFFEN');
    expect(z.karte).toBe(0);
    expect(z.schnappschuss.objekte).toBe(1);
    expect(z.schnappschuss.marktwertCent).toBeGreaterThan(0);
    expect(z.schnappschuss.vermoegenCent).toBe(
      z.schnappschuss.giroCent + z.schnappschuss.marktwertCent - z.schnappschuss.restschuldCent,
    );
  });

  it('Phase B: der Wechsel von Dezember auf Januar hält an, der Abschluss ist bereit (AK-O09-1)', () => {
    const n = meldung(januar, 'JAHRESABSCHLUSS_BEREIT', nlwJahr);
    expect(n.status).toBe('OFFEN');
    expect(n.stoppt).toBe(true);
    expect(n.optionen).toEqual(['verstanden']);
    expect(bereiteAbschluesse(januar)[0]?.jahr).toBe(nlwJahr);
  });

  it('die Entscheidung der Meldung löst den Halt', () => {
    const n = meldung(januar, 'JAHRESABSCHLUSS_BEREIT', nlwJahr);
    const x = tue(januar, welt, { typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: 'verstanden' });
    expect(x.posteingang[n.id]?.stoppt).toBe(false);
    expect(x.posteingang[n.id]?.status).toBe('ENTSCHIEDEN');
  });

  it('der Stand ist deterministisch (gleicher Seed, gleiche Zahlen)', () => {
    const b = bisMonat(startMitObjekt(welt), monthIndex(nlwJahr + 1, 1));
    expect(jahresabschlussOrNull(b, nlwJahr)).toEqual(jahresabschlussOrNull(januar, nlwJahr));
  });

  it('ohne Objekt im Bestand ist die Meldung nur eine Information (kurze Sequenz, keine Pflichten)', () => {
    let x = tue(start, welt, { typ: 'hilfestufeSetzen', stufe: 2 });
    x = { ...x, objekte: {}, einheiten: {} };
    const ende = bisMonat(x, monthIndex(nlwJahr + 1, 1));
    const n = meldung(ende, 'JAHRESABSCHLUSS_BEREIT', nlwJahr);
    expect(n.stoppt).toBe(false);
    expect(n.status).toBe('INFO');
    expect(pflichten(ende, nlwJahr)).toEqual([]);
  });

  it('ohne Welt zählt der Kaufpreis als Marktwert', () => {
    const o = muss(start.objekte.O1);
    expect(schnappschuss(start, null, start.uhr.monat).marktwertCent).toBe(o.kaufpreisCent);
  });
});

describe('Pflichten des Jahres', () => {
  it('die Steuererklärung steht im Januar offen, mit Frist und Standardfolge Schätzung', () => {
    const p = pflichten(januar, nlwJahr);
    const steuer = muss(p.find((x) => x.art === 'STEUER'));
    expect(steuer.erledigt).toBe(false);
    expect(steuer.folge).toBe('STEUER_SCHAETZUNG');
    expect(steuer.dringend).toBe(false);
    expect(offenePflichten(januar, nlwJahr)).toBe(p.filter((x) => !x.erledigt).length);
  });

  it('nach der Abgabe ist die Steuerpflicht erledigt; die Frist im Folgemonat macht eine offene Pflicht dringend', () => {
    const abgegeben = tue(januar, welt, { typ: 'steuererklaerungAbgeben', jahr: nlwJahr });
    expect(muss(pflichten(abgegeben, nlwJahr).find((x) => x.art === 'STEUER')).erledigt).toBe(true);
    const spaet = bisMonat(januar, monthIndex(nlwJahr + 1, 6));
    expect(muss(pflichten(spaet, nlwJahr).find((x) => x.art === 'STEUER')).dringend).toBe(true);
  });

  it('ein Jahr ohne Pflichten bleibt leer', () => {
    expect(pflichten(januar, nlwJahr - 1)).toEqual([]);
  });
});
