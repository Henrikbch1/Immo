/** Aus Anstrichen wird Wissen (Z25 T5): Akte, Sicht (INV-09) und überlesene Stellen (Q27). */
import { describe, expect, it } from 'vitest';
import { aufdecken, leeresWissen } from '../akquise/aufdeckung.ts';
import { erwartetesHausgeldEigentuemer } from '../akquise/kaufprozess.ts';
import type { AngebotsWissen } from '../akquise/typen.ts';
import type { Angebot, Mangel, MangelCode } from '../angebote/typen.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { wahrheitBelegt } from '../maengel/select.ts';
import { spielerSicht } from '../projektion/spielerSicht.ts';
import type { Hilfestufe, Spielstand } from '../speichern/spielstand.ts';
import { vieleAngebote } from '../testhelfer/angebote.ts';
import { SEED, weltMit } from '../testhelfer/bestand.ts';
import { lese, neuerStapel, schliesseAb, stapelZu, streicheStelleAn } from './logik.ts';
import { dokumenteSicht } from './select.ts';
import type { DokumentStelle, StellenId } from './typen.ts';

const WELT = weltMit();
const ANGEBOTE = vieleAngebote(3_000);
const START = neuesSpiel({ profilId: 'S1', seed: SEED, welt: WELT });

const liefere = (a: Angebot, stufe: Hilfestufe): AngebotsWissen => ({
  ...leeresWissen(),
  dokumente: neuerStapel((a.eingestellt + 2) as MonthIndex, stufe),
});
const stellen = (w: AngebotsWissen, a: Angebot): DokumentStelle[] =>
  stapelZu(w, a, SEED).flatMap((d) => d.stellen);

/** Liest alles und streicht an, was `wahl` trifft. */
function lies(a: Angebot, wahl: (x: DokumentStelle) => boolean, stufe: Hilfestufe = 2, zu = true) {
  let w = liefere(a, stufe);
  for (const d of stapelZu(w, a, SEED)) w = lese(w, d.art);
  for (const x of stellen(w, a)) if (wahl(x)) w = streicheStelleAn(w, a, x.id, true, SEED);
  return zu ? schliesseAb(w, a, SEED, w.dokumente?.geliefert as MonthIndex) : w;
}
const nur =
  (...ids: StellenId[]) =>
  (x: DokumentStelle) =>
    ids.includes(x.id);
const wichtig = (x: DokumentStelle) => x.urteil === 'WICHTIG';
const nichts = () => false;

const finde = (art: Angebot['objektart'], ...codes: MangelCode[]): Angebot => {
  const a = ANGEBOTE.find(
    (x) => x.objektart === art && codes.every((c) => x.wahr.maengel.some((m) => m.code === c)),
  );
  if (!a) throw new Error(`kein Angebot mit ${codes.join()}`);
  return a;
};
const mit = (a: Angebot, w: AngebotsWissen): Spielstand => ({
  ...START,
  angebote: { [a.id]: a },
  wissen: { [a.id]: w },
});
const sicht = (a: Angebot, w: AngebotsWissen) => dokumenteSicht(mit(a, w), a.id);

