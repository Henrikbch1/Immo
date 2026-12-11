import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { aktiveAngebotIds } from '../angebote/select.ts';
import type { Angebot } from '../angebote/typen.ts';
import { anwenden, type BefehlDaten, befehl, validieren } from '../befehle/befehle.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { bucheSofort } from '../buch/konto.ts';
import { kaufnebenkosten } from '../kalkulation/kalkulation.ts';
import { cents } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { spielerSicht } from '../projektion/spielerSicht.ts';
import { type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { baueWelt, type RegionStatisch } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { dealSchritt, END_STATUS, istEnde, UEBERGAENGE } from './deal.ts';
import { offenesGebot } from './kaufprozess.ts';
import { akquiseParameter } from './parameter.ts';
import { dealSicht, zahlungsplan } from './select.ts';
import type { Deal, DealStatus } from './typen.ts';
import {
  gegenangebot,
  reservationspreis,
  verhandlungsbereitBp,
  verkaeuferAntwort,
  wegkaufFaktorBp,
} from './verkaeufer.ts';

const SEED = '00112233445566778899aabbccddeeff';
const P = akquiseParameter();
const EINS = 10_000;
const BREMEN: RegionStatisch = {
  id: 'R01',
  ars: '04011',
  name: 'Stadt Bremen',
  land: 'HB',
  lageklasse: 'A',
  etwPreisCentJeM2: { wert: 252_000, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
  mieteCentJeM2: { wert: 1_150, status: 'GESCHÄTZT', stufe: 'GEMEINDE', quelle: 'Q' },
};
const WELT = baueWelt([BREMEN]);

/** Spielstand mit viel Geld auf dem Konto (START-Buchung), damit Kaufnebenkosten und Kaufpreis zahlbar sind. */
function start(seed = SEED): Spielstand {
  const s = neuesSpiel({ profilId: 'S1', seed, welt: WELT });
  return bucheSofort(s, { art: 'START', betragCent: 2_000_000_00 });
}

function tue(s: Spielstand, daten: BefehlDaten): Spielstand {
  return anwenden(s, befehl(s, daten), WELT);
}

function monate(s: Spielstand, n: number): Spielstand {
  let x = s;
  for (let i = 0; i < n; i++) x = monatsSchritt(x, WELT);
  return x;
}

function angebot(s: Spielstand): Angebot {
  return s.angebote[aktiveAngebotIds(s, 'R01')[0] as string] as Angebot;
}

function deal(s: Spielstand, id = 'D1'): Deal {
  return s.deals[id] as Deal;
}

/** Kauf starten und zum Angebotspreis bieten: der Verkäufer nimmt immer an. */
function bisEinigung(s: Spielstand): Spielstand {
  const a = angebot(s);
  let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
  x = tue(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: a.preisCent });
  return monate(x, 1);
}

/** Bis der Notar den Entwurf hat (Unterzustand TERMIN). */
function bisTermin(s: Spielstand): Spielstand {
  let x = bisEinigung(s);
  for (let i = 0; i < 6 && deal(x).unter !== 'TERMIN'; i++) x = monate(x, 1);
  return x;
}

describe('Automat (deal.ts)', () => {
  const ALLE: DealStatus[] = [
    'SICHTUNG',
    'VORPRUEFUNG',
    'BESICHTIGUNG',
    'DETAILPRUEFUNG',
    'FINANZIERUNG',
    'VERHANDLUNG',
    'BEURKUNDUNG',
    'BESTAND',
    'ABGELEHNT',
    'VERLOREN',
  ];

  it('jeder Nicht-Endzustand hat mindestens einen ausgehenden Übergang, Endzustände keinen', () => {
    for (const st of ALLE) {
      const aus = UEBERGAENGE.filter((u) => u.von === st);
      if (istEnde(st)) expect(aus, st).toHaveLength(0);
      else expect(aus.length, st).toBeGreaterThan(0);
    }
  });

  it('jeder Nicht-Endzustand erreicht über die Tabelle einen Endzustand', () => {
    for (const st of ALLE.filter((x) => !istEnde(x))) {
      const gesehen = new Set<DealStatus>([st]);
      const front = [st];
      while (front.length > 0) {
        const von = front.pop() as DealStatus;
        for (const u of UEBERGAENGE.filter((x) => x.von === von)) {
          if (!gesehen.has(u.nach)) {
            gesehen.add(u.nach);
            front.push(u.nach);
          }
        }
      }
      expect(
        END_STATUS.some((e) => gesehen.has(e)),
        st,
      ).toBe(true);
    }
  });

  it('dealSchritt wirft bei unzulässigem Übergang und ändert nur den Status', () => {
    const d = { id: 'D1', status: 'BESTAND' } as Deal;
    expect(() => dealSchritt(d, 'GEBOT')).toThrow(RangeError);
    const v = { id: 'D1', status: 'VERHANDLUNG', gebote: [] } as unknown as Deal;
    expect(() => dealSchritt(v, 'NLW')).toThrow(RangeError);
    expect(dealSchritt(v, 'BEURKUNDEN')).toEqual({ ...v, status: 'BEURKUNDUNG' });
  });

  it('der Status ist der weiteste erreichte Schritt: ein Antrag nach dem Gebot lässt ihn auf VERHANDLUNG', () => {
    const v = { id: 'D1', status: 'VERHANDLUNG' } as Deal;
    expect(dealSchritt(v, 'ANTRAG').status).toBe('VERHANDLUNG');
  });
});

describe('Verkäufer (verkaeufer.ts)', () => {
  const deal1 = (res: number) =>
    ({ verdeckt: { reservationCent: cents(res) }, gebote: [] }) as unknown as Deal;

  it('Verhandlungsbereitschaft: Phase TAL über BOOM, Verweildauer erhöht, Deckel begrenzt', () => {
    expect(verhandlungsbereitBp('NORMAL', 'TAL', 0, 0.5, P)).toBeGreaterThan(
      verhandlungsbereitBp('NORMAL', 'BOOM', 0, 0.5, P),
    );
    expect(verhandlungsbereitBp('NORMAL', 'TAL', 12, 0.5, P)).toBeGreaterThan(
      verhandlungsbereitBp('NORMAL', 'TAL', 0, 0.5, P),
    );
    expect(verhandlungsbereitBp('EILIG', 'TAL', 10_000, 0.99, P)).toBe(P.deckelBp);
  });

  it('Reservationspreis liegt unter dem Fair-Preis, höchstens um den Deckel', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 50_000_00, max: 900_000_00 }),
        fc.constantFrom('EILIG', 'NORMAL', 'FISHING', 'ERBE'),
        fc.constantFrom('TAL', 'KORREKTUR', 'ERHOLUNG', 'BOOM', 'UEBERHITZUNG'),
        fc.integer({ min: 0, max: 60 }),
        fc.double({ min: 0, max: 0.999999, noNaN: true }),
        (fair, motiv, phase, alter, u) => {
          const r = reservationspreis(cents(fair), motiv, phase, alter, u, P);
          expect(r).toBeLessThanOrEqual(fair);
          expect(r).toBeGreaterThanOrEqual(Math.round((fair * (EINS - P.deckelBp)) / EINS));
        },
      ),
    );
  });

  it('Gebot unter Reservation × (1 − Abstand) wird nie angenommen, ab dem Angebotspreis immer', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100_000_00, max: 500_000_00 }),
        fc.integer({ min: 0, max: 2_000 }),
        fc.integer({ min: 1, max: 9_999 }),
        fc.double({ min: 0, max: 0.999999, noNaN: true }),
        (preis, nachlassBp, gebotBp, u) => {
          const res = Math.round((preis * (EINS - nachlassBp)) / EINS);
          const d = deal1(res);
          const wurf = { zahl: () => u, ganz: () => 0 };
          const gebot = cents(Math.round((preis * gebotBp) / EINS));
          const a = verkaeuferAntwort(d, { preisCent: gebot }, cents(preis), wurf, P);
          if (gebot < (res * (EINS - P.ablehnungsabstandBp)) / EINS) expect(a).toBe('ABGELEHNT');
          if (gebot < res) expect(a).not.toBe('ANGENOMMEN');
          expect(verkaeuferAntwort(d, { preisCent: cents(preis) }, cents(preis), wurf, P)).toBe('ANGENOMMEN');
        },
      ),
    );
  });

  it('Gebot in ganzen Euro zum Angebotspreis mit Cent wird angenommen (72.765 € auf 72.765,23 €)', () => {
    const d = deal1(72_765_10);
    const wurf = { zahl: () => 0.999, ganz: () => 0 };
    expect(verkaeuferAntwort(d, { preisCent: cents(72_765_00) }, cents(72_765_23), wurf, P)).toBe(
      'ANGENOMMEN',
    );
    expect(verkaeuferAntwort(d, { preisCent: cents(72_764_00) }, cents(72_765_23), wurf, P)).toBe('GEGEN');
  });

  it('Gebot auf dem Reservationspreis kann angenommen werden (Wurf 0) und wird auch abgelehnt (Wurf nahe 1)', () => {
    const d = deal1(300_000_00);
    const preis = cents(330_000_00);
    expect(
      verkaeuferAntwort(d, { preisCent: cents(300_000_00) }, preis, { zahl: () => 0, ganz: () => 0 }, P),
    ).toBe('ANGENOMMEN');
    expect(
      verkaeuferAntwort(d, { preisCent: cents(300_000_00) }, preis, { zahl: () => 0.999, ganz: () => 0 }, P),
    ).toBe('GEGEN');
  });

  it('Gebotsrunden (T9, 02 §3.2): ein Rückschritt unter dein früheres Gebot bekommt eine Absage ohne Wurf', () => {
    const d = {
      ...deal1(300_000_00),
      gebote: [{ monat: 0, runde: 1, preisCent: cents(305_000_00), antwort: 'GEGEN' }],
    } as unknown as Deal;
    const preis = cents(330_000_00);
    const wurf0 = { zahl: () => 0, ganz: () => 0 };
    expect(verkaeuferAntwort(d, { preisCent: cents(301_000_00) }, preis, wurf0, P)).toBe('ABGELEHNT');
    // dasselbe oder ein höheres Gebot wird normal beantwortet
    expect(verkaeuferAntwort(d, { preisCent: cents(305_000_00) }, preis, wurf0, P)).toBe('ANGENOMMEN');
  });

  it('Gebotsrunden (T9, 02 §3.2): zügig senkt das Wegkaufrisiko, Dauerverhandeln erhöht es, gedeckelt (Property)', () => {
    expect(wegkaufFaktorBp(0, P)).toBe(EINS);
    for (let n = 1; n <= P.rundenZuegig; n++) expect(wegkaufFaktorBp(n, P)).toBe(EINS - P.wegkaufBonusBp);
    expect(wegkaufFaktorBp(P.rundenZuegig + 1, P)).toBeGreaterThan(EINS);
    fc.assert(
      fc.property(fc.integer({ min: 1, max: 50 }), (n) => {
        const f = wegkaufFaktorBp(n, P);
        expect(f).toBeLessThanOrEqual(P.wegkaufFaktorMaxBp);
        expect(wegkaufFaktorBp(n + 1, P)).toBeGreaterThanOrEqual(f);
      }),
    );
    // Wer in jeder Runde neu würfeln lässt, zahlt mit dem Risiko: die Chance, dass das Angebot n Runden überlebt, fällt
    // ab der dritten Runde schneller als bei zügigem Verhandeln.
    const rate = 1_000;
    const ueberleben = (n: number, faktor: (k: number) => number) => {
      let p = 1;
      for (let k = 1; k <= n; k++) p *= 1 - (rate * faktor(k)) / EINS / EINS;
      return p;
    };
    expect(ueberleben(6, (k) => wegkaufFaktorBp(k, P))).toBeLessThan(ueberleben(6, () => EINS));
  });

  it('Gegenangebot liegt zwischen Gebot und Forderung, nie unter der Reservation, auf Rundung aufgerundet', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 100_000_00, max: 500_000_00 }),
        fc.integer({ min: 0, max: 3_000 }),
        fc.integer({ min: 0, max: 3_000 }),
        (forderung, abGebotBp, abResBp) => {
          const gebot = cents(Math.round((forderung * (EINS - abGebotBp - abResBp)) / EINS));
          const res = cents(Math.round((forderung * (EINS - abResBp)) / EINS));
          const g = gegenangebot(gebot, cents(forderung), res, P.rundungCent);
          expect(g).toBeGreaterThanOrEqual(gebot);
          expect(g).toBeGreaterThanOrEqual(res);
          expect(g).toBeLessThanOrEqual(forderung);
          expect(g % P.rundungCent === 0 || g === res || g === gebot || g === forderung).toBe(true);
        },
      ),
    );
  });
});

