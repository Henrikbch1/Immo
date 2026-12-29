// @vitest-environment jsdom
/** Unterlagen in Exposé, Cockpit und Gebot (Z25 T8): Was du anstreichst, nennt das Spiel überall mit Fundstelle. */
import { dokumenteSicht, type Spielstand, spielerSicht } from '@immo/sim-core';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { erzeugeSpielStore, type SpielStore } from '../../spiel/store.ts';
import { belege } from '../../spiel/unterlagen.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { naechsteSchritte } from '../cockpit/schritte.ts';
import { gebotAnsicht } from '../kauf/gebot.ts';

vi.mock('@tanstack/react-router', async (orig) => ({
  ...(await orig<typeof import('@tanstack/react-router')>()),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
vi.mock('../../spiel/hooks.ts', () => ({ useBefehl: () => () => ({ ok: true }) }));

const { UnterlagenBereich } = await import('./UnterlagenBereich.tsx');
const t = (s: string | null | undefined) => (s ?? '').replace(/[\u00a0\u202f]/g, ' ');

/** Wohnung mit vertagter Maßnahme, Unterlagen sind da. */
async function geliefert(): Promise<{ store: SpielStore; id: string; stand: () => Spielstand }> {
  const store = erzeugeSpielStore(
    {
      laden: async () => ({ ok: false, grund: 'KEIN_SPIEL' }),
      speichern: async () => {},
      loeschen: async () => {},
    },
    () => '00112233445566778899aabbccddeeff',
  );
  await store.initialisiere();
  store.starte('S1');
  const stand = () => store.get().stand as Spielstand;
  const ids = Object.values(stand().angebote)
    .filter((a) => a.objektart === 'ETW' && a.wahr.maengel.some((m) => m.code === 'SONDERUMLAGE'))
    .map((a) => a.id)
    .filter((id) => store.fuehreAus({ typ: 'unterlagenAnfordern', angebotId: id }) === null);
  for (let i = 0; i < 4; i++) {
    const id = ids.find((x) => stand().wissen[x]?.dokumente?.offen);
    if (id) return { store, id, stand };
    store.weiter({ typ: 'MONAT' });
  }
  throw new Error('keine Lieferung');
}

const bereich = (s: Spielstand, id: string) => {
  const d = dokumenteSicht(s, id);
  if (!d) throw new Error('kein Stapel');
  return render(<UnterlagenBereich stand={s} sicht={spielerSicht(s, id)} d={d} />);
};
const schritt = (s: Spielstand, id: string) => {
  const a = naechsteSchritte(s, weltDerApp());
  return [a?.jetzt, ...(a?.danach ?? [])].find((x) => x?.id === `unterlagen-${id}`);
};

afterEach(cleanup);

describe('Unterlagen im übrigen Spiel', () => {
  it('ungeöffnet, begonnen, abgeschlossen: Exposé, Cockpit und Gebot sagen, was gerade gilt', async () => {
    const { store, id, stand } = await geliefert();
    store.fuehreAus({ typ: 'dealStarten', angebotId: id });
    const dealId = Object.values(stand().deals).find((d) => d.angebotId === id)?.id as string;
    const hebel = () => t(gebotAnsicht(stand(), dealId, weltDerApp())?.hebel.join(' '));

    bereich(stand(), id);
    expect(screen.getByRole('heading', { name: 'Die Unterlagen sind da' })).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Unterlagen lesen' })).toBeTruthy();
    expect(schritt(stand(), id)?.titel).toBe('Lies die Unterlagen');
    expect(hebel()).toContain('Die Unterlagen liegen ungelesen da.');
    cleanup();

    store.fuehreAus({ typ: 'dokumentLesen', angebotId: id, art: 'PROTOKOLL' });
    store.fuehreAus({ typ: 'dokumentAnstreichen', angebotId: id, stelle: 'PROTOKOLL.MASSNAHME', an: true });
    bereich(stand(), id);
    expect(screen.getByRole('link', { name: 'Weiter lesen' })).toBeTruthy();
    expect(schritt(stand(), id)?.titel).toBe('Schließ deinen Stapel Unterlagen ab');
    expect(hebel()).toContain('Deine Anstriche zählen erst, wenn du ihn abschließt.');
    expect(belege(dokumenteSicht(stand(), id), false)).toEqual({});
    cleanup();

    store.fuehreAus({ typ: 'dokumenteAbschliessen', angebotId: id });
    const { container } = bereich(stand(), id);
    expect(t(container.textContent)).toContain('Du hast eine Stelle angestrichen, sie war wichtig.');
    expect(schritt(stand(), id)).toBeUndefined();
    expect(belege(dokumenteSicht(stand(), id), false).SONDERUMLAGE).toMatch(
      /^Protokoll, Tagesordnungspunkt \d+/,
    );
    expect(hebel()).toMatch(/Dein Beleg: Protokoll, Tagesordnungspunkt \d+/);
  });

  it('nichts angestrichen: Das Exposé behauptet nicht, es gebe nichts zu finden', async () => {
    const { store, id, stand } = await geliefert();
    store.fuehreAus({ typ: 'dokumentLesen', angebotId: id, art: 'PROTOKOLL' });
    store.fuehreAus({ typ: 'dokumenteAbschliessen', angebotId: id });
    const { container } = bereich(stand(), id);
    expect(t(container.textContent)).toContain('Was darin steht, steht also nicht in deiner Akte.');
    expect(container.textContent).not.toMatch(/kein(en)? Mangel/);
  });
});
