/** Rundgang als Termin mit Befehlen (ZR T5, T6): Ablauf, Wissen, INV-09 und Checkpoints. */
import { describe, expect, it } from 'vitest';
import { leeresWissen } from '../akquise/aufdeckung.ts';
import { kostenrahmen } from '../akquise/kostenrahmen.ts';
import type { AngebotsWissen } from '../akquise/typen.ts';
import { aktiveAngebotIds } from '../angebote/select.ts';
import type { Angebot, Mangel } from '../angebote/typen.ts';
import { anwenden, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { istIrreversibel } from '../befehle/katalog.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { spielerSicht } from '../projektion/spielerSicht.ts';
import { anlassVorBefehl } from '../speichern/keyframes.ts';
import { migriere } from '../speichern/migration.ts';
import { SCHEMA_VERSION, type Spielstand } from '../speichern/spielstand.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { SEED, tue, weltMit } from '../testhelfer/bestand.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { nachCheckliste, neuerRundgang, seheAn, spanneAusAnstrichen, streicheAn } from './logik.ts';
import { checklisteBereit, rundgangSicht, sichtAus, standDer } from './select.ts';
import { merkmalZu } from './stellen.ts';
import { type RundgangWissen, STELLEN, type Stelle } from './typen.ts';
import { blickAuf } from './zeichen.ts';

const WELT = weltMit();
const MONAT = 330 as MonthIndex;
const ANGEBOTE = vieleAngebote(1_500);

/** Spielstand mit offenem Termin für ein Angebot, das den Monat überlebt. */
function mitTermin(stufe: 1 | 2 = 2): { s: Spielstand; id: string } {
  let s = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
  if (stufe === 1) s = tue(s, WELT, { typ: 'hilfestufeSetzen', stufe });
  for (const id of aktiveAngebotIds(s, 'R01')) {
    const t = monatsSchritt(tue(s, WELT, { typ: 'besichtigungBuchen', angebotId: id }), WELT);
    if (t.wissen[id]?.rundgang) return { s: t, id };
  }
  throw new Error('kein Termin');
}

const code = (s: Spielstand, d: BefehlDaten) => validieren(s, befehl(s, d))?.code;
const offen = (): AngebotsWissen => ({ ...leeresWissen(), rundgang: neuerRundgang(MONAT) });
const alles = (a: Angebot): AngebotsWissen => STELLEN.reduce((w, x) => seheAn(w, a, x, SEED, MONAT), offen());

describe('Termin', () => {
  it('alle Stellen ansehen kostet keine Punkte, beenden schließt den Termin', () => {
    let { s, id } = mitTermin();
    const frei = s.zeit.apFrei;
    for (const stelle of STELLEN) s = tue(s, WELT, { typ: 'stelleAnsehen', angebotId: id, stelle });
    expect(s.zeit.apFrei).toBe(frei);
    expect(rundgangSicht(s, id)).toMatchObject({ offen: true, gesehen: 14, gesamt: 14 });
    s = tue(s, WELT, { typ: 'rundgangBeenden', angebotId: id });
    expect(rundgangSicht(s, id)).toMatchObject({ offen: false, selbst: true });
    expect(code(s, { typ: 'stelleAnsehen', angebotId: id, stelle: 'DACH' })).toBe('KEIN_TERMIN');
    expect(code(s, { typ: 'besichtigungBuchen', angebotId: id })).toBe('PRUEFUNG_ERLEDIGT');
    expect(pruefeInvarianten(monatsSchritt(s, WELT))).toEqual([]);
  });

  it('Fehler: doppelt ansehen, ungesehen anstreichen, Checkliste zu früh', () => {
    let { s, id } = mitTermin();
    expect(code(s, { typ: 'stelleAnstreichen', angebotId: id, stelle: 'DACH', an: true })).toBe(
      'STELLE_UNGESEHEN',
    );
    expect(code(s, { typ: 'rundgangBeenden', angebotId: id, checkliste: true })).toBe('CHECKLISTE_GESPERRT');
    s = tue(s, WELT, { typ: 'stelleAnsehen', angebotId: id, stelle: 'UMGEBUNG' });
    expect(code(s, { typ: 'stelleAnsehen', angebotId: id, stelle: 'UMGEBUNG' })).toBe('STELLE_GESEHEN');
    expect(code(s, { typ: 'genauerHinsehen', angebotId: id, stelle: 'UMGEBUNG' })).toBe(
      'STELLE_OHNE_ZEICHEN',
    );
  });

  it('wer nicht hingeht, bekommt im nächsten Monat das Ergebnis der Checkliste', () => {
    const { s, id } = mitTermin();
    const t = monatsSchritt(s, WELT);
    const r = t.wissen[id]?.rundgang as RundgangWissen;
    expect(r).toMatchObject({ selbst: false });
    expect(r.offenSeit).toBeUndefined();
    expect(Object.keys(r.gesehen)).toHaveLength(14);
    expect(t.posteingang[`BESICHTIGUNG_ERGEBNIS-${s.uhr.monat}-${id}`]?.params.MIKROLAGE).toBe(
      s.angebote[id]?.wahr.mikrolageBp,
    );
  });

  it('ein begonnener Rundgang endet so, wie du ihn verlassen hast', () => {
    const { s, id } = mitTermin();
    const t = monatsSchritt(tue(s, WELT, { typ: 'stelleAnsehen', angebotId: id, stelle: 'BAD' }), WELT);
    expect(rundgangSicht(t, id)).toMatchObject({ offen: false, selbst: true, gesehen: 1 });
  });

  it('nach drei eigenen Rundgängen steht die Checkliste bereit', () => {
    const { s, id } = mitTermin();
    const fertig: RundgangWissen = {
      selbst: true,
      gesehen: { DACH: { stufe: 'UNAUFFAELLIG', variante: 0 } },
      angestrichen: [],
    };
    const mit = (n: number): Spielstand => ({
      ...s,
      wissen: {
        ...s.wissen,
        ...Object.fromEntries(
          aktiveAngebotIds(s, 'R01')
            .filter((x) => x !== id)
            .slice(0, n)
            .map((x) => [x, { ...leeresWissen(), rundgang: fertig }]),
        ),
      },
    });
    expect(checklisteBereit(mit(2))).toBe(false);
    const drei = mit(3);
    expect(checklisteBereit(drei)).toBe(true);
    const t = tue(drei, WELT, { typ: 'rundgangBeenden', angebotId: id, checkliste: true });
    expect(rundgangSicht(t, id)).toMatchObject({ offen: false, selbst: false, gesehen: 14 });
  });

  it('Blicke sind unumkehrbar, ein ganzer Rundgang legt nur einen Entscheidungspunkt an', () => {
    let { s, id } = mitTermin(1);
    let punkte = 0;
    const los = (d: BefehlDaten) => {
      const b = befehl(s, d);
      if (anlassVorBefehl(s, b)) punkte += 1;
      s = anwenden(s, b, WELT);
      return istIrreversibel(s, b);
    };
    for (const stelle of STELLEN) {
      expect(los({ typ: 'stelleAnsehen', angebotId: id, stelle })).toBe(true);
      if (s.wissen[id]?.rundgang?.gesehen[stelle]?.stufe !== 'UNAUFFAELLIG') {
        expect(los({ typ: 'genauerHinsehen', angebotId: id, stelle })).toBe(true);
        expect(los({ typ: 'stelleAnstreichen', angebotId: id, stelle, an: true })).toBe(false);
      }
    }
    los({ typ: 'rundgangBeenden', angebotId: id });
    expect(punkte).toBe(1);
  });

  it('Schema 10: eine laufende Besichtigung öffnet nach dem Laden einen Termin, eine fertige bleibt', () => {
    const start = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });
    const [eins, zwei] = aktiveAngebotIds(start, 'R01') as [string, string];
    let s = tue(start, WELT, { typ: 'besichtigungBuchen', angebotId: eins });
    const auftrag = s.wissen[eins]?.laufend[0];
    if (!auftrag) throw new Error('kein Auftrag');
    s = {
      ...s,
      wissen: { ...s.wissen, [zwei]: { ...leeresWissen(), erledigt: [{ ...auftrag, ergebnis: 'FERTIG' }] } },
    };
    const alt = { ...s, meta: { ...s.meta, schemaVersion: 10 } };
    const t = monatsSchritt(migriere(alt), WELT);
    expect(t.meta.schemaVersion).toBe(SCHEMA_VERSION);
    if (t.angebote[eins]?.status === 'AKTIV') expect(rundgangSicht(t, eins)?.offen).toBe(true);
    expect(rundgangSicht(t, zwei)).toBeNull();
    expect(t.wissen[zwei]?.erledigt).toHaveLength(1);
  });
});