describe('Anstriche füllen die Akte', () => {
  it('Wohnung: Miete, Fläche, Hausgeld, Rücklage, Erhöhung und Umlage kommen aus den angestrichenen Stellen', () => {
    const a = ANGEBOTE.find(
      (x) =>
        x.objektart === 'ETW' &&
        x.wahr.maengel.some((m) => m.code === 'SONDERUMLAGE') &&
        stellen(liefere(x, 2), x).some((y) => y.id === 'MIETVERTRAG.ERHOEHUNG'),
    ) as Angebot;
    const w = lies(a, () => true);
    const umlage = a.wahr.maengel.find((m) => m.code === 'SONDERUMLAGE') as Mangel;
    expect(w.merkmale.IST_MIETE).toMatchObject({ stufe: 'GEPRUEFT', wert: a.wahr.istMieteCent });
    expect(w.merkmale.WOHNFLAECHE).toMatchObject({ stufe: 'GEPRUEFT', wert: a.wahr.flaecheM2x100 });
    expect(w.merkmale.WEG).toMatchObject({ stufe: 'GEPRUEFT', wert: umlage.kostenCent, quelle: 'UNTERLAGE' });
    expect(w.befunde.SONDERUMLAGE).toBe(umlage.kostenCent);
    expect(w.befundBauteile?.SONDERUMLAGE).toBe(umlage.bauteil);
    expect(w.hausgeld?.gesamtCent).toBe(a.wahr.hausgeldCent);
    expect(w.ruecklageAnteilCent).toBeGreaterThan(0);
    expect(w.letzteErhoehung?.naechsteAb).toBe((w.letzteErhoehung?.monat ?? 0) + 12);
    const s = spielerSicht(mit(a, w), a.id);
    expect(s).toMatchObject({ hausgeld: w.hausgeld, letzteErhoehung: w.letzteErhoehung });
    // Die Kauferwartung rechnet ab jetzt mit dem gelesenen Hausgeld.
    expect(erwartetesHausgeldEigentuemer({ wissen: { [a.id]: w } }, a.id, a)).toBe(w.hausgeld?.eigenCent);
  });

  it('nichts angestrichen: Mit und ohne Mangel steht dasselbe in der Akte, nirgends „geprüft“', () => {
    const a = finde('ETW', 'SONDERUMLAGE');
    const ohne = { ...a, wahr: { ...a.wahr, maengel: [] } };
    const w = lies(a, nichts);
    expect(w).toEqual(lies(ohne, nichts));
    expect(w.merkmale).toEqual({});
    expect(w.befunde).toEqual({});
  });

  it('vor dem Abschluss wirkt kein Anstrich', () => {
    const a = finde('ETW', 'BAULAST');
    const offen = lies(a, () => true, 2, false);
    expect(offen).toEqual({ ...leeresWissen(), dokumente: offen.dokumente });
  });

  it('wer alle wichtigen Stellen anstreicht, hat jeden Befund der Checkliste', () => {
    for (const a of ANGEBOTE) {
      const w = lies(a, wichtig);
      const liste = aufdecken(a, 'UNTERLAGEN', w.dokumente?.geliefert as MonthIndex, SEED);
      expect(w.befunde).toEqual(liste.befunde);
      expect(w.befundBauteile).toEqual(liste.bauteile);
    }
  });

  it('Haus: nur ein Teil der Mieterliste belegt nur diesen Teil, die Summe bleibt eine Angabe', () => {
    const a = finde('MFH', 'MIETRUECKSTAND');
    const einheiten = a.wahr.einheiten ?? [];
    const i = einheiten.findIndex((e) => e.rueckstandCent > 0);
    const w = lies(a, nur(`MIETVERTRAG.EINHEIT.${i + 1}`));
    const laut = a.expose.einheiten ?? [];
    const summe = laut.reduce((x, e, k) => x + ((k === i ? einheiten[i] : e)?.istMieteCent ?? 0), 0);
    expect(w.merkmale.IST_MIETE).toEqual({ stufe: 'ANGABE', quelle: 'VERKAEUFER', wert: summe });
    expect(w.befunde.MIETRUECKSTAND).toBe(einheiten[i]?.rueckstandCent);
    const zeilen = spielerSicht(mit(a, w), a.id).einheiten ?? [];
    expect(zeilen.filter((z) => z.geprueft).map((z) => z.nr)).toEqual([i + 1]);
    const alle = lies(a, (x) => x.id.startsWith('MIETVERTRAG.EINHEIT'));
    expect(alle.merkmale.IST_MIETE).toMatchObject({ stufe: 'GEPRUEFT', wert: a.wahr.istMieteCent });
    expect(alle.merkmale.WOHNFLAECHE).toMatchObject({ stufe: 'GEPRUEFT', wert: a.wahr.flaecheM2x100 });
  });

  it('die Bank zieht nur den belegten Teil eines Rückstands ab', () => {
    const a = finde('MFH', 'MIETRUECKSTAND');
    const voll = a.wahr.maengel.find((m) => m.code === 'MIETRUECKSTAND')?.kostenCent as number;
    const teil = cents(Math.floor(voll / 3));
    expect(wahrheitBelegt(a.wahr, { MIETRUECKSTAND: teil }).maengel).toEqual([
      expect.objectContaining({ code: 'MIETRUECKSTAND', kostenCent: teil }),
    ]);
    const doppelt: Mangel[] = [
      { code: 'GEWERK', kostenCent: cents(300) },
      { code: 'GEWERK', kostenCent: cents(500) },
    ];
    expect(wahrheitBelegt({ ...a.wahr, maengel: doppelt }, { GEWERK: cents(800) }).maengel).toEqual(doppelt);
  });
});

