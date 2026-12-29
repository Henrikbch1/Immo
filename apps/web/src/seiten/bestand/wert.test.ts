import { cents, type ErtragTeil, type ErtragZerlegung, ertragZerlegen, monthIndex } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { monate } from '../../../../../packages/sim-core/src/testhelfer/bestand.ts';
import { mitBestandsmieter, TEST_WELT } from '../vermietung/testHilfe.ts';
import { dokumente } from './dokumente.ts';
import { ertragText, sichtbareTeile, treiberText } from './wert.ts';

const zerlegung = (teile: Partial<Record<ErtragTeil, number>>, rest: Partial<ErtragZerlegung> = {}) => {
  const liste = Object.entries(teile).map(([teil, c]) => ({ teil: teil as ErtragTeil, cent: cents(c) }));
  return {
    objektId: 'O1',
    ab: monthIndex(2027, 3),
    monate: 24,
    teile: liste,
    ertragCent: cents(liste.reduce((n, t) => n + t.cent, 0)),
    getilgtCent: cents(0),
    eingesetztCent: cents(4_000_000),
    schnittJeJahrBp: 250,
    ...rest,
  } satisfies ErtragZerlegung;
};

describe('Reiter Wertentwicklung', () => {
  it('nennt Ertrag, Schnitt auf das eigene Geld und die beiden größten Treiber', () => {
    const z = zerlegung({ MIETE: 1_200_000, ZINS: -700_000, NEBENKOSTEN: -300_000, MARKT: 0 });
    expect(ertragText(z, 'ETW')).toMatch(
      /^Seit der Übergabe im März 2027 hat dir diese Wohnung 2\.000\s€ gebracht, vor Steuern\. Im Schnitt sind das 2,5\s% im Jahr auf die 40\.000\s€, die du beim Kauf selbst gezahlt hast\.$/,
    );
    expect(treiberText(z)).toMatch(
      /^Am meisten hat die Miete gebracht \(\+12\.000\s€\)\. Am meisten gekostet haben die Zinsen \(−7\.000\s€\)\.$/,
    );
    expect(sichtbareTeile(z).map((t) => t.teil)).toEqual(['MIETE', 'ZINS', 'NEBENKOSTEN']);
  });

  it('im Minus am Anfang: sagt, dass das normal ist, und nennt keinen Schnitt', () => {
    const z = zerlegung({ MIETE: 100_000, NEBENKOSTEN: -900_000 }, { monate: 3, schnittJeJahrBp: null });
    expect(ertragText(z, 'MFH')).toMatch(/dieses Haus noch nichts gebracht\. Du liegst 8\.000\s€ im Minus/);
    expect(ertragText(z, 'MFH')).toMatch(/Kaufnebenkosten müssen erst wieder hereinkommen/);
  });
});

describe('Reiter Dokumente', () => {
  it('sammelt Exposé, Kaufvertrag, Mietvertrag und Abrechnungen, das Neueste zuerst', () => {
    const s = monate(mitBestandsmieter(), TEST_WELT, 16);
    const g = dokumente(s, 'O1');
    expect(g.map((x) => x.id)).toEqual(['KAUF', 'MIETE', 'HAUS']);
    expect(g[0]?.dokumente.map((d) => d.titel)).toEqual(['Kaufvertrag', 'Exposé']);
    expect(g[1]?.dokumente.at(-1)?.titel).toBe('Mietvertrag');
    expect(g[1]?.dokumente[0]?.titel).toMatch(/^Nebenkostenabrechnung \d{4}$/);
    expect(g[2]?.dokumente[0]?.titel).toMatch(/^Hausgeldabrechnung \d{4}$/);
    for (const { dokumente: liste } of g)
      expect(liste.map((d) => d.monat)).toEqual(liste.map((d) => d.monat).sort((a, b) => b - a));
    expect(ertragZerlegen(s, TEST_WELT, 'O1')?.monate).toBe(16);
  });
});