describe('Aus Blicken wird Wissen', () => {
  it('INV-09: Vor dem Blick verrät die Sicht nichts, danach nur die angesehene Stelle', () => {
    const { s, id } = mitTermin();
    const a = s.angebote[id] as Angebot;
    const kosten = cents(900_000);
    const mitMangel = (maengel: Mangel[]): Spielstand => ({
      ...s,
      angebote: { ...s.angebote, [id]: { ...a, wahr: { ...a.wahr, maengel } } },
    });
    const heil = mitMangel([]);
    const krank = mitMangel([
      { code: 'FEUCHTE', kostenCent: kosten },
      { code: 'GEWERK', kostenCent: kosten, bauteil: 'ELEKTRIK' },
      { code: 'SONDERUMLAGE', kostenCent: kosten, bauteil: 'DACH' },
    ]);
    expect(spielerSicht(krank, id)).toEqual(spielerSicht(heil, id));
    for (const stelle of STELLEN) {
      const [x, y] = [heil, krank].map((z) =>
        spielerSicht(tue(z, WELT, { typ: 'stelleAnsehen', angebotId: id, stelle }), id),
      );
      const ohne = (v: typeof x) => ({
        ...v,
        rundgang: {
          ...v?.rundgang,
          stellen: v?.rundgang?.stellen.filter((q) => q.stelle !== stelle),
          urteil: 0,
        },
      });
      expect(ohne(y)).toEqual(ohne(x));
    }
  });

  it('ohne Blick auf den Sicherungskasten heißt es nie „nichts aufgefallen“', () => {
    for (const a of ANGEBOTE.slice(0, 200)) {
      let w = offen();
      for (const x of STELLEN) if (x !== 'SICHERUNGSKASTEN') w = seheAn(w, a, x, SEED, MONAT);
      expect(sichtAus(w.rundgang, a)?.urteil.GEWERKE.stand).not.toBe('NICHTS_AUFGEFALLEN');
    }
  });

  it('die Spanne kommt aus Fläche und Kostensatz, nicht aus dem wahren Betrag', () => {
    let geprueft = 0;
    for (const a of ANGEBOTE) {
      const w = alles(a);
      for (const stelle of ['HEIZUNG', 'SICHERUNGSKASTEN'] as Stelle[]) {
        const b = w.rundgang?.gesehen[stelle];
        if (!b || b.stufe === 'UNAUFFAELLIG') continue;
        const t = streicheAn(w, a, stelle, true);
        const [min, max] = kostenrahmen('GEWERK', a.expose.flaecheM2x100);
        expect(t.merkmale.GEWERKE).toEqual({
          stufe: 'SCHAETZUNG',
          spanne: [b.stufe === 'DEUTLICH' ? min : 0, max],
          basis: 'BESICHTIGUNG',
        });
        expect(streicheAn(t, a, stelle, false).merkmale).toEqual(w.merkmale);
        geprueft += 1;
      }
    }
    expect(geprueft).toBeGreaterThan(50);
  });

  it('nur Eindruck: Küche, Wände, Boden und Treppenhaus ändern die Kosten nicht', () => {
    for (const a of ANGEBOTE.slice(0, 400))
      for (const stelle of STELLEN.filter((x) => merkmalZu(x, a.objektart) === null)) {
        const r: RundgangWissen = {
          selbst: true,
          gesehen: { [stelle]: { ...blickAuf(a, stelle, SEED), stufe: 'HINWEIS' } },
          angestrichen: [stelle],
        };
        for (const m of ['GEWERKE', 'FEUCHTE', 'WEG'] as const)
          expect(spanneAusAnstrichen(r, m, a)).toBeNull();
      }
  });

  it('der Stand einer Stelle unterscheidet nicht angesehen, nichts aufgefallen, aufgefallen und angestrichen', () => {
    const basis: RundgangWissen = { selbst: true, gesehen: {}, angestrichen: [] };
    expect(standDer(basis, ['DACH'])).toBe('NICHT_ANGESEHEN');
    const leer = { ...basis, gesehen: { DACH: { stufe: 'UNAUFFAELLIG', variante: 0 } } } as RundgangWissen;
    expect(standDer(leer, ['DACH'])).toBe('NICHTS_AUFGEFALLEN');
    const auf = { ...basis, gesehen: { DACH: { stufe: 'HINWEIS', variante: 0 } } } as RundgangWissen;
    expect(standDer(auf, ['DACH'])).toBe('AUFGEFALLEN');
    expect(standDer({ ...auf, angestrichen: ['DACH'] }, ['DACH'])).toBe('ANGESTRICHEN');
  });

  it('die Checkliste streicht jedes Zeichen an und schließt den Termin', () => {
    for (const a of ANGEBOTE.slice(0, 200)) {
      const r = nachCheckliste(offen(), a, SEED, MONAT).rundgang as RundgangWissen;
      expect(Object.keys(r.gesehen)).toHaveLength(14);
      for (const x of STELLEN)
        expect(r.angestrichen.includes(x)).toBe(r.gesehen[x]?.stufe !== 'UNAUFFAELLIG');
      expect(r.offenSeit).toBeUndefined();
    }
    expect(pw('player.ap.kosten.besichtigungBuchen')).toBe(3);
  });
});
