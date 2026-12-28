import { szenarioPerId } from '@immo/data';
import {
  aktiveAngebotIds,
  anwenden,
  befehl,
  type FehlerCode,
  monatsSchritt,
  monthIndex,
  type Nachricht,
  type NachrichtCode,
  neuesSpiel,
  plusMonate,
  type Spielstand,
  STARTPROFIL_IDS,
  weiter,
} from '@immo/sim-core';
import type { LadeGrund } from '@immo/storage';
import { describe, expect, it } from 'vitest';
import { historischesSpiel } from './marktreihen.ts';
import type { WeiterMeldung } from './store.ts';
import {
  FEHLER_TEXTE,
  flaeche,
  LADEFEHLER_TEXTE,
  LOESCHFEHLER_TEXT,
  NACHRICHT_TEXTE,
  OPTION_TEXTE,
  PROFIL_TEXTE,
  statusText,
  weiterMeldungText,
} from './texte.ts';
import { weltDerApp } from './welt.ts';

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
  liste.push(...pruefStaende());
  // S5 mit Welt: die geerbte Wohnung steht im Startbestand.
  liste.push(neuesSpiel({ profilId: 'S5', seed: SEED, welt: weltDerApp() }));
  return liste;
}

/** Besichtigung und Unterlagen mit Ergebnis, dazu ein Angebot, das während der Prüfung weggekauft wird. */
function pruefStaende(): Spielstand[] {
  const welt = weltDerApp();
  let s = neuesSpiel({ profilId: 'S1', seed: SEED, welt });
  const [id, weg] = aktiveAngebotIds(s, s.spieler.regionId) as [string, string];
  s = anwenden(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: id }));
  s = anwenden(s, befehl(s, { typ: 'unterlagenAnfordern', angebotId: id }));
  s = anwenden(s, befehl(s, { typ: 'besichtigungBuchen', angebotId: weg }));
  const a = s.angebote[weg];
  if (a) s = { ...s, angebote: { ...s.angebote, [weg]: { ...a, status: 'WEGGEKAUFT' } } };
  for (let i = 0; i < 3; i++) s = monatsSchritt(s, welt);
  return [s];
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
    // Codes des Kaufprozesses (Z7) kommen in diesen Testständen nicht vor; ihre Texte prüft `kaufTexte.test.ts`.
    const kauf = new Set<NachrichtCode>([
      // ZP: Suchaufträge, Text prüft `suchauftraege/ansicht.test.ts`.
      'SUCHAUFTRAG_TREFFER',
      'BANK_ANTWORT',
      'BANK_RUECKFRAGE',
      'ZUSAGE_LAEUFT_AB',
      'VERKAEUFER_ANTWORT',
      'NOTARENTWURF',
      'KAUFPREIS_FAELLIG',
      'UEBERGABE',
      'DEAL_VERLOREN',
      // Z8: Vermietung, Texte prüft der Test „Vermietungstexte“ unten.
      'BEWERBER_EINGANG',
      'BEWERBER_PRUEFUNG_ERGEBNIS',
      'MIETVERTRAG_BEGINNT',
      'MIETE_FEHLT',
      'KAUF_REVIEW',
      // Z9: Mieter-Lebenszyklus, Texte prüft „Vermietungstexte“ (Z9) unten.
      'MIETER_VERZUG',
      'MIETER_AUSFALL',
      'MIETER_ZAHLT_NACH',
      'MIETER_KUENDIGT',
      'MIETER_AUSZUG',
      'MIETERHOEHUNG_ABGELEHNT',
      'MIETERHOEHUNG_WIRKT',
      // Z10: Betriebskosten und WEG, Texte prüft „Betriebskosten- und WEG-Texte“ unten.
      'NKA_ERSTELLEN',
      'NKA_FRIST_DROHT',
      'NKA_ZUGEGANGEN',
      'NKA_WIDERSPRUCH',
      'NKA_FRIST_VERSTRICHEN',
      'VORAUSZAHLUNG_ANGEPASST',
      'WEG_EINLADUNG',
      'WEG_BESCHLUSS',
      'SONDERUMLAGE_FAELLIG',
      // Z11: Katalog-Ereignis, Texte kommen aus `texte/ereignisse.ts` (T7).
      'EREIGNIS',
      // Z12: Steuer, Texte prüft „Steuertexte“ unten.
      'STEUERERKLAERUNG_FAELLIG',
      'STEUERSCHAETZUNG',
      'STEUERBESCHEID',
      'STEUERAENDERUNG',
      // Z13: Verwalter mahnt (Text im Test „Vermietungstexte“ ergänzt).
      'VERWALTER_MAHNUNG',
      // Z15: Anschlussfinanzierung, Texte prüft `anschlussTexte.test.ts`.
      'ANSCHLUSS_FENSTER',
      'ANSCHLUSS_STANDARDFOLGE',
      'ANSCHLUSS_WIRKT',
      // Z16: Gutachten und Verkauf, Texte in `spiel/texte.ts`.
      'GUTACHTEN_FERTIG',
      'VERKAUF_GEBOT',
      'VERKAUF_ABSPRUNG',
      'VERKAUF_FINANZIERUNG_GESCHEITERT',
      'VERKAUF_VOLLZOGEN',
      // Z17: Krise, Stufenwechsel kommen im Teststand vor, Bank und Ende prüft „Krisentexte“ unten.
      'KRISE_BANK',
      'KRISE_ENDE',
      // Z17: „Region kippt“ erscheint nur nach einem Phasenwechsel, Text prüft „Krisentexte“ unten.
      'REGION_KIPPT',
      // Z19: nur in historischen Szenarien, Texte prüft „Szenariotexte“ unten.
      'MARKTLAGE',
      'POLITIK',
      // Netzwerk: Hinweis eines Kontakts, Texte prüft „Netzwerktexte“ unten.
      'NETZWERK_HINWEIS',
      // ZF: Mängel und Gutachter, Texte prüft „Mängeltexte“ unten.
      'GUTACHTER_ERGEBNIS',
      'MANGEL_ENTDECKT',
      'MANGEL_BEHOBEN',
      // S5 vor dem 22.12.2026, nur noch in alten Spielständen; Text prüft „Geerbte Wohnung“ unten.
      'ERBE_ETW_FOLGT',
    ]);
    expect([...gesehen].sort()).toEqual(codes.filter((c) => !kauf.has(c)).sort());
  });

  it('Geerbte Wohnung (S5): neue Spiele nennen Objekt und Steuerfolge, alte Spielstände sagen, dass sie fehlt', () => {
    const s = neuesSpiel({ profilId: 'S5', seed: SEED, welt: weltDerApp() });
    const n = Object.values(s.posteingang).find((x) => x.code === 'ERBE_ETW') as Nachricht;
    const neu = NACHRICHT_TEXTE.ERBE_ETW.text(n, s).join(' ');
    expect(neu).toContain('Eigentumswohnung in Bremen geerbt');
    expect(neu).toContain('Er hat im November 2011 gekauft');
    const alt = NACHRICHT_TEXTE.ERBE_ETW_FOLGT.text({ ...n, code: 'ERBE_ETW_FOLGT' }, s);
    for (const absatz of alt) sauber(absatz);
    expect(alt.join(' ')).toContain('In diesem Spielstand steht sie nicht im Bestand');
  });

  it('Szenariotexte (Z19): Marktlage mit Quelle und Werten bis heute, Politik je Phase ohne verbotene Zeichen', () => {
    const sz = szenarioPerId('h4-zinswende');
    if (!sz) throw new Error('H4 fehlt');
    let s = historischesSpiel(sz, weltDerApp(), '0123456789abcdef0123456789abcdef');
    for (let i = 0; i < 6; i++) s = monatsSchritt(s, weltDerApp());
    const markt = Object.values(s.posteingang).filter((n) => n.code === 'MARKTLAGE');
    expect(markt.length).toBeGreaterThanOrEqual(2);
    for (const n of markt) {
      const t = NACHRICHT_TEXTE.MARKTLAGE.text(n, s);
      for (const a of [NACHRICHT_TEXTE.MARKTLAGE.titel(n), ...t]) sauber(a);
      expect(t.at(-1)).toContain('Quelle: Deutsche Bundesbank');
      expect(t[0]).toContain('Bauzins');
    }
    const politik = Object.values(s.posteingang).filter((n) => n.code === 'POLITIK');
    expect(politik.map((n) => n.params.id)).toEqual(['geg-2024']);
    for (const n of politik) {
      const t = NACHRICHT_TEXTE.POLITIK.text(n, s);
      for (const a of [NACHRICHT_TEXTE.POLITIK.titel(n), ...t]) sauber(a);
      expect(t[0]).toMatch(/^Angekündigt, nicht beschlossen/);
    }
  });

  it('Netzwerktexte: Hinweis von Makler und Bankberater, die Bank sagt damit nichts zu (INV-14)', () => {
    const [s] = staende();
    if (!s) throw new Error('kein Stand');
    for (const rolle of ['MAKLER', 'BANKBERATER']) {
      const n = {
        id: 'x',
        monat: s.uhr.monat,
        gelesen: false,
        stoppt: false,
        status: 'INFO' as const,
        code: 'NETZWERK_HINWEIS' as const,
        params: { rolle, name: 'A. Behrens', regionName: 'Bremen', angebotId: 'A-R01-330-901' },
      };
      sauber(NACHRICHT_TEXTE.NETZWERK_HINWEIS.titel(n));
      const t = NACHRICHT_TEXTE.NETZWERK_HINWEIS.text(n, s);
      for (const a of t) sauber(a);
      expect(t.join(' ')).toContain(rolle === 'MAKLER' ? 'Maklerprovision' : 'keine Zusage der Bank');
    }
  });

  it('Mängeltexte (ZF): jeder Mangel und jeder Fund hat Titel, Kosten und einen Rückblick ohne verbotene Zeichen', () => {
    const [s] = staende();
    if (!s) throw new Error('kein Stand');
    const basis = { id: 'x', monat: s.uhr.monat, gelesen: false, stoppt: false, status: 'INFO' as const };
    const faelle = [
      ['GEWERK', ['UEBERGABE']],
      ['FEUCHTE', ['MIETER', 'SELBST', 'GUTACHTEN', 'ABSCHLUSS']],
      ['SONDERUMLAGE', ['VERSAMMLUNG', 'GUTACHTEN', 'ABSCHLUSS']],
      ['BAULAST', ['KAEUFER', 'GUTACHTEN', 'ABSCHLUSS']],
      ['MIETRUECKSTAND', ['UEBERGABE']],
    ] as const;
    const text = (params: Nachricht['params']) => {
      const n = { ...basis, code: 'MANGEL_ENTDECKT' as const, params } as Nachricht;
      sauber(NACHRICHT_TEXTE.MANGEL_ENTDECKT.titel(n));
      const t = NACHRICHT_TEXTE.MANGEL_ENTDECKT.text(n, s);
      for (const a of t) sauber(a);
      return t.join(' ').replace(/[\u00a0\u202f]/g, ' ');
    };
    const akte = { besichtigt: 0, unterlagen: 0, gutachter: 0, hinweis: 0, vermietet: 1 };
    for (const [mangel, funde] of faelle)
      for (const durch of funde)
        for (const w of [
          akte,
          { ...akte, besichtigt: 1 },
          { ...akte, unterlagen: 1 },
          { ...akte, hinweis: 1 },
        ])
          expect(text({ objektId: 'O1', mangel, durch, kostenCent: 712_300, ...w })).toContain('7.123 €');
    // Der Rückblick nennt nur, was in der Akte steht, und wirft dir nichts vor, was du nicht wissen konntest.
    const feuchte = { objektId: 'O1', mangel: 'FEUCHTE', durch: 'MIETER', kostenCent: 700_000, ...akte };
    expect(text({ ...feuchte, besichtigt: 1, hinweis: 1 })).toContain('stand vor dem Kauf ein Hinweis');
    expect(text({ ...feuchte, besichtigt: 1 })).toContain('ist es dir nicht aufgefallen');
    expect(text({ ...feuchte, gutachter: 1 })).toContain('hatte es dir vor dem Kauf schon gesagt');
    expect(text(feuchte)).toContain('ohne Besichtigung gekauft');
    // Unterlagen (Z25): Der Satz nennt die Stelle und was du damit gemacht hattest; „nichts davon“ nur, wenn es nicht darin stand.
    const umlage = { objektId: 'O1', mangel: 'SONDERUMLAGE', durch: 'WEG', kostenCent: 700_000, ...akte };
    const papier = (papierStand: string, papierStelle: string, papierNr: number) =>
      text({ ...umlage, unterlagen: 1, papierStand, papierStelle, papierNr });
    expect(papier('UEBERLESEN', 'PROTOKOLL.MASSNAHME', 3)).toContain(
      'Es stand im Protokoll unter Tagesordnungspunkt 3. Du hattest das Protokoll gelesen und die Stelle nicht angestrichen.',
    );
    expect(papier('NICHT_GEOEFFNET', 'LASTEN.BAULAST', 0)).toContain(
      'Es stand im Baulastenverzeichnis. Du hattest Grundbuch und Lasten nicht geöffnet.',
    );
    expect(papier('NICHT_ABGESCHLOSSEN', 'MIETVERTRAG.EINHEIT.4', 4)).toContain(
      'Es stand in der Mieterliste bei Einheit 4. Du hattest die Stelle angestrichen, den Stapel aber nicht abgeschlossen.',
    );
    expect(papier('UEBERLESEN', 'MIETVERTRAG.ZAHLUNGEN', 0)).not.toContain('nichts');
    expect(text({ ...umlage, unterlagen: 1 })).toContain(
      'In den Unterlagen vor dem Kauf stand davon nichts.',
    );
    const behoben = { ...basis, code: 'MANGEL_BEHOBEN' as const, params: { objektId: 'O1' } } as Nachricht;
    for (const a of NACHRICHT_TEXTE.MANGEL_BEHOBEN.text(behoben, s)) sauber(a);
  });

  it('Bericht des Gutachters: mit und ohne Fund, Unterlagen nennen die Heizung nur grob', () => {
    const [s] = staende();
    if (!s) throw new Error('kein Stand');
    const basis = { id: 'x', monat: s.uhr.monat, gelesen: false, stoppt: false, status: 'INFO' as const };
    const p = { angebotId: 'A', EXPOSE_WOHNFLAECHE: 6_400 };
    const bericht = (params: Nachricht['params']) => {
      const t = NACHRICHT_TEXTE.GUTACHTER_ERGEBNIS.text(
        { ...basis, code: 'GUTACHTER_ERGEBNIS', params: { ...p, ...params } } as Nachricht,
        s,
      );
      for (const a of t) sauber(a);
      return t.join(' ');
    };
    expect(bericht({ GEWERKE: 0, FEUCHTE: 0 })).not.toContain('Verhandlung');
    expect(bericht({ GEWERKE: 900_000, FEUCHTE: 500_000 })).toContain('Verhandlung');
    const u = NACHRICHT_TEXTE.UNTERLAGEN_ERGEBNIS.text(
      {
        ...basis,
        code: 'UNTERLAGEN_ERGEBNIS',
        params: { ...p, WOHNFLAECHE: 6_400, IST_MIETE: 50_000, GEWERKE_VON: 600_000, GEWERKE_BIS: 1_400_000 },
      } as Nachricht,
      s,
    );
    for (const a of u) sauber(a);
    expect(u.join(' ')).toContain('steht nicht in den Papieren');
    // Nachricht aus einem Spielstand vor ZR ohne Befund: kein „bis zu 0 €“.
    const alt = NACHRICHT_TEXTE.UNTERLAGEN_ERGEBNIS.text(
      {
        ...basis,
        code: 'UNTERLAGEN_ERGEBNIS',
        params: { ...p, WOHNFLAECHE: 6_400, IST_MIETE: 50_000, GEWERKE_VON: 0, GEWERKE_BIS: 0 },
      } as Nachricht,
      s,
    );
    expect(alt.join(' ')).toContain('keinen großen Sanierungsbedarf');
    const besichtigung = (params: Nachricht['params']) =>
      NACHRICHT_TEXTE.BESICHTIGUNG_ERGEBNIS.text(
        { ...basis, code: 'BESICHTIGUNG_ERGEBNIS', params: { ...p, ...params } } as Nachricht,
        s,
      ).join(' ');
    const check = besichtigung({ objektart: 'MFH', zeichen: 'DACH,BAD' });
    sauber(check);
    expect(check).toContain('das Haus nach deiner Checkliste');
    expect(check).toContain('Dach und Bad');
    expect(besichtigung({ objektart: 'ETW', zeichen: '' })).toContain('Aufgefallen ist dir nichts');
    expect(besichtigung({})).not.toContain('Checkliste');
  });

  it('Krisentexte: jede Stufe, jeder Schritt der Bank und das Ende sind sachlich und ohne verbotene Zeichen', () => {
    const [s] = staende();
    if (!s) throw new Error('kein Stand');
    const basis = { id: 'x', monat: s.uhr.monat, gelesen: false, stoppt: false, status: 'INFO' as const };
    for (const stufeNr of [0, 1, 2, 3, 4]) {
      const n = { ...basis, code: 'KRISE_STUFE' as const, params: { stufeNr } };
      sauber(NACHRICHT_TEXTE.KRISE_STUFE.titel(n));
      const t = NACHRICHT_TEXTE.KRISE_STUFE.text(n, s);
      expect(t.length).toBeGreaterThan(0);
      for (const a of t) sauber(a);
    }
    for (const schritt of ['MAHNUNG', 'NACHFRIST', 'KUENDIGUNG', 'VERWERTUNG', 'ENTSPANNUNG']) {
      const n = { ...basis, code: 'KRISE_BANK' as const, params: { schritt } };
      sauber(NACHRICHT_TEXTE.KRISE_BANK.titel(n));
      for (const a of NACHRICHT_TEXTE.KRISE_BANK.text(n, s)) sauber(a);
    }
    for (const phase of ['ERHOLUNG', 'BOOM', 'UEBERHITZUNG', 'KORREKTUR', 'TAL']) {
      const n = { ...basis, code: 'REGION_KIPPT' as const, params: { name: 'Bremen', phase } };
      sauber(NACHRICHT_TEXTE.REGION_KIPPT.titel(n));
      for (const a of NACHRICHT_TEXTE.REGION_KIPPT.text(n, s)) sauber(a);
    }
    const ende = { ...basis, code: 'KRISE_ENDE' as const, params: {} };
    sauber(NACHRICHT_TEXTE.KRISE_ENDE.titel(ende));
    for (const a of NACHRICHT_TEXTE.KRISE_ENDE.text(ende, s)) sauber(a);
  });

  it('Prüfnachrichten nennen Unterschiede zum Exposé mit Einheit', () => {
    expect(flaeche(6_400)).toBe('64\u00a0m²');
    expect(flaeche(6_120)).toBe('61,2\u00a0m²');
    const [s] = pruefStaende();
    if (!s) throw new Error('kein Stand');
    const unterlagen = Object.values(s.posteingang).find((n) => n.code === 'UNTERLAGEN_ERGEBNIS');
    if (!unterlagen) throw new Error('keine Unterlagen-Nachricht');
    const text = NACHRICHT_TEXTE.UNTERLAGEN_ERGEBNIS.text(unterlagen, s).join(' ');
    expect(text).toContain(
      `Wohnfläche laut Unterlagen (Aufmaß nach WoFlV) ${flaeche(Number(unterlagen.params.WOHNFLAECHE))}`,
    );
    const weg = Object.values(s.posteingang).find((n) => n.code === 'ANGEBOT_NICHT_VERFUEGBAR');
    expect(weg && NACHRICHT_TEXTE.ANGEBOT_NICHT_VERFUEGBAR.text(weg, s).join(' ')).toContain(
      'Deine laufende Besichtigung endet damit. Die Kosten von 50,00\u00a0€ bleiben bei dir.',
    );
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
      'ANGEBOT_UNBEKANNT',
      'ANGEBOT_NICHT_AKTIV',
      'PRUEFUNG_LAEUFT',
      'PRUEFUNG_ERLEDIGT',
      'GELD_FEHLT',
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
    expect(einMonat.text).toBe('Februar 2027 abgeschlossen. Kontostand 45.750 €.');
    for (const grund of ['ENTSCHEIDUNG', 'ZIEL', 'LIMIT'] as const) {
      sauber(weiterMeldungText({ ...basis, stoppGrund: grund }).text);
    }
  });
});

