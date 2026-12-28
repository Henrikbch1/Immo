/**
 * Regression MFH (Z14): Objektart, Einheiten, Angebote, Prüfung, Bewirtschaftung und Wert eines Mehrfamilienhauses.
 * Gekauft wird das erste MFH des Startmarkts (Testhelfer); Bar, ohne Darlehen.
 */
import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { beauftrage } from '../akquise/aufdeckung.ts';
import { angebotParameter } from '../angebote/parameter.ts';
import { aktiveAngebotIds, maklerSatzKaeufer } from '../angebote/select.ts';
import type { Angebot } from '../angebote/typen.ts';
import {
  einheitenVon,
  gesamtflaecheM2x100,
  istAlleineigentum,
  nachFlaeche,
  objektArt,
} from '../bestand/select.ts';
import { jahresKosten } from '../betriebskosten/select.ts';
import { bewertungParameter } from '../bewertung/parameter.ts';
import { erklaereWertKern, wertKern } from '../bewertung/wertkern.ts';
import { kontextKandidaten } from '../ereignisse/ausloeser.ts';
import { gebaeudeFehler } from '../gebaeude/befehle.ts';
import { cents } from '../kern/geld.ts';
import { jahrVon, monthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { spielerSicht } from '../projektion/spielerSicht.ts';
import { migriere } from '../speichern/migration.ts';
import { SCHEMA_VERSION, type Spielstand, spielstandHash } from '../speichern/spielstand.ts';
import { MPB_GILT, monate, reichesSpiel, startMitObjekt, tue, weltMit } from '../testhelfer/bestand.ts';
import type { Mietvertrag } from '../vermietung/typen.ts';
import { regionStatisch } from '../welt/typen.ts';
import { pruefeInvarianten } from '../zeit/pipeline.ts';

const WELT = weltMit(MPB_GILT);

let mfhCache: Spielstand | undefined;
function mfh(): Spielstand {
  mfhCache ??= startMitObjekt(WELT, undefined, 'MFH');
  return mfhCache;
}
let etwCache: Spielstand | undefined;
function etw(): Spielstand {
  etwCache ??= startMitObjekt(WELT);
  return etwCache;
}

describe('Objektart (T1)', () => {
  it('ETW: ohne Art im Objekt, eine Einheit, WEG, kein Alleineigentum', () => {
    const s = etw();
    const o = s.objekte.O1 as NonNullable<(typeof s.objekte)[string]>;
    expect(o.art).toBeUndefined();
    expect(objektArt(o)).toBe('ETW');
    expect(istAlleineigentum(o)).toBe(false);
    expect(einheitenVon(s, 'O1').map((e) => e.id)).toEqual(['E1']);
    const s2 = monate(s, WELT, 2);
    expect(Object.keys(s2.weg)).toEqual(['W-O1']);
  });

  it('MFH: mindestens zwei Einheiten, keine WEG, Alleineigentum, Hauspolice gehört dir', () => {
    const s = monate(mfh(), WELT, 2);
    const o = s.objekte.O1 as NonNullable<(typeof s.objekte)[string]>;
    expect(objektArt(o)).toBe('MFH');
    expect(istAlleineigentum(o)).toBe(true);
    const liste = einheitenVon(s, 'O1');
    expect(liste.length).toBeGreaterThanOrEqual(pw('offers.mfh.einheiten.min'));
    expect(liste.length).toBeLessThanOrEqual(pw('offers.mfh.einheiten.max'));
    expect(liste.map((e) => e.id)).toEqual(liste.map((_, i) => `E1-${i + 1}`));
    expect(Object.keys(s.weg)).toEqual([]);
    const police = s.versicherung.policen['P-O1-GEBAEUDE'];
    expect(police?.ueberWeg).toBe(false);
    expect(police?.praemieJahrCent).toBeGreaterThan(0);
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Gesamtfläche der Einheiten ist die Fläche der Wahrheit (Summenwerte im Kopf)', () => {
    const s = mfh();
    const a = s.angebote[(s.objekte.O1 as { angebotId: string }).angebotId] as Angebot;
    expect(gesamtflaecheM2x100(s, 'O1')).toBe(a.wahr.flaecheM2x100);
    const mieten = einheitenVon(s, 'O1').flatMap((e) => (e.mvId ? [s.mietvertraege[e.mvId]] : []));
    expect(mieten.reduce((x, mv) => x + (mv as Mietvertrag).kaltmieteCent, 0)).toBe(a.wahr.istMieteCent);
  });

  it('Spielstände der aktuellen Version laden unverändert (kein Schemawechsel für ETW)', () => {
    const s = etw();
    expect(s.meta.schemaVersion).toBe(SCHEMA_VERSION);
    const m = migriere(JSON.parse(JSON.stringify(s)));
    expect(spielstandHash(m)).toBe(spielstandHash(s));
    expect(spielstandHash(migriere(JSON.parse(JSON.stringify(m))))).toBe(spielstandHash(m));
    const sm = migriere(JSON.parse(JSON.stringify(mfh())));
    expect(spielstandHash(sm)).toBe(spielstandHash(mfh()));
  });

  it('Hauptbuch bucht je Einheit und je Objekt konsistent (INV-01): Summe der Einheiten ist die des Objekts', () => {
    const s = monate(mfh(), WELT, 6);
    const kosten = s.journal.filter((b) => b.art === 'HAUSGELD_UMLAGEF' && b.objektId === 'O1');
    const jeEinheit = new Set(kosten.map((b) => b.einheitId));
    expect(jeEinheit.size).toBe(einheitenVon(s, 'O1').length);
    expect(
      kosten.every((b) => b.einheitId !== undefined && s.einheiten[b.einheitId]?.objektId === 'O1'),
    ).toBe(true);
    const summe = s.journal.reduce((a, b) => a + b.betragCent, 0);
    expect(summe).toBe(s.konten.giroCent);
  });
});

describe('Verteilung nach Fläche', () => {
  it('Property: Summe bleibt exakt, Anteile folgen der Fläche, Vorzeichen bleibt', () => {
    const s = mfh();
    fc.assert(
      fc.property(fc.integer({ min: -5_000_000, max: 5_000_000 }), (betrag) => {
        const teile = nachFlaeche(s, 'O1', betrag);
        expect(teile.reduce((a, t) => a + t.cent, 0)).toBe(betrag);
        for (const t of teile) expect(betrag >= 0 ? t.cent >= 0 : t.cent <= 0).toBe(true);
        const flaeche = gesamtflaecheM2x100(s, 'O1');
        for (const t of teile) {
          const e = s.einheiten[t.einheitId];
          const soll = (betrag * (e?.flaecheM2x100 ?? 0)) / flaeche;
          expect(Math.abs(t.cent - soll)).toBeLessThanOrEqual(1);
        }
      }),
    );
  });
});

describe('Abrechnung und Leerstand (T3)', () => {
  /** Zustand im Januar nach `n` Jahreswechseln (n = 2: das Vorjahr war ein volles Jahr in deiner Hand). */
  const nachJahreswechsel = (n = 1): Spielstand => {
    let x = mfh();
    const jahr0 = jahrVon(x.uhr.monat);
    for (
      let i = 0;
      i < 40 && !(jahrVon(x.uhr.monat) >= jahr0 + n && x.uhr.monat === monthIndex(jahrVon(x.uhr.monat), 1));
      i++
    ) {
      x = monate(x, WELT, 1);
    }
    return x;
  };

  it('Je vermieteter Einheit eine Abrechnung; leere Einheiten bekommen keine, ihre Kosten trägst du (INV-36)', () => {
    const s = nachJahreswechsel();
    // Leer seit dem Kauf: nie ein Vertrag (Bestandsmieter fehlt), also auch keine Abrechnung.
    const leer = einheitenVon(mfh(), 'O1').filter((e) => !e.mvId);
    const vermietet = einheitenVon(mfh(), 'O1').filter((e) => e.mvId);
    expect(leer.length).toBeGreaterThan(0);
    expect(Object.keys(s.abrechnungen).length).toBeGreaterThanOrEqual(vermietet.length);
    for (const e of leer) {
      expect(Object.values(s.mietvertraege).some((mv) => mv.einheitId === e.id)).toBe(false);
      expect(Object.values(s.abrechnungen).some((a) => a.einheitId === e.id)).toBe(false);
      expect(s.journal.some((b) => b.einheitId === e.id && b.art === 'HAUSGELD_UMLAGEF')).toBe(true);
    }
    expect(pruefeInvarianten(s)).toEqual([]);
  });

  it('Kosten je Einheit stammen aus dem Hauptbuch und summieren sich auf die gebuchten Hauskosten (nach Fläche)', () => {
    const s = nachJahreswechsel(2);
    const jahr = jahrVon(s.uhr.monat) - 1;
    const lo = monthIndex(jahr, 1);
    const hi = monthIndex(jahr, 12);
    const mvs = Object.values(s.mietvertraege).filter((mv) => mv.beginn <= lo && mv.ende === undefined);
    const kostenArten = ['GRUNDSTEUER', 'HAUSGELD_UMLAGEF', 'HAUSGELD_NICHT_UMLAGEF'];
    for (const mv of mvs) {
      const j = jahresKosten(s, mv, jahr);
      const gebucht = s.journal
        .filter(
          (b) =>
            b.einheitId === mv.einheitId &&
            b.monat >= lo &&
            b.monat <= hi &&
            (kostenArten.includes(b.art) || (b.art === 'VERSICHERUNG_PRAEMIE' && b.betrkvNr !== undefined)),
        )
        .reduce((a, b) => a - b.betragCent, 0);
      const summe = (j?.kosten ?? []).reduce((a, k) => a + k.kostenCent, 0);
      // Im Jahr nach dem Kauf ist die Einheit das ganze Jahr in deiner Hand und vermietet.
      expect(Math.abs(summe - gebucht)).toBeLessThanOrEqual(1);
    }
  });

  it('Property: Kosten der Mieter plus Leerstand des Eigentümers sind genau die gebuchten Kosten der Einheit (INV-36)', () => {
    const s = nachJahreswechsel(2);
    const jahr = jahrVon(s.uhr.monat) - 1;
    const lo = monthIndex(jahr, 1);
    const hi = monthIndex(jahr, 12);
    const kostenArten = ['GRUNDSTEUER', 'HAUSGELD_UMLAGEF', 'HAUSGELD_NICHT_UMLAGEF'];
    const mvs = Object.values(s.mietvertraege).filter((mv) => mv.beginn <= lo && mv.ende === undefined);
    expect(mvs.length).toBeGreaterThan(0);
    fc.assert(
      fc.property(fc.nat(mvs.length - 1), fc.integer({ min: 0, max: 12 }), (i, endeMonate) => {
        const mv = mvs[i] as Mietvertrag;
        // Zufällige Belegung: der Vertrag endet im Lauf des Jahres (endeMonate 12 = bleibt das ganze Jahr).
        const ende = endeMonate >= 12 ? undefined : ((lo + endeMonate + 1) as typeof lo);
        const x: Spielstand = {
          ...s,
          mietvertraege: { ...s.mietvertraege, [mv.id]: { ...mv, ...(ende === undefined ? {} : { ende }) } },
        };
        const j = jahresKosten(x, x.mietvertraege[mv.id] as Mietvertrag, jahr);
        const gebucht = s.journal
          .filter(
            (b) =>
              b.einheitId === mv.einheitId &&
              b.monat >= lo &&
              b.monat <= hi &&
              (kostenArten.includes(b.art) || (b.art === 'VERSICHERUNG_PRAEMIE' && b.betrkvNr !== undefined)),
          )
          .reduce((a, b) => a - b.betragCent, 0);
        const mieter = (j?.kosten ?? []).reduce((a, k) => a + k.kostenCent, 0);
        expect(Math.abs(mieter + (j?.leerstandCent ?? 0) - gebucht)).toBeLessThanOrEqual(2);
      }),
      { numRuns: 40 },
    );
  });

  it('Mieterwechsel in einer Einheit lässt die anderen unberührt', () => {
    const s0 = monate(mfh(), WELT, 2);
    const aktiv = einheitenVon(s0, 'O1').filter((e) => e.status === 'AKTIV');
    expect(aktiv.length).toBeGreaterThanOrEqual(2);
    const ziel = aktiv[0] as NonNullable<(typeof aktiv)[number]>;
    const mv = s0.mietvertraege[ziel.mvId as string] as Mietvertrag;
    const s1: Spielstand = {
      ...s0,
      einheiten: { ...s0.einheiten, [ziel.id]: { ...ziel, status: 'KUENDIGUNG', seit: s0.uhr.monat } },
      mietvertraege: {
        ...s0.mietvertraege,
        [mv.id]: { ...mv, kuendigung: { durch: 'MIETER', auszug: (s0.uhr.monat + 1) as typeof mv.beginn } },
      },
    };
    const s2 = monate(s1, WELT, 2);
    expect(s2.einheiten[ziel.id]?.status).not.toBe('AKTIV');
    for (const e of aktiv.slice(1)) {
      expect(s2.einheiten[e.id]?.mvId).toBe(e.mvId);
      expect(s2.mietvertraege[e.mvId as string]?.kaltmieteCent).toBe(
        s0.mietvertraege[e.mvId as string]?.kaltmieteCent,
      );
    }
    expect(pruefeInvarianten(s2)).toEqual([]);
  });
});

describe('Angebote und Prüfung (T2)', () => {
  const viele = (): Angebot[] => {
    const s = reichesSpiel(WELT);
    return aktiveAngebotIds(s, 'R01').map((id) => s.angebote[id] as Angebot);
  };

  it('gleicher Seed, gleiche Angebote inklusive MFH', () => {
    const a = viele();
    const b = viele();
    expect(b).toEqual(a);
    expect(a.some((x) => x.objektart === 'MFH')).toBe(true);
  });

  it('Anteil MFH im Strom folgt dem Parameter (über viele Angebote)', () => {
    let mfhN = 0;
    let n = 0;
    for (const seed of [
      '00112233445566778899aabbccddeeff',
      'a1b2c3d4e5f60718293a4b5c6d7e8f90',
      '0f1e2d3c4b5a69788796a5b4c3d2e1f0',
    ]) {
      const s = reichesSpiel(WELT, seed);
      for (const id of Object.keys(s.angebote)) {
        n++;
        if ((s.angebote[id] as Angebot).objektart === 'MFH') mfhN++;
      }
    }
    const soll = angebotParameter().mfhAnteilBp / 10_000;
    expect(mfhN / n).toBeGreaterThan(soll / 3);
    expect(mfhN / n).toBeLessThan(soll * 3);
  });

  it('Exposé schönt nur das Exposé; die Wahrheit je Einheit bleibt verdeckt bis zur Unterlagenprüfung (INV-09)', () => {
    const s = reichesSpiel(WELT);
    const a = viele().find((x) => x.objektart === 'MFH') as Angebot;
    expect(a.wahr.einheiten?.length).toBe(a.expose.einheiten?.length);
    const sicht0 = spielerSicht(s, a.id);
    expect(sicht0.einheiten?.every((e) => e.geprueft === null)).toBe(true);
    expect(JSON.stringify(sicht0)).not.toContain(
      `rueckstandCent":${String(a.wahr.einheiten?.find((e) => e.rueckstandCent > 0)?.rueckstandCent ?? -1)}`,
    );
    // Unterlagen anfordern und die Checkliste lesen lassen: je Einheit steht die geprüfte Miete im Wissen.
    let x = tue(s, WELT, { typ: 'unterlagenAnfordern', angebotId: a.id });
    x = monate(x, WELT, 4);
    const w = x.wissen[a.id];
    expect(w?.einheiten?.length).toBe(a.wahr.einheiten?.length);
    a.wahr.einheiten?.forEach((e, i) => {
      const g = w?.einheiten?.[i];
      expect(g?.istMiete.stufe === 'GEPRUEFT' && g.istMiete.wert).toBe(e.istMieteCent);
      expect(g?.rueckstandCent).toBe(e.rueckstandCent);
    });
    // Die Wahrheit hat sich dadurch nie geändert (INV-16).
    expect(x.angebote[a.id]?.wahr).toEqual(a.wahr);
  });

  it('Prüfung der Mieterliste kostet mit der Einheitenzahl mehr und dauert länger', () => {
    const r = reichesSpiel(WELT);
    const alle = viele();
    // Ohne Makler (Portal): Bei einem Maklerangebot besorgt der Makler die Unterlagen (acq.kosten.unterlagen.makler).
    const m = { ...(alle.find((x) => x.objektart === 'MFH') as Angebot), kanal: 'PORTAL' as const };
    const e = { ...(alle.find((x) => x.objektart === 'ETW') as Angebot), kanal: 'PORTAL' as const };
    const s = { ...r, angebote: { ...r.angebote, [m.id]: m, [e.id]: e } };
    const k = (id: string) => {
      const x = beauftrage(s, id, 'UNTERLAGEN');
      return x.wissen[id]?.laufend[0];
    };
    expect(k(m.id)?.kostenCent).toBeGreaterThan(k(e.id)?.kostenCent as number);
    expect(k(e.id)?.kostenCent).toBe(pw('acq.kosten.unterlagen'));
  });

  it('Unterlagen über den Makler kosten dich nur den Anteil acq.kosten.unterlagen.makler', () => {
    const r = reichesSpiel(WELT);
    const a = { ...(viele()[0] as Angebot), kanal: 'MAKLER' as const };
    const s = { ...r, angebote: { ...r.angebote, [a.id]: a } };
    const x = beauftrage(s, a.id, 'UNTERLAGEN');
    const erwartet = Math.round((pw('acq.kosten.unterlagen') * pw('acq.kosten.unterlagen.makler')) / 10_000);
    expect(x.wissen[a.id]?.laufend[0]?.kostenCent).toBe(erwartet);
    expect(x.konten.giroCent).toBe(s.konten.giroCent - erwartet);
  });

  it('Käufer-Makler beim MFH ohne Halbteilung: höherer Satz als bei der Wohnung (02 Zeile 901)', () => {
    expect(maklerSatzKaeufer({ kanal: 'MAKLER', objektart: 'MFH' })).toBe(pw('knk.makler.kaeuferSatzMfh'));
    expect(maklerSatzKaeufer({ kanal: 'MAKLER', objektart: 'ETW' })).toBe(pw('knk.makler.kaeuferSatz'));
    expect(pw('knk.makler.kaeuferSatzMfh')).toBeGreaterThan(pw('knk.makler.kaeuferSatz'));
    expect(maklerSatzKaeufer({ kanal: 'PORTAL', objektart: 'MFH' })).toBeNull();
  });

  it('Property: Einheiten des Angebots passen zu den Summen im Kopf', () => {
    for (const a of viele()) {
      if (!a.wahr.einheiten) continue;
      const sum = (f: (e: NonNullable<Angebot['wahr']['einheiten']>[number]) => number) =>
        (a.wahr.einheiten ?? []).reduce((x, e) => x + f(e), 0);
      expect(a.wahr.flaecheM2x100).toBe(sum((e) => e.flaecheM2x100));
      expect(a.wahr.istMieteCent).toBe(sum((e) => e.istMieteCent));
      expect(a.wahr.marktmieteCent).toBe(sum((e) => e.marktmieteCent));
      expect(a.expose.einheiten?.reduce((x, e) => x + e.istMieteCent, 0)).toBe(a.expose.istMieteCent);
      expect(a.wahr.maengel.some((m) => m.code === 'SONDERUMLAGE')).toBe(false);
    }
  });
});

describe('Marktwert MFH (T4)', () => {
  const s = reichesSpiel(WELT);
  const mfhAngebot = Object.values(s.angebote).find((a) => a.objektart === 'MFH') as Angebot;
  const statisch = regionStatisch(WELT, mfhAngebot.regionId);
  const region = s.regionen[mfhAngebot.regionId] as NonNullable<(typeof s.regionen)[string]>;

  it('eine Wertfunktion: explain() ist bitgleich zum Wert und zeigt Vergleichs- und Ertragsanteil mit Gewicht ω (MFH)', () => {
    const k = erklaereWertKern(statisch, region, mfhAngebot.wahr);
    expect(k.wert).toBe(wertKern(statisch, region, mfhAngebot.wahr));
    const ids = JSON.stringify(k);
    expect(ids).toContain('val.omega.MFH');
    expect(ids).not.toContain('val.omega.ETW');
  });

  it('Ertragsanteil wiegt beim MFH mehr als bei der Wohnung; höhere Marktmiete hebt den MFH-Wert', () => {
    const p = bewertungParameter();
    expect(p.omegaMfhBp).toBeLessThan(p.omegaBp);
    const hoeher = {
      ...mfhAngebot.wahr,
      marktmieteCent: cents(Math.round(mfhAngebot.wahr.marktmieteCent * 1.2)),
    };
    expect(wertKern(statisch, region, hoeher)).toBeGreaterThan(wertKern(statisch, region, mfhAngebot.wahr));
  });

  it('ETW-Wert unverändert: ohne Einheitenliste gilt ω ETW', () => {
    const etwA = Object.values(s.angebote).find((a) => a.objektart === 'ETW') as Angebot;
    const k = JSON.stringify(
      erklaereWertKern(
        regionStatisch(WELT, etwA.regionId),
        s.regionen[etwA.regionId] as typeof region,
        etwA.wahr,
      ),
    );
    expect(k).toContain('val.omega.ETW');
    expect(k).not.toContain('val.omega.MFH');
  });
});

describe('Review Z14: Haus ohne WEG', () => {
  it('Alle Bauteile gehören dir: Dach und Fassade kannst du selbst planen (keine Gemeinschaft)', () => {
    const s = monate(mfh(), WELT, 2);
    const g = s.gebaeude.O1;
    expect(g?.bauteile.every((b) => b.eigentum === 'SE')).toBe(true);
    expect(
      gebaeudeFehler(s, {
        id: 't',
        monat: s.uhr.monat,
        typ: 'massnahmePlanen',
        objektId: 'O1',
        bauteil: 'DACH',
        umfang: 'INSTANDSETZUNG',
      }),
    ).toBeNull();
    const e = monate(etw(), WELT, 2);
    expect(e.gebaeude.O1?.bauteile.find((b) => b.typ === 'DACH')?.eigentum).toBe('GE');
  });

  it('Ereignisse am Objekt entstehen einmal je Haus, Ereignisse am Mietvertrag je Einheit', () => {
    const s = monate(mfh(), WELT, 2);
    const n = einheitenVon(s, 'O1').length;
    expect(kontextKandidaten(s, ['objekt', 'einheit'])).toHaveLength(1);
    expect(kontextKandidaten(s, ['objekt'])).toHaveLength(1);
    expect(kontextKandidaten(s, ['mv', 'einheit'])).toHaveLength(n);
  });
});
