import { describe, expect, it } from 'vitest';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, reichesSpiel, weltMit } from '../testhelfer/bestand.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { kapitelAbgeschlossen, type Lernziel, lernzielStand } from './lernziele.ts';
import { einheitenLeeren, fuehreMusterAktionAus, type MusterAktion, MusterFehler } from './musterloesung.ts';

const WELT = weltMit(MPB_GILT);

function lauf(s: Spielstand, skript: readonly MusterAktion[]): Spielstand {
  let x = s;
  for (const a of skript) x = fuehreMusterAktionAus(x, WELT, a).stand;
  return x;
}

const KAUF: MusterAktion[] = [
  { aktion: 'ANGEBOT_WAEHLEN' },
  { aktion: 'BESICHTIGEN' },
  { aktion: 'UNTERLAGEN_ANFORDERN' },
  { aktion: 'KAUFANGEBOT' },
  { aktion: 'KREDIT_ANFRAGEN', beleihungBp: 5_000, zinsbindungJahre: 10, tilgungBp: 200 },
  { aktion: 'WARTEN', bis: 'KREDITANTWORT', hoechstensMonate: 6 },
  { aktion: 'KREDIT_ANNEHMEN' },
  { aktion: 'WARTEN', bis: 'NOTARTERMIN', hoechstensMonate: 8 },
  { aktion: 'BEURKUNDEN' },
  { aktion: 'WARTEN', bis: 'UEBERGABE', hoechstensMonate: 8 },
];