describe('Vermietungstexte (Z8 und Z9)', () => {
  const s = neuesSpiel({ profilId: 'S1', seed: SEED });
  const basis = { monat: s.uhr.monat, gelesen: false, stoppt: false, status: 'INFO' as const };
  const faelle: [NachrichtCode, Record<string, number | string>][] = [
    ['BEWERBER_EINGANG', { einheitId: 'E1', anzahl: 1 }],
    ['BEWERBER_EINGANG', { einheitId: 'E1', anzahl: 3 }],
    ['BEWERBER_PRUEFUNG_ERGEBNIS', { bewerberId: 'B1', art: 'GEHALT', wert: 250_000, genauigkeitBp: 9_500 }],
    ['BEWERBER_PRUEFUNG_ERGEBNIS', { bewerberId: 'B1', art: 'SCHUFA', wert: 9_100, genauigkeitBp: 9_000 }],
    [
      'BEWERBER_PRUEFUNG_ERGEBNIS',
      { bewerberId: 'B1', art: 'VORVERMIETER', wert: 8_700, genauigkeitBp: 8_000 },
    ],
    ['MIETVERTRAG_BEGINNT', { einheitId: 'E1', kaltmieteCent: 62_000 }],
    ['MIETE_FEHLT', { rueckstandCent: 31_000 }],
    ['KAUF_REVIEW', { objektId: 'O1' }],
    ['MIETER_VERZUG', { mvId: 'MV1', rueckstandCent: 62_000 }],
    ['MIETERHOEHUNG_ABGELEHNT', { mvId: 'MV1', betragCent: 62_100, kostenCent: 80_000 }],
    ['MIETERHOEHUNG_WIRKT', { mvId: 'MV1', kaltmieteCent: 62_100, grundlage: 'VERGLEICHSMIETE_558' }],
    ['MIETERHOEHUNG_WIRKT', { mvId: 'MV1', kaltmieteCent: 54_000, grundlage: 'KLAGE_ABGEWIESEN' }],
    ['MIETER_AUSFALL', { mvId: 'MV1', rueckstandCent: 186_000 }],
    ['MIETER_ZAHLT_NACH', { mvId: 'MV1', betragCent: 62_000 }],
    ['VERWALTER_MAHNUNG', { mvId: 'MV1', rueckstandCent: 62_000 }],
    ['MIETER_KUENDIGT', { einheitId: 'E1', auszug: 311 }],
    ['MIETER_AUSZUG', { grund: 'MIETER', kautionCent: 186_000, verrechnetCent: 0, auszahlungCent: 186_000 }],
    [
      'MIETER_AUSZUG',
      { grund: 'VERZUG', kautionCent: 186_000, verrechnetCent: 100_000, auszahlungCent: 86_000 },
    ],
    [
      'MIETER_AUSZUG',
      { grund: 'RAEUMUNG', kautionCent: 186_000, verrechnetCent: 186_000, auszahlungCent: 0 },
    ],
  ];

  it.each(faelle)('%s hat Titel und Text ohne verbotene Zeichen', (code, params) => {
    const n = { ...basis, id: `${code}-test`, code, params };
    const t = NACHRICHT_TEXTE[code];
    sauber(t.titel(n));
    for (const absatz of t.text(n, s)) sauber(absatz);
  });
});