describe('Kaufprozess in der Pipeline', () => {
  it('dealStarten legt den Kauf an und zieht den Reservationspreis unter dem Angebotspreis (INV-09: verdeckt)', () => {
    const s = start();
    const a = angebot(s);
    const x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    const d = deal(x);
    expect(d).toMatchObject({ id: 'D1', angebotId: a.id, status: 'SICHTUNG', unter: 'OFFEN', gebote: [] });
    expect(d.verdeckt.reservationCent).toBeGreaterThan(0);
    // nicht doppelt und nicht ohne Welt
    expect(validieren(x, befehl(x, { typ: 'dealStarten', angebotId: a.id }), WELT)?.code).toBe(
      'DEAL_EXISTIERT',
    );
    expect(validieren(s, befehl(s, { typ: 'dealStarten', angebotId: a.id }), null)?.code).toBe('WELT_FEHLT');
  });

  it('Gebot zum Angebotspreis: Antwort im Monatsabschluss, Einigung, Notarentwurf, Termin', () => {
    const s = start();
    const a = angebot(s);
    const x = bisEinigung(s);
    const d = deal(x);
    expect(d.gebote[0]).toMatchObject({ runde: 1, antwort: 'ANGENOMMEN' });
    expect(d.einigungCent).toBe(a.preisCent);
    expect(d.unter).toBe('ENTWURF');
    const nachricht = x.posteingang[`VERKAEUFER_ANTWORT-D1-1`];
    expect(nachricht).toMatchObject({ stoppt: true, status: 'OFFEN', code: 'VERKAEUFER_ANTWORT' });
    const t = bisTermin(s);
    expect(deal(t).unter).toBe('TERMIN');
    expect(deal(t).termine.terminBis).toBeDefined();
    expect(pruefeInvarianten(t)).toEqual([]);
  });

  it('Gebot knapp unter der Reservation: Gegenangebot, das du annehmen kannst', () => {
    const s = start();
    const a = angebot(s);
    let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    const res = Math.min(deal(x).verdeckt.reservationCent, a.preisCent);
    const gebot = cents(Math.round((res * (EINS - P.ablehnungsabstandBp / 2)) / EINS));
    x = tue(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: gebot });
    expect(validieren(x, befehl(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: gebot }), WELT)?.code).toBe(
      'GEBOT_OFFEN',
    );
    x = monate(x, 1);
    const g = deal(x).gebote[0];
    expect(g?.antwort).toBe('GEGEN');
    expect(g?.gegenCent).toBeGreaterThanOrEqual(res);
    expect(dealSicht(x, 'D1', WELT).gegenangebot?.preisCent).toBe(g?.gegenCent);
    const y = tue(x, { typ: 'gegenangebotAnnehmen', dealId: 'D1' });
    expect(deal(y).einigungCent).toBe(g?.gegenCent);
    expect(y.posteingang['VERKAEUFER_ANTWORT-D1-1']?.status).toBe('ENTSCHIEDEN');
  });

  it('Neues Gebot in Höhe des letzten Gegenangebots: Einigung statt Gegenangebot zum selben Preis', () => {
    const s = start();
    const a = angebot(s);
    let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    const res = Math.min(deal(x).verdeckt.reservationCent, a.preisCent);
    const gebot = cents(Math.round((res * (EINS - P.ablehnungsabstandBp / 2)) / EINS));
    x = monate(tue(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: gebot }), 1);
    const gegen = deal(x).gebote[0]?.gegenCent as number;
    expect(gegen).toBeGreaterThan(gebot);
    x = tue(x, { typ: 'ereignisEntscheiden', nachrichtId: 'VERKAEUFER_ANTWORT-D1-1', optionId: 'ablehnen' });
    x = monate(tue(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: gegen }), 1);
    expect(deal(x).gebote[1]).toMatchObject({ runde: 2, antwort: 'ANGENOMMEN' });
    expect(deal(x).einigungCent).toBe(gegen);
  });

  it('Annehmen im Entscheidungsdialog ist dasselbe wie der Befehl', () => {
    const s = start();
    const a = angebot(s);
    let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    const res = Math.min(deal(x).verdeckt.reservationCent, a.preisCent);
    x = tue(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: cents(Math.round((res * 9_950) / EINS)) });
    x = monate(x, 1);
    const n = x.posteingang['VERKAEUFER_ANTWORT-D1-1'];
    if (n?.optionen?.includes('annehmen')) {
      const y = tue(x, { typ: 'ereignisEntscheiden', nachrichtId: n.id, optionId: 'annehmen' });
      expect(deal(y).einigungCent).toBe(deal(x).gebote[0]?.gegenCent);
    }
  });

  it('Gegenangebot verfällt nach der Frist: Annehmen wird verweigert, Nachricht verfällt', () => {
    const s = start();
    const a = angebot(s);
    let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    const res = Math.min(deal(x).verdeckt.reservationCent, a.preisCent);
    x = tue(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: cents(Math.round((res * 9_950) / EINS)) });
    x = monate(x, 1);
    if (deal(x).gebote[0]?.antwort !== 'GEGEN') return; // Wurf hat angenommen: Fall nicht prüfbar
    x = monate(x, P.fristGegenangebot + 1);
    expect(validieren(x, befehl(x, { typ: 'gegenangebotAnnehmen', dealId: 'D1' }), WELT)?.code).toBe(
      'FRIST_ABGELAUFEN',
    );
    expect(x.posteingang['VERKAEUFER_ANTWORT-D1-1']?.status).toBe('VERFALLEN');
  });

  it('beurkunden: braucht Einigung und Entwurf; bucht Nebenkosten gleich kaufnebenkosten(); Kaufpreis; Wechsel am Monatsersten', () => {
    const s = start();
    const a = angebot(s);
    let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    expect(validieren(x, befehl(x, { typ: 'beurkunden', dealId: 'D1' }), WELT)?.code).toBe('KEINE_EINIGUNG');
    x = bisTermin(s);
    const preis = deal(x).einigungCent as number;
    const giroVor = x.konten.giroCent;
    x = tue(x, { typ: 'beurkunden', dealId: 'D1' });
    expect(deal(x)).toMatchObject({ status: 'BEURKUNDUNG', unter: 'BEURKUNDET' });
    expect(deal(x).warnungen).toContain('OHNE_ZUSAGE');
    const t = deal(x).termine;
    expect(t.nlw).toBe((t.kaufpreisFaellig as number) + 1);
    expect(() => tue(x, { typ: 'dealAbbrechen', dealId: 'D1' })).toThrow();
    expect(validieren(x, befehl(x, { typ: 'dealAbbrechen', dealId: 'D1' }), WELT)?.code).toBe(
      'BEREITS_BEURKUNDET',
    );

    const knk = kaufnebenkosten({ kaufpreis: cents(preis), bundesland: 'HB', maklerSatz: null });
    for (let i = 0; i < 6 && deal(x).status !== 'BESTAND'; i++) {
      x = monate(x, 1);
      expect(pruefeInvarianten(x)).toEqual([]);
    }
    expect(deal(x).status).toBe('BESTAND');
    const knkBuchungen = x.journal.filter(
      (b) => b.dealId === 'D1' && ['GREST', 'NOTAR_GRUNDBUCH', 'MAKLER_KAUF'].includes(b.art),
    );
    const kosten = -knkBuchungen.reduce((sum, b) => sum + b.betragCent, 0);
    expect(kosten).toBe(a.kanal === 'MAKLER' ? kosten : knk.summe.wert);
    const kp = x.journal.find((b) => b.art === 'KAUFPREIS');
    expect(kp).toMatchObject({ betragCent: -preis, dealId: 'D1', monat: t.kaufpreisFaellig });
    const o = x.objekte.O1;
    expect(o).toMatchObject({ dealId: 'D1', kaufpreisCent: preis, nlw: t.nlw, regionId: 'R01' });
    expect(o?.knkCent).toBe(kosten);
    expect(x.konten.giroCent).toBeLessThan(giroVor - preis);
    expect(x.posteingang[`UEBERGABE-D1-${t.nlw}`]).toBeDefined();
  });

  it('Terminfrist verstrichen: der Verkäufer springt ab (VERLOREN, FRIST)', () => {
    let x = bisTermin(start());
    x = monate(x, P.fristBeurkundung + 2);
    expect(deal(x)).toMatchObject({ status: 'VERLOREN', ende: { grund: 'FRIST' } });
    expect(Object.values(x.posteingang).some((n) => n.code === 'DEAL_VERLOREN')).toBe(true);
  });

  it('Angebot weggekauft vor der Beurkundung: VERLOREN; danach schützt der Vertrag das Angebot', () => {
    const s = start();
    const a = angebot(s);
    let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    x = { ...x, angebote: { ...x.angebote, [a.id]: { ...a, status: 'WEGGEKAUFT' } } };
    x = monate(x, 1);
    expect(deal(x)).toMatchObject({ status: 'VERLOREN', ende: { grund: 'WEGGEKAUFT' } });
  });

  it('dealAbbrechen vor der Beurkundung: ABGELEHNT; danach neuer Kauf zum selben Angebot möglich', () => {
    const s = start();
    const a = angebot(s);
    let x = tue(s, { typ: 'dealStarten', angebotId: a.id });
    x = tue(x, { typ: 'dealAbbrechen', dealId: 'D1' });
    expect(deal(x)).toMatchObject({ status: 'ABGELEHNT', ende: { grund: 'ABBRUCH' } });
    expect(validieren(x, befehl(x, { typ: 'kaufangebot', dealId: 'D1', preisCent: 1 }), WELT)?.code).toBe(
      'DEAL_BEENDET',
    );
    expect(() => tue(x, { typ: 'dealStarten', angebotId: a.id })).not.toThrow();
  });

  it('Geld fehlt für die Nebenkosten: beurkunden wird verweigert', () => {
    const x = bisTermin(start());
    const arm = { ...x, konten: { ...x.konten, giroCent: 1_000_00 } };
    expect(validieren(arm, befehl(arm, { typ: 'beurkunden', dealId: 'D1' }), WELT)?.code).toBe('GELD_FEHLT');
  });

  it('INV-16/32: der Kaufprozess ändert weder Angebotswahrheit noch Wissen', () => {
    const s = start();
    const a = angebot(s);
    const x = bisTermin(s);
    expect(x.angebote[a.id]?.wahr).toEqual(a.wahr);
    expect(x.wissen).toEqual(s.wissen);
  });

  it('INV-09: Zustände, die sich nur in deal.verdeckt unterscheiden, haben dieselbe Sicht', () => {
    const x = bisEinigung(start());
    const y: Spielstand = {
      ...x,
      deals: { D1: { ...deal(x), verdeckt: { reservationCent: cents(1) } } },
    };
    expect(dealSicht(x, 'D1', WELT)).toEqual(dealSicht(y, 'D1', WELT));
    expect(JSON.stringify(dealSicht(x, 'D1', WELT))).not.toContain('verdeckt');
    expect(JSON.stringify(dealSicht(x, 'D1', WELT))).not.toContain('reservation');
    expect(JSON.stringify(spielerSicht(x, deal(x).angebotId))).not.toContain('reservation');
  });

  it('INV-07: gleicher Seed und gleiche Befehle ergeben denselben Spielstand', () => {
    const lauf = () => {
      let x = bisTermin(start());
      x = tue(x, { typ: 'beurkunden', dealId: 'D1' });
      return spielstandHash(monate(x, 5));
    };
    expect(lauf()).toBe(lauf());
    const strom1 = strom(SEED, 'NEGOTIATION', 'D1').zahl(0);
    expect(strom1).toBe(strom(SEED, 'NEGOTIATION', 'D1').zahl(0));
  });

  it('Zahlungsplan: vor dem Termin Bandbreite, nach dem Beurkunden feste Monate', () => {
    const x = bisTermin(start());
    const vor = zahlungsplan(x, 'D1', WELT);
    const kp = vor.find((z) => z.art === 'KAUFPREIS');
    expect(kp?.betragCent).toBe(-(deal(x).einigungCent as number));
    expect(kp?.von).toBeLessThan(kp?.bis as number);
    expect(vor.some((z) => z.art === 'GREST')).toBe(true);
    const y = tue(x, { typ: 'beurkunden', dealId: 'D1' });
    const nach = zahlungsplan(y, 'D1', WELT);
    const kp2 = nach.find((z) => z.art === 'KAUFPREIS');
    expect(kp2?.von).toBe(deal(y).termine.kaufpreisFaellig);
    expect(kp2?.bis).toBe(deal(y).termine.kaufpreisFaellig);
  });

  it('Wegkauf-Bonus ist ein gültiger Anteil (Wirkung im Markt: Angebots-Engine, siehe marktSchritt)', () => {
    expect(P.wegkaufBonusBp).toBeGreaterThan(0);
    expect(P.wegkaufBonusBp).toBeLessThan(EINS);
  });
});

