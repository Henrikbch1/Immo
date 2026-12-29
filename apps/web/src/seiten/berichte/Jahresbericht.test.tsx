// @vitest-environment jsdom
import { type Angebot, bp, cents, jahrVon, plusMonate, type Spielstand } from '@immo/sim-core';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { imJanuar, TEST_WELT } from '../abrechnung/testHilfe.ts';
import { berichtAnsicht, reflexionsFrage } from './ansicht.ts';

const holder = vi.hoisted(() => ({ store: null as SpielStore | null }));

vi.mock('../../spiel/welt.ts', () => ({
  weltDerApp: () => TEST_WELT_REF.welt,
  weltFuerNeuesSpiel: () => TEST_WELT_REF.welt,
  waehleWelt: () => {},
}));
const TEST_WELT_REF = vi.hoisted(() => ({ welt: null as unknown }));
vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../../spiel/app.ts', async () => {
  const { useSyncExternalStore } = await import('react');
  return {
    spielStore: {},
    useSpiel: () => {
      const s = holder.store as SpielStore;
      return useSyncExternalStore(s.subscribe, s.get, s.get);
    },
  };
});

TEST_WELT_REF.welt = TEST_WELT;
const { Jahresbericht } = await import('./Jahresbericht.tsx');
const { Aufloesungen } = await import('./Aufloesungen.tsx');
const { aufloesungAnsicht } = await import('./aufloesung.ts');
const { augeAnsicht } = await import('./auge.ts');
const { DeinAuge } = await import('./DeinAuge.tsx');

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function (this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function (this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    this.dispatchEvent(new Event('close'));
  };
});
afterEach(cleanup);

async function storeMit(stand: Spielstand): Promise<SpielStore> {
  const store = erzeugeSpielStore(
    { laden: async () => ({ ok: true, stand }), speichern: async () => {}, loeschen: async () => {} },
    () => stand.meta.seed,
  );
  await store.initialisiere();
  return store;
}

const januar = imJanuar();
const jahr = jahrVon(januar.uhr.monat) - 1;

describe('Jahresbericht: Ansicht', () => {
  it('die Posten des Wasserfalls addieren sich zum Endvermögen (auch mit Darlehen im Bestand)', () => {
    const a = berichtAnsicht(januar, jahr);
    expect(a).not.toBeNull();
    const ende = a?.wasserfall.find((z) => z.art === 'summe' && z.schluessel === 'ende')?.wertCent;
    const anfang = a?.wasserfall.find((z) => z.schluessel === 'anfang')?.wertCent ?? 0;
    const deltas = a?.wasserfall.filter((z) => z.art === 'delta').reduce((x, z) => x + z.wertCent, 0) ?? 0;
    expect(anfang + deltas).toBe(ende);
  });

  it('Summe des Wasserfalls gleich Veränderung des Vermögens; Meilensteine nur aus dem Jahr', () => {
    const a = berichtAnsicht(januar, jahr);
    const anfang = a?.wasserfall.find((z) => z.schluessel === 'anfang')?.wertCent ?? 0;
    const ende = a?.wasserfall.find((z) => z.schluessel === 'ende')?.wertCent ?? 0;
    const deltas = a?.wasserfall.filter((z) => z.art === 'delta').reduce((x, z) => x + z.wertCent, 0) ?? 0;
    expect(deltas).toBe(ende - anfang);
    for (const m of a?.meilensteine ?? []) expect(m.monatText).toContain(String(jahr));
  });

  it('vier Kennzahlen, eine Frage, keine Gedankenstriche', () => {
    const a = berichtAnsicht(januar, jahr);
    expect(a?.kennzahlen).toHaveLength(4);
    expect(a?.reflexion.endsWith('?')).toBe(true);
    expect(JSON.stringify(a)).not.toMatch(/[–—]| · /);
  });

  it('ohne Schwächen im Raster kommt die allgemeine Frage', () => {
    expect(reflexionsFrage([])).toMatch(/Entscheidung dieses Jahres/);
  });

  it('ein Jahr ohne Abschluss hat keine Ansicht', () => {
    expect(berichtAnsicht(januar, 1999)).toBeNull();
  });
});

