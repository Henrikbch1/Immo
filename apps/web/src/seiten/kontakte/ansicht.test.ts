import {
  anwenden,
  type BefehlDaten,
  befehl,
  kontaktId,
  monatsSchritt,
  neuesSpiel,
  pw,
  type Spielstand,
} from '@immo/sim-core';
import { describe, expect, it } from 'vitest';
import { weltDerApp } from '../../spiel/welt.ts';
import { bankAnsicht } from '../bank/ansicht.ts';
import { anbieterText, wegText } from '../markt/ansicht.ts';
import { kontakteAnsicht, offeneHinweiseAller, spielregeln } from './ansicht.ts';

const welt = weltDerApp();
const start = () => neuesSpiel({ profilId: 'S1', seed: '00112233445566778899aabbccddeeff', welt });
const tue = (s: Spielstand, d: BefehlDaten) => anwenden(s, befehl(s, d), welt);
const treffen = (s: Spielstand, id: string) => tue(s, { typ: 'netzwerkPflegen', kontaktId: id });
const MAKLER = kontaktId('MAKLER', 'R01');

function mitBeziehung(s: Spielstand, id: string, beziehung: number, geschaefte = 1): Spielstand {
  const m = s.uhr.monat;
  return {
    ...s,
    netzwerk: {
      kontakte: {
        ...s.netzwerk?.kontakte,
        [id]: { beziehung, letzterKontakt: m, letztesTreffen: m, geschaefte, gezaehlt: 0 },
      },
    },
  };
}
const alleTexte = (x: unknown): string[] =>
  typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(alleTexte) : [];

describe('Kontakte in Worten', () => {
  it('am Anfang: niemand bekannt, fünf mögliche Kontakte mit Kosten und Folge', () => {
    const a = kontakteAnsicht(start(), welt, 'R01');
    expect(a.bekannte).toEqual([]);
    expect(a.neue.map((k) => k.rolle)).toEqual([
      'Makler, Stadt Bremen',
      'Handwerker, Stadt Bremen',
      expect.stringMatching(/^Bankberater, /),
      expect.stringMatching(/^Bankberater, /),
      expect.stringMatching(/^Bankberater, /),
    ]);
    const m = a.neue[0];
    expect(m?.treffen.gesperrt).toBeNull();
    expect(m?.treffen.folge).toContain(`beginnt bei ${pw('player.netzwerk.start')} von 100`);
    expect(m?.treffen.knopf).toMatch(/^Kennenlernen für 60/);
    // Beim Bankberater führt ohne Darlehen kein Weg zu Hinweisen, und das steht da.
    expect(a.neue[2]?.danach).toContain('Treffen allein reichen dafür nicht');
    expect(m?.danach).not.toContain('Treffen allein');
  });

  it('nach dem Treffen steht der Kontakt im Adressbuch und nennt, wann es wieder geht', () => {
    const a = kontakteAnsicht(treffen(start(), MAKLER), welt, 'R01');
    expect(a.bekannte).toHaveLength(1);
    expect(a.neue).toHaveLength(4);
    expect(a.bekannte[0]).toMatchObject({ beziehung: 10, stand: 'Flüchtig bekannt, 10 von 100', marke: 30 });
    expect(a.bekannte[0]?.treffen.gesperrt).toContain('Januar 2027');
    expect(a.bekannte[0]?.verfall).toContain('ab März 2027');
  });

  it('gesperrt mit Grund: Aktionspunkte und Geld', () => {
    const s = start();
    expect(
      kontakteAnsicht({ ...s, zeit: { ...s.zeit, apFrei: 1 } }, welt, 'R01').neue[0]?.treffen.gesperrt,
    ).toContain('fehlen dir Aktionspunkte: 2 nötig, 1 frei');
    expect(
      kontakteAnsicht({ ...s, konten: { ...s.konten, giroCent: 0 } }, welt, 'R01').neue[0]?.treffen.gesperrt,
    ).toBe('Dafür reicht dein Konto nicht.');
  });

  it('Wirkung in Worten: Häufigkeit der Hinweise und Abschlag des Handwerkers', () => {
    let s = mitBeziehung(start(), MAKLER, 100);
    s = mitBeziehung(s, kontaktId('HANDWERKER', 'R01'), 64);
    const [m, h] = kontakteAnsicht(s, welt, 'R01').bekannte;
    expect(m?.heute).toContain('im Schnitt alle 3 Monate');
    expect(m?.danach).toBeNull();
    expect(h?.heute).toMatch(/^6.% Abschlag/);
    expect(h?.danach).toMatch(/^Ab 70 von 100: 7.% Abschlag\.$/);
  });

  it('ein Hinweis steht beim Kontakt und im Markt und heißt dort „Über deinen Makler“', () => {
    let s = start();
    for (let i = 0; i < 30 && offeneHinweiseAller(s, welt).length === 0; i++)
      s = monatsSchritt(mitBeziehung(s, MAKLER, 100), welt);
    const [h] = offeneHinweiseAller(s, welt);
    if (!h) throw new Error('kein Hinweis');
    expect(h.von).toMatch(/^Dein Makler [A-Z]\. \S+, Stadt Bremen$/);
    expect(kontakteAnsicht(s, welt, 'R01').bekannte[0]?.hinweise[0]?.angebotId).toBe(h.angebotId);
    const a = s.angebote[h.angebotId];
    expect(a?.kontaktId).toBe(MAKLER);
    expect(wegText('OFFMARKET', 'MAKLER')).toBe('Über deinen Makler, ohne Inserat');
    expect(wegText('OFFMARKET', null)).toBe('Ohne öffentliches Inserat');
  });

  it('das Exposé nennt Provision beim Makler und keine beim Bankberater', () => {
    expect(anbieterText('OFFMARKET', 20_000_000, 'ETW', 'MAKLER')).toMatch(/Dein Makler.*Du zahlst ihm/);
    const bank = anbieterText('OFFMARKET', 20_000_000, 'ETW', 'BANKBERATER');
    expect(bank).toContain('Bankberater');
    expect(bank).toContain('keine Maklerprovision');
  });

  it('die Bankseite zeigt je Bank den Berater, Rahmen und Haushaltsrechnung bleiben gleich (INV-14)', () => {
    const s = start();
    const eng = mitBeziehung(s, kontaktId('BANKBERATER', 'B1'), 100);
    const [vorher, nachher] = [bankAnsicht(s, welt), bankAnsicht(eng, welt)];
    expect(nachher.berater).toHaveLength(Object.keys(s.bank.banken).length);
    expect(nachher.berater.find((k) => k.id === 'BANKBERATER-B1')?.stand).toBe(
      'Ihr vertraut euch, 100 von 100',
    );
    expect({ ...nachher, berater: [] }).toEqual({ ...vorher, berater: [] });
  });

  it('keine Gedankenstriche, keine Mittelpunkte, keine halben Sätze', () => {
    let s = treffen(start(), MAKLER);
    s = mitBeziehung(s, kontaktId('HANDWERKER', 'R03'), 50, 0);
    s = mitBeziehung(s, kontaktId('BANKBERATER', 'B1'), 60);
    for (const t of [...alleTexte(kontakteAnsicht(s, welt, 'R02')), ...spielregeln()])
      expect(t).not.toMatch(/[–—]| · |undefined|NaN|\s{2}/);
  });
});