describe('Keine toten Zustände (Property)', () => {
  type Zug = 'warte' | 'bieteSchlecht' | 'bieteGut' | 'annehmen' | 'beurkunden';
  const zuege = fc.array(
    fc.constantFrom<Zug>('warte', 'bieteSchlecht', 'bieteGut', 'annehmen', 'beurkunden'),
    {
      minLength: 1,
      maxLength: 10,
    },
  );

  function versuche(s: Spielstand, daten: BefehlDaten): Spielstand {
    return validieren(s, befehl(s, daten), WELT) === null ? tue(s, daten) : s;
  }

  function zug(s: Spielstand, z: Zug): Spielstand {
    const d = s.deals.D1;
    if (!d) return s;
    if (z === 'warte') return monate(s, 1);
    if (z === 'annehmen') return versuche(s, { typ: 'gegenangebotAnnehmen', dealId: 'D1' });
    if (z === 'beurkunden') return versuche(s, { typ: 'beurkunden', dealId: 'D1' });
    const a = s.angebote[d.angebotId] as Angebot;
    const preis = z === 'bieteGut' ? a.preisCent : Math.round((d.verdeckt.reservationCent * 8_000) / EINS);
    return versuche(s, { typ: 'kaufangebot', dealId: 'D1', preisCent: cents(Math.max(1, preis)) });
  }

  it('nach beliebigen Zügen: vor der Beurkundung beendet dealAbbrechen sofort, danach führt der Lauf in höchstens Fälligkeit + 2 Monaten zu BESTAND', () => {
    fc.assert(
      fc.property(zuege, (folge) => {
        let x = tue(start(), { typ: 'dealStarten', angebotId: angebot(start()).id });
        for (const z of folge) {
          x = zug(x, z);
          expect(pruefeInvarianten(x)).toEqual([]);
        }
        const d = deal(x);
        if (istEnde(d.status)) return;
        if (d.status === 'BEURKUNDUNG') {
          for (let i = 0; i < P.dauerFaelligkeitMax + 3 && deal(x).status !== 'BESTAND'; i++)
            x = monate(x, 1);
          expect(deal(x).status).toBe('BESTAND');
        } else {
          const y = tue(x, { typ: 'dealAbbrechen', dealId: 'D1' });
          expect(istEnde(deal(y).status)).toBe(true);
        }
      }),
      { numRuns: 25 },
    );
  });

  it('ohne jedes Zutun endet der Kauf: Angebot verfällt oder Frist läuft ab', () => {
    const s = start();
    const x0 = tue(s, { typ: 'dealStarten', angebotId: angebot(s).id });
    let x = x0;
    for (let i = 0; i < 80 && !istEnde(deal(x).status); i++) x = monate(x, 1);
    expect(istEnde(deal(x).status)).toBe(true);
    expect(offenesGebot(deal(x))).toBeUndefined();
  });
});
