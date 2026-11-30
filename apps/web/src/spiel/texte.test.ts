import {
  type FehlerCode,
  monthIndex,
  type NachrichtCode,
  neuesSpiel,
  plusMonate,
  type Spielstand,
  STARTPROFIL_IDS,
  weiter,
} from '@immo/sim-core';
import type { LadeGrund } from '@immo/storage';
import { describe, expect, it } from 'vitest';
import type { WeiterMeldung } from './store.ts';
import {
  FEHLER_TEXTE,
  LADEFEHLER_TEXTE,
  LOESCHFEHLER_TEXT,
  NACHRICHT_TEXTE,
  OPTION_TEXTE,
  PROFIL_TEXTE,
  statusText,
  weiterMeldungText,
} from './texte.ts';

const SEED = '00112233445566778899aabbccddeeff';
const VERBOTEN = ['–', '—', ' · '];

function sauber(text: string) {
  for (const z of VERBOTEN) expect(text, `„${z}“ in „${text}“`).not.toContain(z);
  expect(text.trim().length).toBeGreaterThan(0);
}

/** Alle Profile 14 Monate gespielt, dazu ein Konto im Minus: deckt jeden Nachrichten-Code ab. */
function staende(): Spielstand[] {
  const liste: Spielstand[] = STARTPROFIL_IDS.map((profilId) => {
    let s = neuesSpiel({ profilId, seed: SEED });
    s = weiter(s, { typ: 'BIS_DATUM', ziel: plusMonate(s.uhr.monat, 14) }).stand;
    return s;
  });
  let minus = neuesSpiel({
    profilId: 'S6',
    seed: SEED,
    eigeneAngaben: {
      nettoMonatCent: 100_000,
      lebenshaltungMonatCent: 250_000,
      eigenkapitalCent: 10_000,
      regionId: 'R13',
      regionArs: '05315',
      regionName: 'Köln',
      haushalt: 'SINGLE',
    },
  });
  minus = weiter(minus, { typ: 'MONAT' }).stand;
  liste.push(minus);
  return liste;
}

describe('Texte zum Spielzustand', () => {
  const codes = Object.keys(NACHRICHT_TEXTE) as NachrichtCode[];

  it('jeder Nachrichten-Code, der im Spiel vorkommt, hat Titel und Text ohne verbotene Zeichen', () => {
    const gesehen = new Set<NachrichtCode>();
    for (const s of staende()) {
      for (const n of Object.values(s.posteingang)) {
        const t = NACHRICHT_TEXTE[n.code];
        expect(t, n.code).toBeDefined();
        gesehen.add(n.code);
        sauber(t.titel(n));
        for (const absatz of t.text(n, s)) sauber(absatz);
        sauber(statusText(n));
        for (const o of n.optionen ?? []) {
          expect(OPTION_TEXTE[o], o).toBeDefined();
          sauber(OPTION_TEXTE[o] as string);
        }
      }
    }
    expect([...gesehen].sort()).toEqual([...codes].sort());
  });

  it('Profile S1 bis S6 haben Namen und Kurzbeschreibung', () => {
    for (const id of STARTPROFIL_IDS) {
      sauber(PROFIL_TEXTE[id].name);
      sauber(PROFIL_TEXTE[id].kurz);
    }
  });

  it('Fehler- und Ladetexte sind vollständig und sauber', () => {
    const fehler: FehlerCode[] = [
      'MONAT_FALSCH',
      'ID_FALSCH',
      'NACHRICHT_UNBEKANNT',
      'NICHT_OFFEN',
      'OPTION_UNBEKANNT',
      'BETRAG_UNGUELTIG',
      'BETRAG_ZU_HOCH',
    ];
    for (const f of fehler) sauber(FEHLER_TEXTE[f]);
    for (const t of Object.values(LADEFEHLER_TEXTE)) sauber(t);
    sauber(LOESCHFEHLER_TEXT);
    expect(LOESCHFEHLER_TEXT).toMatch(/^Der Spielstand ließ sich nicht löschen\. /);
    const gruende: Exclude<LadeGrund, 'KEIN_SPIEL'>[] = ['PRUEFSUMME', 'SCHEMA', 'REGELSTAND'];
    for (const g of gruende) expect(LADEFEHLER_TEXTE[g]).toBeTruthy();
    expect(LADEFEHLER_TEXTE.REGELSTAND).toContain('Regelstand');
  });

  it('Meldung nach Weiter nennt Monate und Grund', () => {
    const basis: WeiterMeldung = {
      nr: 1,
      modus: 'BIS_EREIGNIS',
      simulierteMonate: 4,
      stoppGrund: 'ENTSCHEIDUNG',
      monat: monthIndex(2027, 3),
      kontostandCent: 100,
    };
    expect(weiterMeldungText(basis).text).toBe(
      '4 Monate simuliert. Gestoppt, weil eine Entscheidung auf dich wartet.',
    );
    expect(weiterMeldungText({ ...basis, modus: 'BIS_DATUM', stoppGrund: 'ZIEL' }).text).toBe(
      '4 Monate simuliert. Gestoppt, weil März 2027 erreicht ist.',
    );
    const einMonat = weiterMeldungText({
      ...basis,
      modus: 'MONAT',
      simulierteMonate: 1,
      kontostandCent: 4_575_000,
    });
    expect(einMonat.sichtbar).toBe(false);
    expect(einMonat.text).toBe('Februar 2027 abgeschlossen. Kontostand 45.750,00 €.');
    for (const grund of ['ENTSCHEIDUNG', 'ZIEL', 'LIMIT'] as const) {
      sauber(weiterMeldungText({ ...basis, stoppGrund: grund }).text);
    }
  });
});
