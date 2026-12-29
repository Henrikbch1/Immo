import { beforeAll, describe, expect, it } from 'vitest';
import { befehl, validieren } from '../befehle/befehle.ts';
import { sichtSpieler } from '../bewertung/sichten.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { strom } from '../kern/zufall.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, tue, weltMit } from '../testhelfer/bestand.ts';
import { standMitDarlehen } from '../testhelfer/darlehen.ts';
import { regionStatisch } from '../welt/typen.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';
import { interessentenImMonat, VERKAUF_UEBERGAENGE, verkaufUebergangErlaubt } from './logik.ts';
import { aktiverVorgang, verkaufsVorschau } from './select.ts';
import type { VerkaufStatus, Verkaufsvorgang } from './typen.ts';

const welt = weltMit(MPB_GILT);
let start: Spielstand;
beforeAll(() => {
  start = standMitDarlehen(welt, 24);
});

function wert(s: Spielstand): number {
  return sichtSpieler(s, regionStatisch(welt, 'R01'), 'O1')?.mitteCent ?? 0;
}

function vorgang(s: Spielstand, id = 'V1'): Verkaufsvorgang {
  return s.verkauf.vorgaenge[id] as Verkaufsvorgang;
}

/** Läuft Monat für Monat, bis eine Bedingung gilt (höchstens `max` Monate); prüft nebenbei die Invarianten. */
function bis(s: Spielstand, ende: (x: Spielstand) => boolean, max = 24): Spielstand {
  let x = s;
  for (let i = 0; i < max && !ende(x); i++) {
    x = monate(x, welt, 1);
    expect(pruefeInvarianten(x)).toEqual([]);
  }
  return x;
}

function verkaufBis(s: Spielstand, kanal: 'MAKLER' | 'PRIVAT'): Spielstand {
  let x = tue(s, welt, { typ: 'verkaufStarten', objektId: 'O1', kanal, listenpreisCent: wert(s) });
  x = bis(x, (y) => vorgang(y).gebote.some((g) => g.status === 'OFFEN'));
  const g = vorgang(x).gebote.find((b) => b.status === 'OFFEN');
  if (!g) throw new Error('kein Gebot');
  return tue(x, welt, { typ: 'angebotAnnehmen', vorgangId: 'V1', geboteId: g.id });
}

describe('Zustandsautomat des Verkaufs', () => {
  it('Übergänge: nur die Tabelle ist erlaubt, Endzustände haben keinen Ausgang', () => {
    const alle = Object.keys(VERKAUF_UEBERGAENGE) as VerkaufStatus[];
    for (const von of alle)
      for (const nach of alle)
        expect(verkaufUebergangErlaubt(von, nach)).toBe(VERKAUF_UEBERGAENGE[von].includes(nach));
    expect(VERKAUF_UEBERGAENGE.VOLLZOGEN).toEqual([]);
    expect(VERKAUF_UEBERGAENGE.ABGEBROCHEN).toEqual([]);
  });
});

describe('Kaufgebote', () => {
  it('sind glatte Beträge oder genau der Listenpreis', () => {
    const listen = 28_734_567;
    const gebote = Array.from({ length: 60 }, (_, i) =>
      interessentenImMonat(
        (...k) => strom('5eed0000000000000000000000000001', 'SALE', ...k),
        'V1',
        (300 + i) as MonthIndex,
        28_700_000,
        listen,
        'MAKLER',
        1,
      ),
    ).flat();
    expect(gebote.length).toBeGreaterThan(20);
    for (const g of gebote) expect(g.preisCent === listen || g.preisCent % 50_000 === 0).toBe(true);
    expect(gebote.some((g) => g.preisCent < listen)).toBe(true);
  });
});

