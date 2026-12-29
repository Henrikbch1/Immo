import { anwenden, befehl, cents, type Spielstand } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { standVorNotar } from '../../../e2e/bestandStand.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { notartermin } from './notar.ts';

const welt = weltDerApp();
const abschnitt = (s: Spielstand, id: string) => {
  const a = notartermin(s, 'D1', welt)?.abschnitte.find((x) => x.id === id);
  if (!a) throw new Error(`Abschnitt ${id} fehlt`);
  return a;
};

describe('Notartermin', () => {
  const { stand } = standVorNotar();

  it('zeigt sieben Abschnitte mit dem vereinbarten Preis und den Nebenkosten des Kaufs', () => {
    const n = notartermin(stand, 'D1', welt);
    expect(n?.lage).toBe('TERMIN');
    expect(n?.abschnitte.map((a) => a.id)).toEqual([
      'OBJEKT',
      'PREIS',
      'VOLLSTRECKUNG',
      'MAENGEL',
      'MIETE',
      'UEBERGABE',
      'KOSTEN',
    ]);
    const kosten = abschnitt(stand, 'KOSTEN').posten ?? [];
    expect(kosten.map((p) => p.text)).toContain('Grunderwerbsteuer');
    for (const p of kosten) expect(p.cent).toBeGreaterThan(0);
  });

  it('nennt nur Mängel, die du kennst', () => {
    const angebotId = stand.deals.D1?.angebotId as string;
    const a = stand.angebote[angebotId];
    const w = stand.wissen[angebotId];
    if (!a) throw new Error('Angebot fehlt');
    const versteckt: Spielstand = {
      ...stand,
      angebote: {
        ...stand.angebote,
        [angebotId]: {
          ...a,
          wahr: { ...a.wahr, maengel: [{ code: 'FEUCHTE', kostenCent: cents(700_000) }] },
        },
      },
    };
    expect(abschnitt(versteckt, 'MAENGEL').posten).toBeUndefined();
    expect(JSON.stringify(notartermin(versteckt, 'D1', welt))).not.toContain('Feuchte');
    const bekannt: Spielstand = {
      ...versteckt,
      wissen: {
        ...stand.wissen,
        [angebotId]: {
          merkmale: {},
          laufend: [],
          erledigt: [],
          ...w,
          befunde: { FEUCHTE: cents(700_000) },
        },
      },
    };
    expect(abschnitt(bekannt, 'MAENGEL').posten).toEqual([{ text: 'Feuchte', cent: 700_000 }]);
  });

  it('spricht bei einem Mehrfamilienhaus vom ganzen Haus', () => {
    const { stand: haus } = standVorNotar('MFH');
    expect(notartermin(haus, 'D1', welt)?.t.titel).toMatch(/^Mehrfamilienhaus mit/);
    expect(abschnitt(haus, 'OBJEKT').absaetze[0]).toContain('Mehrfamilienhaus');
    expect(abschnitt(haus, 'MIETE').titel).toBe('Mietverträge');
  });

  it('bleibt nach der Unterschrift lesbar und kennt vorher keinen Vertrag', () => {
    const danach = anwenden(stand, befehl(stand, { typ: 'beurkunden', dealId: 'D1' }), welt);
    const n = notartermin(danach, 'D1', welt);
    expect(n?.lage).toBe('UNTERSCHRIEBEN');
    expect(n?.abschnitte).toHaveLength(7);
    expect(n?.unterschrieben).not.toBeNull();
    const d = stand.deals.D1;
    if (!d) throw new Error('Kauf fehlt');
    const frueher: Spielstand = { ...stand, deals: { D1: { ...d, unter: 'ENTWURF' } } };
    expect(notartermin(frueher, 'D1', welt)?.lage).toBe('OHNE_ENTWURF');
    expect(notartermin(frueher, 'D1', welt)?.abschnitte).toEqual([]);
    expect(notartermin(stand, 'D99', welt)).toBeNull();
  });
});