describe('INV-09: Die Sicht verrät nur, was offen liegt', () => {
  /** Dieselbe Wohnung mit und ohne Mängel und geschönte Angaben. */
  const a = finde('ETW', 'SONDERUMLAGE');
  const b: Angebot = {
    ...a,
    wahr: {
      ...a.wahr,
      maengel: [
        { code: 'BAULAST', kostenCent: cents(400_000) },
        { code: 'MIETRUECKSTAND', kostenCent: cents(90_000) },
      ],
      istMieteCent: cents(a.wahr.istMieteCent - 5_000),
      flaecheM2x100: a.wahr.flaecheM2x100 - 300,
      hausgeldCent: cents(a.wahr.hausgeldCent + 4_000),
    },
  };

  it('vor dem Öffnen gleich, danach nur in den geöffneten Dokumenten verschieden', () => {
    for (const stufe of [1, 2, 3] as const) {
      expect(sicht(a, liefere(a, stufe))).toEqual(sicht(b, liefere(b, stufe)));
      const [x, y] = [a, b].map((o) => sicht(o, lese(liefere(o, stufe), 'LASTEN'))?.dokumente ?? []);
      expect(x?.map((d) => d.art)).toEqual(y?.map((d) => d.art));
      x?.forEach((d, i) => {
        if (d.art === 'LASTEN') expect(d).not.toEqual(y?.[i]);
        else expect(d).toEqual(y?.[i]);
      });
    }
  });

  it('vor dem Abschluss steht nirgends ein Urteil; wie viele Stellen wichtig sind, sagt nur der Lernmodus', () => {
    for (const stufe of [1, 2, 3] as const) {
      const s = sicht(
        a,
        lies(a, () => true, stufe, false),
      );
      expect(s?.dokumente.flatMap((d) => d.blatt?.stellen ?? []).every((x) => x.aufloesung === null)).toBe(
        true,
      );
      const anzahl = s?.dokumente.find((d) => d.art === 'PROTOKOLL')?.wichtig;
      expect(anzahl).toBe(stufe === 1 ? 1 : null);
    }
  });
});

describe('Überlesene Stellen (Q27)', () => {
  const a = finde('ETW', 'SONDERUMLAGE');
  const ueberlesene = (s: ReturnType<typeof sicht>) =>
    s?.dokumente.flatMap((d) => (d.blatt?.stellen ?? []).filter((x) => x.aufloesung?.ueberlesen)) ?? [];

  it('Lernmodus: sofort sichtbar und trotzdem in der Akte', () => {
    const w = lies(a, nur('LASTEN.KEINE_BAULAST'), 1);
    expect(ueberlesene(sicht(a, w)).map((x) => x.id)).toContain('PROTOKOLL.MASSNAHME');
    expect(w.befunde.SONDERUMLAGE).toBeGreaterThan(0);
    expect(w.dokumente?.angestrichen).toEqual(['LASTEN.KEINE_BAULAST']);
  });

  it('Standard und Profi: Solange du kaufen kannst, verrät nichts das Überlesene, auch nicht das Urteil zur Rücklage', () => {
    for (const stufe of [2, 3] as const) {
      const w = lies(a, nur('WIRTSCHAFTSPLAN.RUECKLAGE'), stufe);
      const s = sicht(a, w);
      expect(ueberlesene(s)).toEqual([]);
      const ruecklage = s?.dokumente.flatMap((d) => d.blatt?.stellen ?? []).filter((x) => x.aufloesung);
      expect(ruecklage?.map((x) => [x.id, x.aufloesung?.urteil])).toEqual([
        ['WIRTSCHAFTSPLAN.RUECKLAGE', 'GUT_ZU_WISSEN'],
      ]);
      expect(w.befunde).toEqual({});
      expect(JSON.stringify(spielerSicht(mit(a, w), a.id))).not.toContain('SONDERUMLAGE');
    }
  });

  it('ist das Angebot weg oder der Kauf beurkundet, stehen sie da, auch in ungeöffneten Dokumenten', () => {
    let w = lese(liefere(a, 2), 'LASTEN');
    w = schliesseAb(w, a, SEED, a.eingestellt);
    const s = mit(a, w);
    const deal = { angebotId: a.id, status: 'BEURKUNDUNG', unter: 'TERMIN' };
    const mitDeal = (d: object) =>
      dokumenteSicht({ ...s, deals: { D1: { ...deal, ...d } } } as unknown as Spielstand, a.id);
    expect(ueberlesene(mitDeal({}))).toEqual([]);
    for (const x of [
      mitDeal({ unter: 'BEURKUNDET' }),
      dokumenteSicht({ ...s, angebote: { [a.id]: { ...a, status: 'WEGGEKAUFT' } } }, a.id),
    ]) {
      expect(ueberlesene(x).map((y) => y.id)).toEqual(
        expect.arrayContaining(['PROTOKOLL.MASSNAHME', 'WIRTSCHAFTSPLAN.RUECKLAGE']),
      );
      expect(ueberlesene(x).every((y) => y.aufloesung?.urteil === 'WICHTIG')).toBe(true);
    }
  });
});
