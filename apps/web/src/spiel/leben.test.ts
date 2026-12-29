import { neuesSpiel, plusMonate, type Spielstand, wendeLebensBefehlAn } from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { demnaechst } from './auswertung.ts';
import { lageText, lebensFolgeSaetze } from './leben.ts';
import { NACHRICHT_TEXTE } from './texte.ts';

const start = (): Spielstand => neuesSpiel({ profilId: 'S1', seed: 'ab'.repeat(16), leben: true });
const nach = (s: Spielstand, wahl: Parameters<typeof wendeLebensBefehlAn>[1]['wahl']) =>
  wendeLebensBefehlAn(s, { typ: 'lebensereignis', wahl });
/** Geschützte Leerzeichen als normale, damit die Erwartungen lesbar bleiben. */
const lesbar = (t: string) => t.replaceAll('\u00a0', ' ');

describe('Folgen einer Wahl in Zahlen', () => {
  it('Kurzarbeit mit Sparen nennt Netto, Lebenshaltung und Zeit mit Ende', () => {
    const t = lebensFolgeSaetze(start(), 'KURZARBEIT_SPAREN').map(lesbar);
    expect(t).toHaveLength(3);
    expect(t[0]).toMatch(/^Netto im Monat: 2\.480 € statt 3\.100 €, bis .+ 20\d\d\.$/);
    expect(t[1]).toMatch(/^Lebenshaltung im Monat: .+ statt 2\.350 €, bis /);
    expect(t[2]).toMatch(/^Du hast 1 Aktionspunkt weniger im Monat, bis /);
  });

  it('ein Stellenwechsel erhöht das Netto auf Dauer, die Prämie zahlt sofort', () => {
    expect(lesbar(lebensFolgeSaetze(start(), 'STELLE_WECHSELN')[0] ?? '')).toBe(
      'Netto im Monat: 3.348 € statt 3.100 €, ab nächstem Monat.',
    );
    expect(lebensFolgeSaetze(start(), 'PRAEMIE_GELD').map(lesbar)).toEqual(['Du bekommst sofort 2.480 €.']);
  });
});

describe('Was gerade anders ist', () => {
  it('steht unter Demnächst, bis es vorbei ist', () => {
    const s = nach(start(), 'KRANK_ALLEIN');
    const lage = demnaechst(s).find((t) => t.art === 'LAGE');
    expect(lage?.monat).toBe(plusMonate(s.uhr.monat, 1));
    if (lage?.art !== 'LAGE') throw new Error('Lage fehlt');
    expect(lesbar(lageText(s, lage.lage))).toMatch(
      /^Krankengeld bis .+: 2\.449 € Netto, 6 Aktionspunkte weniger im Monat$/,
    );
    const spaeter = { ...s, uhr: { ...s.uhr, monat: plusMonate(lage.lage.bis, 1) } };
    expect(demnaechst(spaeter).some((t) => t.art === 'LAGE')).toBe(false);
  });

  it('die Probezeit erklärt, was sie für den nächsten Kredit heißt', () => {
    const s = nach(start(), 'STELLE_WECHSELN');
    const l = s.spieler.leben?.lagen[0];
    expect(l && lageText(s, l)).toMatch(/Viele Banken lehnen einen Kreditantrag so lange ab$/);
  });
});

describe('Nachricht zum Jahreswechsel', () => {
  const n = (params: Record<string, number>) =>
    NACHRICHT_TEXTE.NEUES_JAHR.text({ params: { jahr: 2028, ...params } } as never, null as never).map(
      lesbar,
    );
  it('nennt altes und neues Gehalt und die Lebenshaltung', () => {
    const t = n({
      gehaltAltCent: 310_000,
      gehaltNeuCent: 319_000,
      lebenAltCent: 235_000,
      lebenNeuCent: 239_700,
    });
    expect(t[0]).toBe('Dein Netto steigt von 3.100 € auf 3.190 € im Monat.');
    expect(t[1]).toBe('Auch das Leben wird teurer: 2.397 € statt 2.350 € im Monat.');
  });
  it('sagt offen, wenn es keine Erhöhung gibt, und bleibt ohne Anpassung beim alten Satz', () => {
    expect(n({ gehaltAltCent: 100, gehaltNeuCent: 100, lebenAltCent: 100, lebenNeuCent: 100 })[0]).toMatch(
      /eine Erhöhung gibt es dieses Jahr nicht/,
    );
    expect(n({})[0]).toMatch(/ändert sich dadurch noch nichts/);
  });
});
