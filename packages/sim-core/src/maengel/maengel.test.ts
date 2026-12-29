/**
 * Folgen übersehener Mängel (Sprint ZF): Was du beim Kauf nicht gesehen hast, kommt als Geld, Nachricht und Wert zurück.
 */
import { describe, expect, it } from 'vitest';
import { leeresWissen } from '../akquise/aufdeckung.ts';
import type { Angebot, Mangel } from '../angebote/typen.ts';
import { befehl, validieren } from '../befehle/befehle.ts';
import type { Objekt } from '../bestand/typen.ts';
import { sichtSpieler, sichtWahr } from '../bewertung/sichten.ts';
import { neuerStapel } from '../dokumente/logik.ts';
import { dokumenteSicht } from '../dokumente/select.ts';
import { bauteilVon } from '../gebaeude/bauteile.ts';
import { wertzuwachsCent } from '../gebaeude/massnahmen.ts';
import { bauteilSichten, gebaeudeOrNull, mangelMinderungBp } from '../gebaeude/select.ts';
import type { Bauprojekt, Gebaeude } from '../gebaeude/typen.ts';
import { cents } from '../kern/geld.ts';
import { jahrVon, type MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { objektDetail } from '../projektion/objektDetail.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { MPB_GILT, monate, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import { uebernahmenMfhAnlegen } from '../vermietung/uebernahme.ts';
import { pruefeDeckung } from '../versicherung/deckung.ts';
import { regionStatisch } from '../welt/typen.ts';
import { schnappschuss } from '../zeit/jahresabschluss.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { feuchteRateBp, maengelBeiUebergabe } from './logik.ts';
import { bekannteMaengel } from './select.ts';

const WELT = weltMit(MPB_GILT);
const STATISCH = regionStatisch(WELT, 'R01');
const KOSTEN = cents(1_500_000);
const M = {
  FEUCHTE: { code: 'FEUCHTE', kostenCent: KOSTEN },
  GEWERK: { code: 'GEWERK', kostenCent: KOSTEN, bauteil: 'HEIZUNG' },
  SONDERUMLAGE: { code: 'SONDERUMLAGE', kostenCent: KOSTEN, bauteil: 'DACH' },
  BAULAST: { code: 'BAULAST', kostenCent: KOSTEN },
  MIETRUECKSTAND: { code: 'MIETRUECKSTAND', kostenCent: KOSTEN },
} as const satisfies Record<string, Mangel>;

const kauf = (...maengel: Mangel[]) => startMitObjekt(WELT, undefined, 'ETW', maengel);
const objekt = (s: Spielstand) => s.objekte.O1 as Objekt;
const mangel = (s: Spielstand) => objekt(s).maengel?.[0];
const post = (s: Spielstand, code: Nachricht['code']) =>
  Object.values(s.posteingang).filter((n) => n.code === code);
const mitStatus = (s: Spielstand, status: 'VERDECKT' | 'BEKANNT' | 'AKUT'): Spielstand => ({
  ...s,
  objekte: {
    O1: {
      ...objekt(s),
      maengel: (objekt(s).maengel ?? []).map((m) => ({
        ...m,
        status,
        ...(status === 'VERDECKT' ? {} : { entdeckt: { monat: s.uhr.monat, durch: 'SELBST' as const } }),
      })),
    },
  },
});

describe('Übergabe', () => {
  it('Heizung und Mietkonto zeigen sich sofort, Feuchte, Sonderumlage und Baulast bleiben verdeckt', () => {
    const liste = maengelBeiUebergabe({ maengel: Object.values(M) }, undefined, 12 as MonthIndex);
    expect(Object.fromEntries(liste.map((m) => [m.code, m.status]))).toEqual({
      FEUCHTE: 'VERDECKT',
      GEWERK: 'BEKANNT',
      SONDERUMLAGE: 'VERDECKT',
      BAULAST: 'VERDECKT',
      MIETRUECKSTAND: 'ERLEDIGT',
    });
  });

  it('was du vor dem Kauf belegt hast, kennst du auch danach', () => {
    const befunde = { FEUCHTE: KOSTEN, BAULAST: KOSTEN };
    const liste = maengelBeiUebergabe({ maengel: Object.values(M) }, befunde, 12 as MonthIndex);
    for (const m of liste.filter((x) => x.code === 'FEUCHTE' || x.code === 'BAULAST'))
      expect(m).toMatchObject({ status: 'BEKANNT', entdeckt: { monat: 12, durch: 'PRUEFUNG' } });
  });

  it('die Nachricht nennt Kosten, Bauteil und welche Prüfschritte fehlten', () => {
    const [n, ...rest] = post(kauf(M.GEWERK), 'MANGEL_ENTDECKT');
    expect(rest).toEqual([]);
    expect(n?.params).toMatchObject({
      mangel: 'GEWERK',
      durch: 'UEBERGABE',
      kostenCent: KOSTEN,
      bauteil: 'HEIZUNG',
      besichtigt: 0,
      unterlagen: 0,
      gutachter: 0,
      hinweis: 0,
    });
  });

  it('ohne Mängel ist kein geprüftes Bauteil kurz nach dem Kauf fällig', () => {
    const g = gebaeudeOrNull(monate(kauf(), WELT, 1), 'O1');
    for (const typ of ['DACH', 'FASSADE', 'FENSTER', 'HEIZUNG', 'LEITUNGEN', 'ELEKTRIK'] as const) {
      const b = bauteilVon(g as NonNullable<typeof g>, typ);
      expect(b.mangel).toBeUndefined();
      expect(b.restnutzungWahrMonate).toBeGreaterThanOrEqual(pw('mangel.start.restMindest') - 1);
    }
  });
});

describe('Folgen kosten Geld', () => {
  it('Sonderumlage mit gelesenem Protokoll: Die Nachricht nennt den Punkt und dass du ihn überlesen hattest (Z25)', () => {
    const s = kauf(M.SONDERUMLAGE);
    const id = objekt(s).angebotId;
    const d = neuerStapel(objekt(s).nlw, 2);
    const gelesen: Spielstand = {
      ...s,
      wissen: {
        ...s.wissen,
        [id]: {
          ...(s.wissen[id] ?? leeresWissen()),
          dokumente: { ...d, offen: false, selbst: true, gelesen: ['PROTOKOLL'] },
        },
      },
    };
    const [n] = post(monate(gelesen, WELT, 24), 'MANGEL_ENTDECKT');
    expect(n?.params).toMatchObject({ papierStand: 'UEBERLESEN', papierStelle: 'PROTOKOLL.MASSNAHME' });
    // Dieselbe Stelle, die nach dem Kauf auch die Seite Unterlagen als überlesen zeigt (Q27).
    const blatt = dokumenteSicht(gelesen, id)?.dokumente.find((x) => x.art === 'PROTOKOLL')?.blatt;
    const stelle = blatt?.stellen[Number(n?.params.papierNr) - 1];
    expect(stelle).toMatchObject({
      id: 'PROTOKOLL.MASSNAHME',
      aufloesung: { ueberlesen: true, urteil: 'WICHTIG' },
    });
  });

  it('Sonderumlage: Die Gemeinschaft beschließt das Dach, dein Anteil entspricht dem Mangel', () => {
    const mit = monate(kauf(M.SONDERUMLAGE), WELT, 24);
    const ohne = monate(kauf(), WELT, 24);
    expect(mangel(mit)).toMatchObject({ status: 'ERLEDIGT', entdeckt: { durch: 'VERSAMMLUNG' } });
    const differenz = ohne.konten.giroCent - mit.konten.giroCent;
    expect(differenz).toBeGreaterThan(KOSTEN * 0.75);
    expect(differenz).toBeLessThan(KOSTEN * 1.25);
    expect(pruefeInvarianten(mit)).toEqual([]);
  });

  it('Heizung: Austausch kostet den Mangelbetrag und erledigt ihn', () => {
    let s = monate(kauf(M.GEWERK), WELT, 1);
    s = tue(s, WELT, {
      typ: 'massnahmePlanen',
      objektId: 'O1',
      bauteil: 'HEIZUNG',
      umfang: 'INSTANDSETZUNG',
    });
    s = tue(s, WELT, { typ: 'angeboteEinholen', projektId: 'PRJ-O1-1' });
    s = tue(s, WELT, { typ: 'beauftragen', projektId: 'PRJ-O1-1', angebotNr: 1 });
    for (let i = 0; i < 24 && s.projekte['PRJ-O1-1']?.status !== 'ABGENOMMEN'; i++) s = monate(s, WELT, 1);
    expect(mangel(s)).toMatchObject({ status: 'ERLEDIGT', projektId: 'PRJ-O1-1' });
    const gezahlt = s.journal
      .filter((b) => b.objektId === 'O1' && (b.art === 'INSTANDHALTUNG' || b.art === 'MODERNISIERUNG'))
      .reduce((a, b) => a - b.betragCent, 0);
    expect(gezahlt).toBeGreaterThan(KOSTEN * 0.6);
    // INV-20: Die Reparatur holt den Abzug zurück, mehr nicht: Der Wert liegt höchstens beim mangelfreien Haus plus dem
    // Zuwachs, der über die Behebung hinausgeht.
    const p = s.projekte['PRJ-O1-1'] as Bauprojekt;
    const heil = { ...s, objekte: { O1: { ...objekt(s), maengel: [] } }, projekte: {} };
    expect(sichtWahr(s, STATISCH, 'O1') - sichtWahr(heil, STATISCH, 'O1')).toBe(
      Math.max(0, wertzuwachsCent(p) - KOSTEN),
    );
  });

  it.each([
    ['ELEKTRIK', 'ETW'],
    ['ELEKTRIK', 'MFH'],
    ['FENSTER', 'MFH'],
    ['DACH', 'MFH'],
  ] as const)('%s (%s): macht Ärger, der Austausch kostet und beendet ihn', (bauteil, art) => {
    const m: Mangel = { code: 'GEWERK', kostenCent: KOSTEN, bauteil };
    let s = startMitObjekt(WELT, undefined, art, [m]);
    expect(mangel(s)).toMatchObject({ status: 'BEKANNT', bauteil });
    for (let i = 0; i < 200 && mangel(s)?.status !== 'AKUT'; i++) s = monate(s, WELT, 1);
    expect(mangel(s)?.status).toBe('AKUT');
    if (bauteil === 'DACH') {
      // Der Schaden am eigenen Dach steht auf deiner Rechnung, nicht auf der einer Gemeinschaft.
      const x = Object.values(s.versicherung.schaeden).find((y) => y.bauteil === 'DACH');
      expect(x?.verschleiss).toBe(true);
      // Verschleiß zahlt auch eine laufende Gebäudeversicherung nicht.
      const police = { id: 'P', art: 'GEBAEUDE', abgeschlossenMonat: 0, selbstbehaltCent: 0, summeCent: 1e9 };
      const zustand = { monat: s.uhr.monat, leerstandMonate: 0, leerstandGemeldet: true, neuwertCent: 1e9 };
      expect(pruefeDeckung(x as never, [police] as never, zustand as never)).toMatchObject({
        gedeckt: false,
        grund: 'VERSCHLEISS',
      });
    } else {
      expect(mangelMinderungBp(s, 'O1')).toBe(pw(`mangel.gewerk.minderung.${bauteil}`));
      expect(post(s, 'MANGEL_ENTDECKT')).toHaveLength(2);
    }
    s = tue(s, WELT, { typ: 'massnahmePlanen', objektId: 'O1', bauteil, umfang: 'INSTANDSETZUNG' });
    s = tue(s, WELT, { typ: 'angeboteEinholen', projektId: 'PRJ-O1-1' });
    s = tue(s, WELT, { typ: 'beauftragen', projektId: 'PRJ-O1-1', angebotNr: 1 });
    for (let i = 0; i < 24 && s.projekte['PRJ-O1-1']?.status !== 'ABGENOMMEN'; i++) s = monate(s, WELT, 1);
    expect(mangel(s)).toMatchObject({ status: 'ERLEDIGT', projektId: 'PRJ-O1-1' });
    expect(mangelMinderungBp(s, 'O1')).toBe(0);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Feuchte: zeigt sich, mindert die Miete, die Sanierung kostet und behebt sie', () => {
    let s = kauf(M.FEUCHTE);
    for (let i = 0; i < 120 && mangel(s)?.status === 'VERDECKT'; i++) s = monate(s, WELT, 1);
    expect(mangel(s)?.status).toBe('AKUT');
    expect(['MIETER', 'SELBST']).toContain(mangel(s)?.entdeckt?.durch);
    expect(post(s, 'MANGEL_ENTDECKT')).toHaveLength(1);
    expect(mangelMinderungBp(s, 'O1')).toBe(pw('mangel.feuchte.minderung'));
    const vorher = s.konten.giroCent;
    s = tue(s, WELT, { typ: 'mangelBeheben', objektId: 'O1' });
    expect(s.konten.giroCent).toBe(vorher - KOSTEN);
    expect(validieren(s, befehl(s, { typ: 'mangelBeheben', objektId: 'O1' }), WELT)?.code).toBe(
      'MANGEL_IN_ARBEIT',
    );
    s = monate(s, WELT, pw('mangel.feuchte.dauer') + 1);
    expect(mangel(s)?.status).toBe('ERLEDIGT');
    expect(post(s, 'MANGEL_BEHOBEN')).toHaveLength(1);
    expect(mangelMinderungBp(s, 'O1')).toBe(0);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Feuchte wird in der Heizperiode häufiger sichtbar', () => {
    const januar = (12 * 2027) as MonthIndex;
    expect(feuchteRateBp(januar)).toBeGreaterThan(feuchteRateBp((januar + 6) as MonthIndex));
  });

  it('Mietrückstand: Der Mieter zahlt auch bei dir schlechter', () => {
    const s = kauf(M.MIETRUECKSTAND);
    const mieter = Object.values(s.mieter)[0];
    if (mieter) expect(mieter.latent.zahlungsneigungBp).toBeLessThanOrEqual(pw('mangel.rueckstand.neigung'));
    expect(mangel(s)?.status).toBe('ERLEDIGT');
  });

  it('Mietrückstand: Die alte Schuld bleibt beim Verkäufer, bei der Wohnung wie im Mehrfamilienhaus', () => {
    const etw = Object.values(kauf(M.MIETRUECKSTAND).mietvertraege);
    expect(etw.every((v) => v.rueckstandCent === 0 && v.unter === 'REGULAER')).toBe(true);
    const angebot = vieleAngebote(3_000).find((a) =>
      a.wahr.einheiten?.some((e) => e.rueckstandCent > 0 && e.istMieteCent > 0),
    ) as Angebot;
    const objektNeu = { id: 'O1', nlw: 330 as MonthIndex };
    const haus = uebernahmenMfhAnlegen({ seed: 'rueckstand', objekt: objektNeu, angebot, mvNr: 1 });
    haus.forEach((u, i) => {
      if (!u.vertrag) return;
      expect(u.vertrag).toMatchObject({ rueckstandCent: 0, unter: 'REGULAER' });
      if ((angebot.wahr.einheiten?.[i]?.rueckstandCent ?? 0) > 0)
        expect(u.mieter?.latent.zahlungsneigungBp).toBeLessThanOrEqual(pw('mangel.rueckstand.neigung'));
    });
  });
});

describe('Kein Verrat (INV-09)', () => {
  it('Verdeckte Mängel ändern weder Marktwert noch Jahresabschluss noch Spielersicht', () => {
    const ohne = kauf();
    const mit = kauf(M.FEUCHTE, M.BAULAST);
    expect(objektDetail(mit, WELT, 'O1').marktwert).toEqual(objektDetail(ohne, WELT, 'O1').marktwert);
    expect(schnappschuss(mit, WELT, mit.uhr.monat)).toEqual(schnappschuss(ohne, WELT, ohne.uhr.monat));
    expect(sichtSpieler(mit, STATISCH, 'O1')).toEqual(sichtSpieler(ohne, STATISCH, 'O1'));
    expect(sichtWahr(mit, STATISCH, 'O1')).toBeLessThan(sichtWahr(ohne, STATISCH, 'O1'));
  });

  it('Der Bauteilplan nennt Kosten und Lebensdauer einer verdeckten Sonderumlage erst nach der Einladung', () => {
    const dach = (s: Spielstand) =>
      bauteilSichten(gebaeudeOrNull(s, 'O1') as Gebaeude, s.uhr.monat, objekt(s)).find(
        (b) => b.typ === 'DACH',
      );
    const verdeckt = monate(kauf(M.SONDERUMLAGE), WELT, 1);
    const ohne = monate(kauf(), WELT, 1);
    expect(mangel(verdeckt)?.status).toBe('VERDECKT');
    expect(dach(verdeckt)).toMatchObject({
      kostenCent: dach(ohne)?.kostenCent,
      lebensdauerJ: pw('building.lebensdauer.DACH'),
    });
    expect(dach(mitStatus(verdeckt, 'BEKANNT'))?.kostenCent).toBeGreaterThanOrEqual(KOSTEN);
  });

  it('Ein überaltertes Dach sieht im Bauteilplan gleich aus, ob es noch hält oder am Ende ist (ZR)', () => {
    const s = monate(kauf(M.SONDERUMLAGE), WELT, 1);
    const g = gebaeudeOrNull(s, 'O1') as Gebaeude;
    const leb = pw('building.lebensdauer.DACH');
    const mitDach = (extra: Partial<Gebaeude['bauteile'][number]>): Gebaeude => ({
      ...g,
      bauteile: g.bauteile.map((b) =>
        b.typ === 'DACH' ? { ...b, einbauJahr: jahrVon(s.uhr.monat) - leb - 3, ...extra } : b,
      ),
    });
    const registerKosten = cents(pw('building.kosten.DACH'));
    // Gesund, aber alt: Der Kern gibt ihm mehr Lebensdauer als die Tabelle. Das darf man nicht sehen.
    const haelt = bauteilSichten(
      mitDach({ lebensdauerJ: leb + 7, kostenAustauschCentProQm: registerKosten }),
      s.uhr.monat,
      { maengel: [] },
    );
    const amEnde = bauteilSichten(mitDach({ lebensdauerJ: leb }), s.uhr.monat, objekt(s));
    const dach = (l: typeof haelt) => l.find((b) => b.typ === 'DACH');
    expect(mangel(s)?.status).toBe('VERDECKT');
    expect(dach(amEnde)).toEqual(dach(haelt));
  });

  it('Bekannte Mängel stehen im Marktwert', () => {
    const verdeckt = kauf(M.BAULAST);
    const bekannt = mitStatus(verdeckt, 'BEKANNT');
    const mitte = (s: Spielstand) => {
      const { vonCent, bisCent } = objektDetail(s, WELT, 'O1').marktwert;
      return (vonCent + bisCent) / 2;
    };
    expect(Math.abs(mitte(verdeckt) - mitte(bekannt) - KOSTEN)).toBeLessThanOrEqual(2);
  });
});

describe('Aufdecken im Bestand', () => {
  it('Ein Verkehrswertgutachten nennt offene Mängel', () => {
    let s = tue(kauf(M.BAULAST), WELT, { typ: 'gutachtenBeauftragen', objektId: 'O1' });
    expect(bekannteMaengel(objekt(s))).toEqual([]);
    s = monate(s, WELT, pw('val.gutachter.dauer'));
    expect(mangel(s)).toMatchObject({ status: 'BEKANNT', entdeckt: { durch: 'GUTACHTEN' } });
  });

  it('Am Ende eines Szenarios macht der Abschluss Kassensturz', () => {
    const s = kauf(M.BAULAST);
    const ende = (s.uhr.monat + 2) as MonthIndex;
    const sz = { ...s, meta: { ...s.meta, szenario: { id: 'x', hash: 'h', endeMonat: ende } } } as Spielstand;
    expect(mangel(monate(sz, WELT, 1))?.status).toBe('VERDECKT');
    expect(mangel(monate(sz, WELT, 2))).toMatchObject({
      status: 'BEKANNT',
      entdeckt: { durch: 'ABSCHLUSS' },
    });
  });

  it('Eine Baulast findet spätestens ein Kaufinteressent', () => {
    let s = tue(kauf(M.BAULAST), WELT, {
      typ: 'verkaufStarten',
      objektId: 'O1',
      kanal: 'MAKLER',
      listenpreisCent: 8_000_000,
    });
    for (let i = 0; i < 12 && Object.values(s.verkauf.vorgaenge).every((v) => v.gebote.length === 0); i++)
      s = monate(s, WELT, 1);
    expect(mangel(s)).toMatchObject({ status: 'BEKANNT', entdeckt: { durch: 'KAEUFER' } });
  });
});