describe('Musterlösung im Kern (Testwelt)', () => {
  it('Kauf: Skript erreicht Objekt und Darlehen, Hash ist reproduzierbar', () => {
    const start = reichesSpiel(WELT);
    const a = lauf(start, KAUF);
    const b = lauf(start, KAUF);
    expect(spielstandHash(a)).toBe(spielstandHash(b));
    const ziele: Lernziel[] = [
      { id: 'A', bedingung: { typ: 'OBJEKT_ERWORBEN', min: 1 }, sorgfalt: false },
      { id: 'B', bedingung: { typ: 'PRUEFSCHRITTE_VOR_KAUF' }, sorgfalt: true },
    ];
    expect(lernzielStand(a, ziele).map((z) => z.erreicht)).toEqual([true, true]);
    expect(lernzielStand(start, ziele).map((z) => z.erreicht)).toEqual([false, false]);
    expect(kapitelAbgeschlossen(a, ziele)).toBe(true);
    expect(pruefeInvarianten(a)).toEqual([]);
  });

  it('Informationsaktionen erfüllen kein Ziel außer dem Sorgfaltsziel', () => {
    const start = reichesSpiel(WELT);
    const info = lauf(start, KAUF.slice(0, 3));
    const ziele: Lernziel[] = [
      { id: 'A', bedingung: { typ: 'OBJEKT_ERWORBEN', min: 1 }, sorgfalt: false },
      { id: 'B', bedingung: { typ: 'DARLEHEN_AUSGEZAHLT' }, sorgfalt: false },
      { id: 'C', bedingung: { typ: 'PRUEFSCHRITTE_VOR_KAUF' }, sorgfalt: true },
    ];
    // ohne Kaufangebot gibt es noch keinen Kauf, den die Prüfschritte „vorher“ gemacht haben
    expect(lernzielStand(info, ziele).map((z) => z.erreicht)).toEqual([false, false, false]);
    expect(kapitelAbgeschlossen(info, ziele)).toBe(false);
  });

  it('Fehlschlag nennt die Aktion', () => {
    const start = reichesSpiel(WELT);
    expect(() => fuehreMusterAktionAus(start, WELT, { aktion: 'BESICHTIGEN' })).toThrowError(MusterFehler);
  });

  it('Vermieten: leere Wohnung, inserieren an der Mietgrenze, Bewerber prüfen, Vertrag mit Kaution', () => {
    const start = reichesSpiel(WELT);
    const mitObjekt = einheitenLeeren(lauf(start, KAUF));
    const s = lauf(mitObjekt, [
      { aktion: 'INSERIEREN' },
      { aktion: 'WARTEN', bis: 'BEWERBER', hoechstensMonate: 8 },
      { aktion: 'BEWERBER_PRUEFEN' },
      { aktion: 'WARTEN', bis: 'PRUEFUNG', hoechstensMonate: 4 },
      { aktion: 'MIETVERTRAG_SCHLIESSEN' },
      { aktion: 'WARTEN', bis: 'MIETBEGINN', hoechstensMonate: 4 },
    ]);
    const ziele: Lernziel[] = [
      { id: 'A', bedingung: { typ: 'MIETVERTRAG_AKTIV' }, sorgfalt: false },
      { id: 'B', bedingung: { typ: 'KAUTION_HINTERLEGT' }, sorgfalt: false },
    ];
    expect(lernzielStand(mitObjekt, ziele).map((z) => z.erreicht)).toEqual([false, false]);
    expect(lernzielStand(s, ziele).map((z) => z.erreicht)).toEqual([true, true]);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Haushalt und Kreditrahmen (K1): Lebenshaltung gesetzt, Antrag beantwortet', () => {
    const start = reichesSpiel(WELT);
    const s = lauf(start, [
      { aktion: 'HAUSHALT_BESTAETIGEN' },
      { aktion: 'ANGEBOT_WAEHLEN' },
      { aktion: 'KREDIT_ANFRAGEN', beleihungBp: 5_000, zinsbindungJahre: 10, tilgungBp: 200 },
      { aktion: 'WARTEN', bis: 'KREDITANTWORT', hoechstensMonate: 6 },
    ]);
    const ziele: Lernziel[] = [
      { id: 'A', bedingung: { typ: 'LEBENSHALTUNG_GESETZT' }, sorgfalt: false },
      { id: 'B', bedingung: { typ: 'KREDITANTRAG_BEANTWORTET' }, sorgfalt: false },
    ];
    expect(lernzielStand(start, ziele).map((z) => z.erreicht)).toEqual([false, false]);
    expect(lernzielStand(s, ziele).map((z) => z.erreicht)).toEqual([true, true]);
  });

  it('Prüfschritte zählen für das gekaufte Objekt, auch wenn vorher ein anderes Angebot abgegeben wurde', () => {
    const a = lauf(reichesSpiel(WELT), KAUF);
    const echt = a.befehlslog.find((b) => b.typ === 'kaufangebot');
    if (echt?.typ !== 'kaufangebot') throw new Error('Kaufangebot fehlt');
    // ein früheres, schnelles Angebot für ein anderes Objekt ohne Prüfschritte
    const frueher = { ...echt, id: 'frueher', dealId: 'ANDERER_DEAL' };
    const mit: Spielstand = { ...a, befehlslog: [frueher, ...a.befehlslog] };
    const ziele: Lernziel[] = [{ id: 'B', bedingung: { typ: 'PRUEFSCHRITTE_VOR_KAUF' }, sorgfalt: true }];
    expect(lernzielStand(mit, ziele)[0]?.erreicht).toBe(true);
  });

  it('ein Kreditantrag, der ohne Antwort der Bank abläuft, gilt nicht als beantwortet', () => {
    const s = lauf(reichesSpiel(WELT), [
      { aktion: 'ANGEBOT_WAEHLEN' },
      { aktion: 'KREDIT_ANFRAGEN', beleihungBp: 5_000, zinsbindungJahre: 10, tilgungBp: 200 },
    ]);
    const antraege = Object.fromEntries(
      Object.entries(s.bank.antraege).map(([id, k]) => [id, { ...k, status: 'ABGELAUFEN' as const }]),
    );
    const abgelaufen: Spielstand = { ...s, bank: { ...s.bank, antraege } };
    const ziele: Lernziel[] = [{ id: 'B', bedingung: { typ: 'KREDITANTRAG_BEANTWORTET' }, sorgfalt: false }];
    expect(Object.keys(antraege)).not.toHaveLength(0);
    expect(lernzielStand(abgelaufen, ziele)[0]?.erreicht).toBe(false);
  });
});