describe('Verkaufsprozess (A08)', () => {
  it('Verkauf starten: Vorbereitung, dann Vermarktung; zweiter Verkauf desselben Objekts wird abgelehnt', () => {
    const x = tue(start, welt, {
      typ: 'verkaufStarten',
      objektId: 'O1',
      kanal: 'MAKLER',
      listenpreisCent: wert(start),
    });
    expect(vorgang(x).status).toBe('VORBEREITUNG');
    expect(aktiverVorgang(x, 'O1')?.id).toBe('V1');
    const fehler = validieren(
      x,
      befehl(x, { typ: 'verkaufStarten', objektId: 'O1', kanal: 'MAKLER', listenpreisCent: 1 }),
      welt,
    );
    expect(fehler?.code).toBe('VERKAUF_LAEUFT');
    expect(vorgang(monate(x, welt, 1)).status).toBe('VORBEREITUNG');
    expect(vorgang(monate(x, welt, 2)).status).toBe('VERMARKTUNG');
  });

  it('Abbruch hinterlässt nur die Inseratskosten, das Objekt bleibt im Bestand', () => {
    let x = tue(start, welt, {
      typ: 'verkaufStarten',
      objektId: 'O1',
      kanal: 'PRIVAT',
      listenpreisCent: wert(start),
    });
    expect(vorgang(x).kostenCent).toBeGreaterThan(0);
    x = tue(x, welt, { typ: 'verkaufAbbrechen', vorgangId: 'V1' });
    expect(vorgang(x).status).toBe('ABGEBROCHEN');
    expect(x.objekte.O1).toBeDefined();
    expect(x.darlehen.L1?.status).toBe('AUSGEZAHLT');
    expect(aktiverVorgang(x, 'O1')).toBeUndefined();
    // danach ist ein neuer Verkauf wieder möglich
    expect(
      validieren(
        x,
        befehl(x, { typ: 'verkaufStarten', objektId: 'O1', kanal: 'MAKLER', listenpreisCent: 1_000_000 }),
        welt,
      ),
    ).toBeNull();
  });

  it('Überpreis: bei doppeltem Wert kommt kein Gebot, bei marktgerechtem Preis kommen welche', () => {
    let teuer = tue(start, welt, {
      typ: 'verkaufStarten',
      objektId: 'O1',
      kanal: 'MAKLER',
      listenpreisCent: wert(start) * 2,
    });
    teuer = monate(teuer, welt, 12);
    expect(vorgang(teuer).gebote).toHaveLength(0);
    let fair = tue(start, welt, {
      typ: 'verkaufStarten',
      objektId: 'O1',
      kanal: 'MAKLER',
      listenpreisCent: wert(start),
    });
    fair = monate(fair, welt, 12);
    expect(vorgang(fair).gebote.length).toBeGreaterThan(0);
  });

  it('Vollzug: Objekt weg, Darlehen abgelöst, Δ Liquidität des Vorgangs = Netto des Wasserfalls, Invarianten halten', () => {
    const angenommen = verkaufBis(start, 'MAKLER');
    expect(vorgang(angenommen).status).toBe('VERHANDLUNG');
    const nachher = bis(angenommen, (y) => y.verkauf.vollzogen.O1 !== undefined, 36);
    const a = nachher.verkauf.vollzogen.O1;
    expect(a).toBeDefined();
    expect(nachher.objekte.O1).toBeUndefined();
    expect(nachher.einheiten.E1).toBeUndefined();
    expect(nachher.darlehen.L1?.status).toBe('ABGELOEST');
    expect(nachher.darlehen.L1?.restschuldCent).toBe(0);
    expect(vorgang(nachher).status).toBe('VOLLZOGEN');
    const summe = nachher.journal
      .filter((b) => b.ursache?.typ === 'BEFEHL' && b.ursache.id === 'V1')
      .reduce((acc, b) => acc + b.betragCent, 0);
    expect(summe).toBe(a?.wasserfall.nettoCent);
    const f = a?.wasserfall;
    expect(
      f && f.preisCent - f.maklerCent - f.notarLoeschungCent - f.restschuldCent - f.vfeCent - f.steuerCent,
    ).toBe(f?.nettoCent);
    expect(f?.maklerCent).toBeGreaterThan(0);
    // das Spiel läuft nach dem Verkauf weiter, auch über den Jahreswechsel (Steuer liest das Archiv)
    const weiter = bis(nachher, () => false, 14);
    expect(pruefeInvarianten(weiter)).toEqual([]);
    expect(weiter.objekte.O1).toBeUndefined();
  });

  it('Privatverkauf kostet keinen Makler; Σ Buchungen des Vorgangs mit Inserat = Netto', () => {
    const angenommen = verkaufBis(start, 'PRIVAT');
    const nachher = bis(angenommen, (y) => y.verkauf.vollzogen.O1 !== undefined, 36);
    const f = nachher.verkauf.vollzogen.O1?.wasserfall;
    expect(f?.maklerCent).toBe(0);
    expect(f?.inseratCent).toBeGreaterThan(0);
    const summe = nachher.journal
      .filter((b) => b.ursache?.typ === 'BEFEHL' && b.ursache.id === 'V1')
      .reduce((acc, b) => acc + b.betragCent, 0);
    expect(summe).toBe(f?.nettoCent);
  });

  it('Mindestpreis: Gebote darunter kommen abgelehnt an und werden nicht gemeldet', () => {
    let x = tue(start, welt, {
      typ: 'verkaufStarten',
      objektId: 'O1',
      kanal: 'MAKLER',
      listenpreisCent: wert(start),
      mindestpreisCent: wert(start) * 2,
    });
    x = monate(x, welt, 12);
    const gebote = vorgang(x).gebote;
    expect(gebote.length).toBeGreaterThan(0);
    expect(gebote.every((g) => g.status === 'ABGELEHNT')).toBe(true);
    expect(Object.values(x.posteingang).some((n) => n.code === 'VERKAUF_GEBOT')).toBe(false);
  });

  it('Vorschau ist hash-neutral und nennt je Kanal einen Wasserfall (INV-08)', () => {
    const vorher = pruefsumme(start);
    const v = verkaufsVorschau(start, 'O1', wert(start));
    expect(v.map((x) => x.kanal)).toEqual(['MAKLER', 'PRIVAT']);
    expect(pruefsumme(start)).toBe(vorher);
    const m = v[0]?.ergebnis.wasserfall;
    const p = v[1]?.ergebnis.wasserfall;
    expect(m && p && m.nettoCent < p.nettoCent).toBe(true);
  });

  it('deterministisch: derselbe Verkauf liefert denselben Hash', () => {
    const a = bis(verkaufBis(start, 'MAKLER'), (y) => y.verkauf.vollzogen.O1 !== undefined, 36);
    const b = bis(verkaufBis(start, 'MAKLER'), (y) => y.verkauf.vollzogen.O1 !== undefined, 36);
    expect(pruefsumme(a)).toBe(pruefsumme(b));
  });

  it('Befehle prüfen den Status', () => {
    const x = tue(start, welt, {
      typ: 'verkaufStarten',
      objektId: 'O1',
      kanal: 'MAKLER',
      listenpreisCent: wert(start),
    });
    const fehler = validieren(
      x,
      befehl(x, { typ: 'angebotAnnehmen', vorgangId: 'V1', geboteId: 'B1' }),
      welt,
    );
    expect(fehler?.code).toBe('VERKAUF_PHASE');
    expect(validieren(x, befehl(x, { typ: 'verkaufAbbrechen', vorgangId: 'V9' }), welt)?.code).toBe(
      'VERKAUF_UNBEKANNT',
    );
  });
});