describe('Betriebskosten- und WEG-Texte (Z10)', () => {
  const s = neuesSpiel({ profilId: 'S1', seed: SEED });
  const basis = { monat: s.uhr.monat, gelesen: false, stoppt: false, status: 'INFO' as const };
  const abr = { abrechnungId: 'NKA-MV1-2027', mvId: 'MV1', einheitId: 'E1', jahr: 2027 };
  const faelle: [NachrichtCode, Record<string, number | string>][] = [
    ['NKA_ERSTELLEN', { ...abr, frist: 335 }],
    ['NKA_FRIST_DROHT', { ...abr, frist: 335 }],
    ['NKA_ZUGEGANGEN', { ...abr, nachforderungCent: 12_000, guthabenCent: 0, fristVerpasst: 0 }],
    ['NKA_ZUGEGANGEN', { ...abr, nachforderungCent: 0, guthabenCent: 8_000, fristVerpasst: 0 }],
    ['NKA_ZUGEGANGEN', { ...abr, nachforderungCent: 0, guthabenCent: 0, fristVerpasst: 1 }],
    ['NKA_WIDERSPRUCH', { ...abr, klasse: 'WEG_UEBERNAHME', positionId: 'VERWALTUNG', zuVielCent: 50_000 }],
    ['NKA_FRIST_VERSTRICHEN', { ...abr, guthabenCent: 0 }],
    ['NKA_FRIST_VERSTRICHEN', { ...abr, guthabenCent: 9_000 }],
    ['VORAUSZAHLUNG_ANGEPASST', { mvId: 'MV1', einheitId: 'E1', betragCent: 22_000, vorherCent: 18_000 }],
    ['WEG_EINLADUNG', { wegId: 'WEG-O1' }],
    ['WEG_BESCHLUSS', { wegId: 'WEG-O1' }],
    ['SONDERUMLAGE_FAELLIG', { wegId: 'WEG-O1', betragCent: 90_000 }],
  ];

  it.each(faelle)('%s hat Titel und Text ohne verbotene Zeichen', (code, params) => {
    const n = { ...basis, id: `${code}-test`, code, params };
    const t = NACHRICHT_TEXTE[code];
    sauber(t.titel(n));
    for (const absatz of t.text(n, s)) sauber(absatz);
  });
});