describe('Jahresbericht-Seite', () => {
  it('zeigt Wasserfall mit Tabellen-Umschalter, Kennzahlen, Fristen und die Frage', async () => {
    holder.store = await storeMit(januar);
    const { container } = render(<Jahresbericht suche={{}} />);
    expect(screen.getByRole('heading', { level: 1, name: `Dein Investmentjahr ${jahr}` })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tabelle' }));
    const t = screen.getByRole('table', { name: /Vermögen vom Jahresanfang zum Jahresende/ });
    expect(within(t).getByText('Vermögen am Jahresende')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Die vier Zahlen des Jahres' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Eine Frage zum Mitnehmen' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Meilensteine' })).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Lernfortschritt' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Rückblick starten' })).toBeTruthy();
    expect(container.textContent).not.toMatch(/[–—]| · /);
  });

  it('eine Kennzahl öffnet die Erklär-Karte mit ihrer Herleitung', async () => {
    holder.store = await storeMit(januar);
    render(<Jahresbericht suche={{}} />);
    fireEvent.click(screen.getByRole('button', { name: /Wie wurde das berechnet\? Vermögen:/ }));
    const karte = screen.getByRole('dialog', { name: 'Dein Vermögen am Jahresende' });
    expect(within(karte).getByText('Guthaben auf deinem Girokonto')).toBeTruthy();
  });

  it('ohne Abschluss ein Leerzustand', async () => {
    holder.store = await storeMit({ ...januar, jahresabschluss: {} });
    render(<Jahresbericht suche={{}} />);
    expect(screen.getByText('Noch kein Jahresbericht')).toBeTruthy();
  });
});

describe('Was daraus wurde (Z26)', () => {
  /** Ein Angebot, vor einem Jahr besichtigt und abgesagt, mit einer Heizung am Ende, die im Exposé fehlte. */
  function mitAbsage(aufschlagBp: number): Spielstand {
    const [id, vorlage] = Object.entries(januar.angebote).find(
      ([, a]) => a.objektart === 'ETW' && a.status === 'AKTIV',
    ) as [string, Angebot];
    const damals = plusMonate(januar.uhr.monat, -13);
    const angebot: Angebot = {
      ...vorlage,
      status: 'WEGGEKAUFT',
      preisCent: cents(20_000_000),
      verkaeufer: { motiv: 'NORMAL', aufschlagBp: bp(aufschlagBp) },
      wahr: {
        ...vorlage.wahr,
        maengel: [{ code: 'GEWERK', kostenCent: cents(1_234_500), bauteil: 'HEIZUNG' }],
      },
    };
    delete angebot.preise;
    return {
      ...januar,
      angebote: { ...januar.angebote, [id]: angebot },
      wissen: {
        [id]: {
          merkmale: {},
          laufend: [],
          erledigt: [
            {
              art: 'BESICHTIGUNG',
              beauftragt: damals,
              fertig: damals,
              kostenCent: cents(0),
              ergebnis: 'FERTIG',
            },
          ],
          befunde: {},
          rundgang: { selbst: true, gesehen: {}, angestrichen: [] },
        },
      },
    };
  }
  const abschluss = jahrVon(januar.uhr.monat) - 1;

  it('die Rechnung geht auf und die Überschrift nennt den Abstand', () => {
    const a = aufloesungAnsicht(mitAbsage(2_500), TEST_WELT, abschluss);
    expect(a?.einleitung).toMatch(/hast du ein Angebot geprüft und nicht gekauft\. Eines war zu teuer\.$/);
    const f = a?.faelle[0];
    // 200.000 € mit 25 % Aufschlag: 160.000 € nach dem Exposé, ohne die Heizung bleiben 147.700 €.
    expect(f?.rechnung.map((z) => z.betrag.replace(/\s/g, ' '))).toEqual([
      '160.000 €',
      '−12.300 €',
      '147.700 €',
      '200.000 €',
    ]);
    expect(f?.urteil.replace(/\s/g, ' ')).toBe('Richtig, nicht zu kaufen: 52.300 € über dem Wert');
    expect(f?.maengel[0]?.stand).toBe('Nicht geprüft');
    expect(JSON.stringify(a)).not.toMatch(/[–—·]|Du hast ohne/);
  });

  it('ein guter Preis bleibt sachlich, ohne geprüfte Angebote fehlt der Abschnitt', () => {
    const a = aufloesungAnsicht(mitAbsage(-1_000), TEST_WELT, abschluss);
    expect(a?.faelle[0]?.urteil).toMatch(/^Ein guter Preis: /);
    expect(aufloesungAnsicht({ ...januar, wissen: {} }, TEST_WELT, abschluss)).toBeNull();
  });

  it('zeigt Urteil, Rechnung, Fund und den Weg zur Akte', () => {
    const a = aufloesungAnsicht(mitAbsage(2_500), TEST_WELT, abschluss);
    if (!a) throw new Error('Ansicht fehlt');
    render(<Aufloesungen a={a} />);
    const abschnitt = screen.getByRole('region', { name: 'Was daraus wurde' });
    expect(within(abschnitt).getByRole('heading', { level: 3 }).textContent).toMatch(
      /Richtig, nicht zu kaufen/,
    );
    expect(within(abschnitt).getByText('Verkauft für')).toBeTruthy();
    expect(within(abschnitt).getByText('Nicht geprüft:')).toBeTruthy();
    expect(within(abschnitt).getByRole('link', { name: 'Exposé und deine Akte ansehen' })).toBeTruthy();
  });

  it('Dein Auge: Strichliste mit Zahlen, Satz und Rat zur größten Lücke', () => {
    const a = augeAnsicht(mitAbsage(2_500));
    if (!a) throw new Error('Ansicht fehlt');
    render(<DeinAuge a={a} />);
    const zeile = screen.getByRole('row', { name: /Nicht geprüft/ });
    expect(
      within(zeile)
        .getAllByRole('cell')
        .map((c) => c.textContent),
    ).toEqual(['1', '0', '0']);
    expect(screen.getByText(/Du hast ihn vorher nicht erkannt/)).toBeTruthy();
    expect(screen.getByText(/fehlt dir der Blick ins Haus/)).toBeTruthy();
    expect(JSON.stringify(a)).not.toMatch(/[–—·]/);
    expect(augeAnsicht({ ...januar, wissen: {} })).toBeNull();
  });
});
