/** Unterlagen als Stapel mit Befehlen (Z25 T4): Ablauf, Checkliste, Rückgängig, Checkpoints, Migration. */
import { describe, expect, it } from 'vitest';
import { aufdecken } from '../akquise/aufdeckung.ts';
import type { AngebotsWissen } from '../akquise/typen.ts';
import { aktiveAngebotIds } from '../angebote/select.ts';
import type { Angebot, Mangel } from '../angebote/typen.ts';
import { anwenden, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { istIrreversibel } from '../befehle/katalog.ts';
import { rueckgaengig } from '../befehle/undo.ts';
import { cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { anlassVorBefehl } from '../speichern/keyframes.ts';
import { migriere } from '../speichern/migration.ts';
import { replay } from '../speichern/replay.ts';
import { SCHEMA_VERSION, type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { reichesSpiel, tue, weltMit } from '../testhelfer/bestand.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { stapelNachCheckliste, stapelZu } from './logik.ts';
import { eigeneStapel, stapelChecklisteBereit } from './select.ts';
import type { Dokument } from './typen.ts';

const WELT = weltMit();
const code = (s: Spielstand, d: BefehlDaten) => validieren(s, befehl(s, d), WELT)?.code;
const wissen = (s: Spielstand, id: string) => s.wissen[id] as AngebotsWissen;
const papiere = (s: Spielstand, id: string): Dokument[] =>
  stapelZu(wissen(s, id), s.angebote[id] as Angebot, s.meta.seed);

/** Bestellt Unterlagen und spielt bis zur Lieferung; null, wenn das Angebot vorher weg ist. */
function geliefert(s: Spielstand, id: string): Spielstand | null {
  let t = tue(s, WELT, { typ: 'unterlagenAnfordern', angebotId: id });
  for (let i = 0; i < 4 && !t.wissen[id]?.dokumente; i++) t = monatsSchritt(t, WELT);
  return t.wissen[id]?.dokumente ? t : null;
}

/** Spielstand im Monat der Lieferung zu einer Wohnung, die den nächsten Monat noch am Markt ist. */
function mitStapel(opt: { stufe?: 1 | 2 | 3; maengel?: Mangel[] } = {}): {
  start: Spielstand;
  s: Spielstand;
  id: string;
} {
  let start = reichesSpiel(WELT);
  if (opt.stufe) start = tue(start, WELT, { typ: 'hilfestufeSetzen', stufe: opt.stufe });
  for (const id of aktiveAngebotIds(start, 'R01')) {
    const a = start.angebote[id] as Angebot;
    if (a.objektart !== 'ETW') continue;
    const von = opt.maengel
      ? {
          ...start,
          angebote: { ...start.angebote, [id]: { ...a, wahr: { ...a.wahr, maengel: opt.maengel } } },
        }
      : start;
    const s = geliefert(von, id);
    if (s && monatsSchritt(s, WELT).angebote[id]?.status === 'AKTIV') return { start: von, s, id };
  }
  throw new Error('kein Stapel');
}

const liesAlles = (s: Spielstand, id: string): Spielstand =>
  papiere(s, id).reduce((x, d) => tue(x, WELT, { typ: 'dokumentLesen', angebotId: id, art: d.art }), s);

describe('Ablauf', () => {
  it('die Lieferung legt den Stapel hin und schreibt nur, wie alt die Bauteile sind', () => {
    const { s, id } = mitStapel();
    const w = wissen(s, id);
    expect(w.dokumente).toEqual({
      geliefert: s.uhr.monat,
      offen: true,
      selbst: true,
      stufe: 2,
      gelesen: [],
      angestrichen: [],
    });
    expect(Object.keys(w.merkmale)).toEqual(['GEWERKE']);
    expect(w.befunde).toEqual({});
    expect(Object.keys(w.einbauJahre ?? {}).length).toBeGreaterThan(0);
    // Für die Bank zählen die Objektunterlagen ab der Lieferung.
    expect(w.erledigt.at(-1)).toMatchObject({ art: 'UNTERLAGEN', ergebnis: 'FERTIG' });
    expect(s.posteingang[`UNTERLAGEN_DA-${s.uhr.monat}-${id}`]?.params.dokumente).toBe(papiere(s, id).length);
  });

  it('lesen, anstreichen, abschließen: kostet keine Punkte, danach ist der Stapel zu', () => {
    const { s: s0, id } = mitStapel({ maengel: [] });
    let s = liesAlles(s0, id);
    expect(s.zeit.apFrei).toBe(s0.zeit.apFrei);
    s = tue(s, WELT, { typ: 'dokumentAnstreichen', angebotId: id, stelle: 'LASTEN.KEINE_BAULAST', an: true });
    s = tue(s, WELT, {
      typ: 'dokumentAnstreichen',
      angebotId: id,
      stelle: 'WIRTSCHAFTSPLAN.HAUSGELD',
      an: true,
    });
    // Feste Reihenfolge, nicht die der Klicks.
    expect(wissen(s, id).dokumente?.angestrichen).toEqual([
      'WIRTSCHAFTSPLAN.HAUSGELD',
      'LASTEN.KEINE_BAULAST',
    ]);
    s = tue(s, WELT, { typ: 'dokumenteAbschliessen', angebotId: id });
    expect(wissen(s, id).dokumente).toMatchObject({ offen: false, selbst: true });
    expect(code(s, { typ: 'dokumentLesen', angebotId: id, art: 'LASTEN' })).toBe('KEIN_STAPEL');
    expect(code(s, { typ: 'unterlagenAnfordern', angebotId: id })).toBe('PRUEFUNG_ERLEDIGT');
    expect(pruefeInvarianten(monatsSchritt(s, WELT))).toEqual([]);
  });

  it('Fehler: kein Stapel, fremdes Dokument, ungelesen, unbekannte Stelle, Checkliste zu früh', () => {
    const { start, s, id } = mitStapel();
    expect(code(start, { typ: 'dokumentLesen', angebotId: id, art: 'PROTOKOLL' })).toBe('KEIN_STAPEL');
    expect(code(s, { typ: 'dokumentLesen', angebotId: 'A-R99-1-1', art: 'LASTEN' })).toBe(
      'ANGEBOT_UNBEKANNT',
    );
    expect(code(s, { typ: 'dokumentLesen', angebotId: id, art: 'KOSTENAUFSTELLUNG' })).toBe(
      'DOKUMENT_UNBEKANNT',
    );
    const streiche = { typ: 'dokumentAnstreichen', angebotId: id, an: true } as const;
    expect(code(s, { ...streiche, stelle: 'MIETVERTRAG.MIETE' })).toBe('DOKUMENT_UNGELESEN');
    // Der Fehler verrät nicht, ob es die Stelle in einem ungelesenen Dokument gibt.
    expect(code(s, { ...streiche, stelle: 'MIETVERTRAG.EINHEIT.1' })).toBe('DOKUMENT_UNGELESEN');
    expect(code(s, { ...streiche, stelle: 'KOSTENAUFSTELLUNG.SUMME' })).toBe('STELLE_UNBEKANNT');
    expect(code(s, { typ: 'dokumenteAbschliessen', angebotId: id })).toBe('DOKUMENT_UNGELESEN');
    expect(code(s, { typ: 'dokumenteAbschliessen', angebotId: id, checkliste: true })).toBe(
      'CHECKLISTE_GESPERRT',
    );
    const t = tue(s, WELT, { typ: 'dokumentLesen', angebotId: id, art: 'LASTEN' });
    expect(code(t, { typ: 'dokumentLesen', angebotId: id, art: 'LASTEN' })).toBe('DOKUMENT_GELESEN');
    expect(code(t, { ...streiche, stelle: 'LASTEN.ERFUNDEN' as never })).toBe('STELLE_UNBEKANNT');
  });

  it('nur Profis bekommen die unwichtigen Seiten dazu', () => {
    const arten = (stufe: 2 | 3) => {
      const { s, id } = mitStapel({ stufe });
      return papiere(s, id).map((d) => d.art);
    };
    expect(arten(2)).not.toContain('VERSICHERUNG');
    expect(arten(3)).toEqual(expect.arrayContaining(['PROTOKOLL_VORJAHR', 'VERSICHERUNG']));
  });
});

describe('Nicht oder nur halb gelesen', () => {
  it('ohne Öffnen arbeitet die Checkliste im nächsten Monat alles ab, was die Unterlagen belegen', () => {
    const { s, id } = mitStapel({ maengel: [{ code: 'BAULAST', kostenCent: cents(500_000) }] });
    const t = monatsSchritt(s, WELT);
    const a = s.angebote[id] as Angebot;
    const erg = aufdecken(a, 'UNTERLAGEN', s.uhr.monat, s.meta.seed);
    expect(wissen(t, id)).toMatchObject({ merkmale: erg.merkmale, befunde: { BAULAST: 500_000 } });
    expect(wissen(t, id).dokumente).toMatchObject({ offen: false, selbst: false, gelesen: [] });
    expect(wissen(t, id).erledigt.filter((e) => e.art === 'UNTERLAGEN')).toHaveLength(1);
    expect(t.posteingang[`UNTERLAGEN_ERGEBNIS-${s.uhr.monat}-${id}`]?.params.MANGEL_BAULAST).toBe(500_000);
    // Von der Checkliste gelesene Stapel zählen nicht als eigene.
    expect(eigeneStapel(t)).toBe(0);
  });

  it('ein begonnener Stapel bleibt liegen, bis das Angebot endet', () => {
    const { s, id } = mitStapel();
    const t = monatsSchritt(tue(s, WELT, { typ: 'dokumentLesen', angebotId: id, art: 'LASTEN' }), WELT);
    expect(wissen(t, id).dokumente).toMatchObject({ offen: true, gelesen: ['LASTEN'] });
    const a = t.angebote[id] as Angebot;
    const weg = { ...t, angebote: { ...t.angebote, [id]: { ...a, status: 'WEGGEKAUFT' as const } } };
    const u = monatsSchritt(weg, WELT);
    expect(wissen(u, id).dokumente).toMatchObject({ offen: false, selbst: true, gelesen: ['LASTEN'] });
    // Wer selbst angefangen hat, bekommt keine Checkliste dazu.
    expect(wissen(u, id).merkmale.IST_MIETE).toBeUndefined();
  });

  it('die Übergabe schließt ihn auch', () => {
    const { s: s0, id } = mitStapel();
    let s = tue(s0, WELT, { typ: 'dokumentLesen', angebotId: id, art: 'LASTEN' });
    s = tue(s, WELT, { typ: 'dealStarten', angebotId: id });
    const preis = s.angebote[id]?.preisCent as number;
    s = tue(s, WELT, { typ: 'kaufangebot', dealId: 'D1', preisCent: preis });
    for (let i = 0; i < 8 && s.deals.D1?.unter !== 'TERMIN'; i++) s = monatsSchritt(s, WELT);
    s = tue(s, WELT, { typ: 'beurkunden', dealId: 'D1' });
    expect(wissen(s, id).dokumente?.offen).toBe(true);
    for (let i = 0; i < 8 && !s.objekte.O1; i++) s = monatsSchritt(s, WELT);
    expect(s.objekte.O1?.angebotId).toBe(id);
    expect(wissen(s, id).dokumente).toMatchObject({ offen: false, selbst: true });
  });

  it('ein Gebot im Monat der Lieferung hat denselben Hebel, als hättest du alles gewusst', () => {
    const { s: s0, id } = mitStapel({
      maengel: [{ code: 'SONDERUMLAGE', kostenCent: cents(900_000), bauteil: 'DACH' }],
    });
    const s = tue(s0, WELT, { typ: 'dealStarten', angebotId: id });
    const a = s.angebote[id] as Angebot;
    const w = stapelNachCheckliste(wissen(s, id), a, s.meta.seed, s.uhr.monat).wissen;
    const preisCent = Math.round(a.preisCent * 0.9);
    const biete = (x: Spielstand) =>
      monatsSchritt(tue(x, WELT, { typ: 'kaufangebot', dealId: 'D1', preisCent }), WELT).deals.D1;
    expect(biete(s)).toEqual(biete({ ...s, wissen: { ...s.wissen, [id]: w } }));
  });
});

describe('Checkliste, Rückgängig, Laden', () => {
  it('nach drei selbst gelesenen Stapeln darfst du sofort nach der Checkliste arbeiten', () => {
    const { s, id } = mitStapel();
    const eigen: AngebotsWissen = {
      ...wissen(s, id),
      dokumente: {
        geliefert: s.uhr.monat,
        offen: false,
        selbst: true,
        stufe: 2,
        gelesen: ['LASTEN'],
        angestrichen: [],
      },
    };
    const andere = Object.keys(s.angebote).filter((x) => x !== id);
    const bereit = (n: number): Spielstand => ({
      ...s,
      wissen: { ...s.wissen, ...Object.fromEntries(andere.slice(0, n).map((x) => [x, eigen])) },
    });
    const n = pw('dokument.checkliste.ab');
    const los = { typ: 'dokumenteAbschliessen', angebotId: id, checkliste: true } as const;
    expect(stapelChecklisteBereit(bereit(n - 1))).toBe(false);
    expect(code(bereit(n - 1), los)).toBe('CHECKLISTE_GESPERRT');
    const t = tue(bereit(n), WELT, los);
    expect(wissen(t, id).merkmale.IST_MIETE?.stufe).toBe('GEPRUEFT');
    expect(wissen(t, id).dokumente).toMatchObject({ offen: false, selbst: false });
    // Einmal selbst geöffnet: Dann liest du auch selbst zu Ende.
    const offen = tue(bereit(n), WELT, { typ: 'dokumentLesen', angebotId: id, art: 'LASTEN' });
    expect(code(offen, los)).toBe('CHECKLISTE_GESPERRT');
  });

  it('Rückgängig nimmt einen Anstrich zurück, nicht das Öffnen; ein Stapel legt nur einen Entscheidungspunkt an', () => {
    let { s, id } = mitStapel({ stufe: 1 });
    const start = s;
    let punkte = 0;
    const los = (d: BefehlDaten) => {
      const b = befehl(s, d);
      if (anlassVorBefehl(s, b)) punkte += 1;
      s = anwenden(s, b, WELT);
      return istIrreversibel(s, b);
    };
    for (const d of papiere(s, id))
      expect(los({ typ: 'dokumentLesen', angebotId: id, art: d.art })).toBe(true);
    const gelesen = s;
    expect(rueckgaengig(start, s, WELT)).toEqual({ fehler: 'BARRIERE' });
    const stelle = 'MIETVERTRAG.MIETE';
    expect(los({ typ: 'dokumentAnstreichen', angebotId: id, stelle, an: true })).toBe(false);
    const zurueck = rueckgaengig(start, s, WELT);
    expect('wissen' in zurueck && zurueck.wissen).toEqual(gelesen.wissen);
    expect(los({ typ: 'dokumenteAbschliessen', angebotId: id })).toBe(true);
    expect(punkte).toBe(1);
  });

  it('Nachspielen aus dem Befehlslog ergibt denselben Stand', () => {
    const { start, s: s0, id } = mitStapel();
    let s = liesAlles(s0, id);
    s = tue(s, WELT, { typ: 'dokumentAnstreichen', angebotId: id, stelle: 'MIETVERTRAG.MIETE', an: true });
    s = tue(s, WELT, { typ: 'dokumenteAbschliessen', angebotId: id });
    s = monatsSchritt(s, WELT);
    expect(spielstandHash(replay(start, s.befehlslog, s.uhr.monat, WELT))).toBe(spielstandHash(s));
  });

  it('Schema 11: eine laufende Anforderung liefert nach dem Laden einen Stapel, eine fertige behält ihr Ergebnis', () => {
    const { start, id } = mitStapel();
    let s = tue(start, WELT, { typ: 'unterlagenAnfordern', angebotId: id });
    const zwei = aktiveAngebotIds(s, 'R01').find((x) => x !== id) as string;
    const a = s.angebote[zwei] as Angebot;
    const erg = aufdecken(a, 'UNTERLAGEN', s.uhr.monat, s.meta.seed);
    const auftrag = wissen(s, id).laufend[0] as AngebotsWissen['laufend'][number];
    const fertig: AngebotsWissen = {
      merkmale: erg.merkmale,
      laufend: [],
      erledigt: [{ ...auftrag, ergebnis: 'FERTIG' }],
      befunde: erg.befunde,
    };
    s = { ...s, wissen: { ...s.wissen, [zwei]: fertig } };
    let t = migriere({ ...s, meta: { ...s.meta, schemaVersion: 11 } });
    expect(t.meta.schemaVersion).toBe(SCHEMA_VERSION);
    expect(t.wissen[zwei]).toEqual(fertig);
    while (t.uhr.monat < auftrag.fertig) t = monatsSchritt(t, WELT);
    expect(t.wissen[id]?.dokumente?.geliefert).toBe(auftrag.fertig);
    expect(t.wissen[zwei]?.dokumente).toBeUndefined();
    expect(plusMonate(t.uhr.monat, 0)).toBe(auftrag.fertig);
  });
});