describe('Steuertexte (Z12)', () => {
  const s = neuesSpiel({ profilId: 'S1', seed: SEED });
  const basis = { monat: s.uhr.monat, gelesen: false, stoppt: false, status: 'INFO' as const };
  const faelle: [NachrichtCode, Record<string, number | string>][] = [
    ['STEUERERKLAERUNG_FAELLIG', { jahr: 2027, frist: 343, wirkungCent: 120_000 }],
    ['STEUERERKLAERUNG_FAELLIG', { jahr: 2027, frist: 343, wirkungCent: -90_000 }],
    ['STEUERERKLAERUNG_FAELLIG', { jahr: 2027, frist: 343, wirkungCent: 0 }],
    ['STEUERSCHAETZUNG', { jahr: 2027, bescheidMonat: 346, wirkungCent: 50_000, summeVvCent: 120_000 }],
    [
      'STEUERBESCHEID',
      { jahr: 2027, art: 'ERST', saldoCent: 210_000, festgesetztCent: 210_000, vorherCent: 0 },
    ],
    [
      'STEUERBESCHEID',
      { jahr: 2027, art: 'ERST', saldoCent: -90_000, festgesetztCent: -90_000, vorherCent: 0 },
    ],
    ['STEUERBESCHEID', { jahr: 2027, art: 'ERST', saldoCent: 0, festgesetztCent: 0, vorherCent: 0 }],
    [
      'STEUERBESCHEID',
      { jahr: 2027, art: 'SCHAETZUNG', saldoCent: 40_000, festgesetztCent: 40_000, vorherCent: 0 },
    ],
    [
      'STEUERBESCHEID',
      { jahr: 2027, art: 'AENDERUNG', saldoCent: 70_000, festgesetztCent: 90_000, vorherCent: 20_000 },
    ],
    ['STEUERAENDERUNG', { jahr: 2027, bescheidId: 'EST-2027-2', bescheidMonat: 350, saldoCent: 70_000 }],
    ['STEUERAENDERUNG', { jahr: 2027, bescheidId: 'EST-2027-2', bescheidMonat: 350, saldoCent: -5_000 }],
    ['JAHRESABSCHLUSS_VORAUS', { jahr: 2027, bereit: 348 }],
    ['JAHRESABSCHLUSS_BEREIT', { jahr: 2027, objekte: 1, vermoegenCent: 25_000_000 }],
    ['JAHRESABSCHLUSS_BEREIT', { jahr: 2027, objekte: 0, vermoegenCent: 2_000_000 }],
  ];

  it.each(faelle)('%s hat Titel und Text ohne verbotene Zeichen', (code, params) => {
    const n = { ...basis, id: `${code}-test`, code, params };
    const t = NACHRICHT_TEXTE[code];
    sauber(t.titel(n));
    for (const absatz of t.text(n, s)) sauber(absatz);
  });
});
