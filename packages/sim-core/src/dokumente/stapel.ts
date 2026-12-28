/**
 * Der Stapel zu einem Angebot (Z25 T3): Dokumente mit Stellen aus Angebot, Seed und Liefermonat. Alle Zahlen kommen aus denselben
 * Funktionen, die nach dem Kauf gelten (Gemeinschaft, Vorgeschichte des Mietvertrags, Bauteile): Ein Papier widerspricht nie dem Bestand.
 *
 * Liest `wahr` und kennt die Urteile. Aufrufen dürfen das nur Befehl, Engine und Sicht; sie geben nur weiter, was offen liegt (INV-09).
 */
import { kommtVomMakler } from '../angebote/select.ts';
import type { Angebot, ExposeBaustein, Mangel, MangelCode } from '../angebote/typen.ts';
import { hausKostenPositionen } from '../betriebskosten/haus.ts';
import { BETRKV_KATALOG } from '../betriebskosten/katalog.ts';
import type { KostenArt } from '../betriebskosten/typen.ts';
import { bauteileVorKauf } from '../gebaeude/bauteile.ts';
import { faelligeGeKostenGesamtCent } from '../gebaeude/select.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { jahrVon, type MonthIndex } from '../kern/kalender.ts';
import { strom, type Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { sperrfristen } from '../vermietung/mieterhoehung.ts';
import { vorgeschichteVorKauf } from '../vermietung/uebernahme.ts';
import { hausgeld, ruecklageAnteilCent, wegVorKauf } from '../weg/hausgeld.ts';
import type { Weg } from '../weg/typen.ts';
import { versammlungsMonat } from '../weg/versammlung.ts';
import type { Beitrag, Dokument, DokumentArt, DokumentStelle, StellenId, StellenUrteil } from './typen.ts';

const EINS = 10_000;

type Position = { art: KostenArt; cent: number };

interface Kontext {
  a: Angebot;
  seed: string;
  geliefert: MonthIndex;
}

const wurfel = (k: Kontext, schluessel: string): Zufall => strom(k.seed, 'DOKUMENT', k.a.id, schluessel);

/** Trifft ein Anteil in Basispunkten? Ziehung 1 der Stelle, Ziehung 0 wählt die Fassung. */
const trifft = (k: Kontext, id: StellenId, anteilBp: number): boolean =>
  wurfel(k, id).zahl(1) * EINS < anteilBp;

function stelle(
  k: Kontext,
  id: StellenId,
  urteil: StellenUrteil,
  werte: DokumentStelle['werte'] = {},
  beitrag?: Beitrag[],
): DokumentStelle {
  const variante = wurfel(k, id).ganz(0, pw('dokument.varianten') - 1, 0);
  return { id, variante, werte, urteil, ...(beitrag ? { beitrag } : {}) };
}

/** Ergänzt die Werte für die Auflösung. */
const mitLoesung = (x: DokumentStelle, loesung: DokumentStelle['werte']): DokumentStelle => ({
  ...x,
  loesung,
});

/** Fassung eines Satzes im Exposé. Hängt nur an Angebot und Baustein, also an nichts Verdecktem. */
export const exposeVariante = (seed: string, angebotId: string, baustein: ExposeBaustein): number =>
  strom(seed, 'DOKUMENT', angebotId, `EXPOSE.${baustein}`).ganz(0, pw('dokument.varianten') - 1, 0);

const mangel = (a: Angebot, code: MangelCode): Mangel | undefined =>
  a.wahr.maengel.find((m) => m.code === code);

/** Bleibt der echte Wert mindestens um `schwelleBp` hinter der Angabe zurück? */
const weicht = (echt: number, angabe: number, schwelleBp: number): boolean =>
  (angabe - echt) * EINS >= angabe * schwelleBp && angabe > echt;

/** Laufende Kosten im Monat laut Papier: gesamt und der Teil, der beim Eigentümer bleibt. */
function hausgeldBeitrag(positionen: readonly Position[]): Extract<Beitrag, { art: 'HAUSGELD' }> {
  const summe = (p: readonly Position[]) => cents(p.reduce((x, y) => x + y.cent, 0));
  return {
    art: 'HAUSGELD',
    gesamtCent: summe(positionen),
    eigenCent: summe(positionen.filter((p) => !BETRKV_KATALOG[p.art].umlagefaehig)),
  };
}

/** Richtwert, mit dem du bis zur Unterlage rechnest: Betrag je m² mal Fläche laut Exposé. */
const richtwertCent = (a: Angebot): Cents =>
  cents(roundHalfAwayFromZero((pw('offers.hausgeld.jeM2') * a.expose.flaecheM2x100) / 100));

function kostenUrteil(istCent: number, richtCent: number): StellenUrteil {
  const abstand = Math.abs(istCent - richtCent) * EINS;
  return abstand >= richtCent * pw('dokument.wichtig.hausgeld') ? 'WICHTIG' : 'STIMMT';
}

const alsWerte = (positionen: readonly Position[], faktor = 1): Record<string, number> =>
  Object.fromEntries(positionen.map((p) => [p.art, p.cent * faktor]));

interface Massnahme {
  bauteil: string;
  gesamtCent: Cents;
  mangel: Mangel;
}

/** Vertagte Maßnahme am Gemeinschaftseigentum, mit den Kosten für das ganze Haus wie in der Versammlung nach dem Kauf. */
function massnahme(k: Kontext, weg: Weg): Massnahme | null {
  const m = mangel(k.a, 'SONDERUMLAGE');
  if (!m) return null;
  const bauteile = bauteileVorKauf(k.a, k.seed, k.geliefert);
  const mea = weg.einheiten[0]?.meaBp ?? 0;
  const f = faelligeGeKostenGesamtCent({ bauteile, flaecheM2x100: k.a.wahr.flaecheM2x100 }, mea, 0);
  return f ? { bauteil: f.bauteil, gesamtCent: f.gesamtCent, mangel: m } : null;
}

/** Zuletzt erneuertes Gemeinschaftseigentum der vergangenen Jahre, das nicht wieder ansteht. */
function erledigt(k: Kontext): { bauteil: string; jahr: number } | null {
  const heute = jahrVon(k.geliefert);
  const neu = bauteileVorKauf(k.a, k.seed, k.geliefert)
    .filter(
      (b) =>
        b.eigentum === 'GE' &&
        !b.mangel &&
        b.einbauJahr > k.a.wahr.baujahr &&
        b.einbauJahr < heute &&
        heute - b.einbauJahr <= pw('dokument.protokoll.erledigtJahre'),
    )
    .sort((x, y) => y.einbauJahr - x.einbauJahr)[0];
  return neu ? { bauteil: neu.typ, jahr: neu.einbauJahr } : null;
}

/** Letzte Versammlung vor der Lieferung, `zurueck` Jahre davor. */
function letzteVersammlung(weg: Weg, geliefert: MonthIndex, zurueck = 0): MonthIndex {
  const jahr = jahrVon(geliefert);
  const diesesJahr = versammlungsMonat(weg, jahr) < geliefert;
  return versammlungsMonat(weg, jahr - (diesesJahr ? 0 : 1) - zurueck);
}

/** Ein anderer Eigentümer: Nummer 1 ist die Wohnung, um die es geht. */
const andere = (k: Kontext, id: StellenId, weg: Weg): number =>
  wurfel(k, id).ganz(2, weg.einheiten.length, 2);

function protokoll(k: Kontext, weg: Weg, m: Massnahme | null): Dokument {
  const eigentuemer = weg.einheiten.length;
  const mitte: DokumentStelle[] = [];
  if (m) {
    const meaBp = weg.einheiten[0]?.meaBp ?? 0;
    const anteilig = (cent: number) => roundHalfAwayFromZero((Math.max(0, cent) * meaBp) / EINS);
    mitte.push(
      mitLoesung(
        stelle(k, 'PROTOKOLL.MASSNAHME', 'WICHTIG', { bauteil: m.bauteil, gesamtCent: m.gesamtCent }, [
          {
            art: 'BEFUND',
            code: 'SONDERUMLAGE',
            kostenCent: m.mangel.kostenCent,
            ...(m.mangel.bauteil ? { bauteil: m.mangel.bauteil } : {}),
          },
        ]),
        // Dein Anteil an den Kosten und der Teil davon, den die Rücklage heute nicht deckt.
        {
          meaBp,
          ruecklageCent: weg.ruecklageCent,
          anteilCent: m.mangel.kostenCent,
          umlageCent: anteilig(m.gesamtCent - weg.ruecklageCent),
        },
      ),
    );
  }
  const neu = erledigt(k);
  if (neu) mitte.push(stelle(k, 'PROTOKOLL.ERLEDIGT', 'HARMLOS', neu));
  if (!m || trifft(k, 'PROTOKOLL.KLEIN', pw('dokument.protokoll.klein'))) {
    const [von, bis] = [pw('dokument.protokoll.kleinMin'), pw('dokument.protokoll.kleinMax')];
    const schritt = 10_000;
    const gewuerfelt = wurfel(k, 'PROTOKOLL.KLEIN').ganz(von / schritt, bis / schritt, 2);
    // Bezahlt aus der Rücklage: Der Betrag bleibt in ihrem Rahmen.
    const betragCent = Math.min(gewuerfelt, Math.floor(weg.ruecklageCent / schritt)) * schritt;
    mitte.push(stelle(k, 'PROTOKOLL.KLEIN', 'HARMLOS', { betragCent }));
  }
  if (trifft(k, 'PROTOKOLL.STREIT', pw('dokument.protokoll.streit')))
    mitte.push(stelle(k, 'PROTOKOLL.STREIT', 'GUT_ZU_WISSEN', { nr: andere(k, 'PROTOKOLL.STREIT', weg) }));
  if (trifft(k, 'PROTOKOLL.RUECKSTAND', pw('dokument.protokoll.rueckstand')))
    mitte.push(
      stelle(k, 'PROTOKOLL.RUECKSTAND', 'GUT_ZU_WISSEN', { nr: andere(k, 'PROTOKOLL.RUECKSTAND', weg) }),
    );
  // Die Reihenfolge der mittleren Punkte wechselt: Wo etwas steht, soll nichts verraten.
  const folge = wurfel(k, 'PROTOKOLL.folge');
  const gemischt = mitte
    .map((x, i) => ({ x, rang: folge.zahl(i) }))
    .sort((p, q) => p.rang - q.rang)
    .map(({ x }) => x);
  const versammlung = letzteVersammlung(weg, k.geliefert);
  return {
    art: 'PROTOKOLL',
    kopf: { versammlungMonat: versammlung, eigentuemer },
    stellen: [
      stelle(k, 'PROTOKOLL.ABRECHNUNG', 'HARMLOS', { jahr: jahrVon(versammlung) - 1 }),
      stelle(k, 'PROTOKOLL.PLAN', 'HARMLOS'),
      ...gemischt,
      stelle(k, 'PROTOKOLL.TERMIN', 'HARMLOS', { terminMonat: versammlung + 12 }),
    ],
  };
}

function wirtschaftsplan(k: Kontext, weg: Weg, m: Massnahme | null): Dokument {
  const positionen = hausgeld(weg).map((p) => ({ art: p.position.art, cent: p.anteilCent }));
  const b = hausgeldBeitrag(positionen);
  const anteilCent = ruecklageAnteilCent(weg);
  const knapp = m !== null && weg.ruecklageCent < m.gesamtCent;
  return {
    art: 'WIRTSCHAFTSPLAN',
    kopf: { jahr: jahrVon(k.geliefert), meaBp: weg.einheiten[0]?.meaBp ?? 0 },
    stellen: [
      stelle(k, 'WIRTSCHAFTSPLAN.POSITIONEN', 'HARMLOS', alsWerte(positionen)),
      mitLoesung(
        stelle(
          k,
          'WIRTSCHAFTSPLAN.HAUSGELD',
          kostenUrteil(b.gesamtCent, richtwertCent(k.a)),
          { gesamtCent: b.gesamtCent, eigenCent: b.eigenCent },
          [b],
        ),
        { richtwertCent: richtwertCent(k.a) },
      ),
      {
        ...mitLoesung(
          stelle(
            k,
            'WIRTSCHAFTSPLAN.RUECKLAGE',
            knapp ? 'WICHTIG' : 'GUT_ZU_WISSEN',
            { standCent: weg.ruecklageCent, meaBp: weg.einheiten[0]?.meaBp ?? 0 },
            [{ art: 'RUECKLAGE', anteilCent }],
          ),
          { anteilCent },
        ),
        nurMit: 'PROTOKOLL.MASSNAHME',
      },
    ],
  };
}

function kostenaufstellung(k: Kontext): Dokument {
  const positionen = hausKostenPositionen(k.a.wahr.hausgeldCent);
  const b = hausgeldBeitrag(positionen);
  const richt = hausgeldBeitrag(hausKostenPositionen(richtwertCent(k.a)));
  return {
    art: 'KOSTENAUFSTELLUNG',
    kopf: { jahr: jahrVon(k.geliefert) - 1, einheiten: k.a.wahr.einheiten?.length ?? 1 },
    stellen: [
      stelle(k, 'KOSTENAUFSTELLUNG.POSITIONEN', 'HARMLOS', alsWerte(positionen, 12)),
      mitLoesung(
        stelle(
          k,
          'KOSTENAUFSTELLUNG.SUMME',
          kostenUrteil(b.gesamtCent, richt.gesamtCent),
          { gesamtJahrCent: b.gesamtCent * 12, eigenJahrCent: b.eigenCent * 12 },
          [b],
        ),
        { richtwertJahrCent: richt.gesamtCent * 12 },
      ),
    ],
  };
}

function mietvertrag(k: Kontext): Dokument {
  const { wahr, expose } = k.a;
  const schwelle = pw('dokument.wichtig.angabe');
  const angabe = (echt: number, laut: number): StellenUrteil =>
    weicht(echt, laut, schwelle) ? 'WICHTIG' : 'STIMMT';
  const stellen: DokumentStelle[] = [];
  if (wahr.einheiten) {
    wahr.einheiten.forEach((e, i) => {
      const nr = i + 1;
      const laut = expose.einheiten?.[i];
      const vor = vorgeschichteVorKauf(k.a, k.seed, nr);
      const auffaellig =
        e.rueckstandCent > 0 ||
        (laut !== undefined &&
          (weicht(e.istMieteCent, laut.istMieteCent, schwelle) ||
            weicht(e.flaecheM2x100, laut.flaecheM2x100, schwelle)));
      stellen.push(
        mitLoesung(
          stelle(
            k,
            `MIETVERTRAG.EINHEIT.${nr}`,
            auffaellig ? 'WICHTIG' : 'STIMMT',
            {
              nr,
              flaecheM2x100: e.flaecheM2x100,
              mieteCent: e.istMieteCent,
              offenCent: e.rueckstandCent,
              ...(vor ? { beginnMonat: vor.beginn } : {}),
              ...(vor?.letzteErhoehung !== undefined ? { erhoehungMonat: vor.letzteErhoehung } : {}),
            },
            [
              {
                art: 'EINHEIT',
                nr,
                flaecheM2x100: e.flaecheM2x100,
                istMieteCent: e.istMieteCent,
                rueckstandCent: e.rueckstandCent,
              },
            ],
          ),
          {
            exposeMieteCent: laut?.istMieteCent ?? e.istMieteCent,
            exposeFlaecheM2x100: laut?.flaecheM2x100 ?? e.flaecheM2x100,
          },
        ),
      );
    });
    return { art: 'MIETVERTRAG', kopf: { einheiten: wahr.einheiten.length }, stellen };
  }
  const vor = vorgeschichteVorKauf(k.a, k.seed);
  const rueckstand = mangel(k.a, 'MIETRUECKSTAND');
  if (vor) stellen.push(stelle(k, 'MIETVERTRAG.BEGINN', 'HARMLOS', { beginnMonat: vor.beginn }));
  stellen.push(
    mitLoesung(
      stelle(
        k,
        'MIETVERTRAG.FLAECHE',
        angabe(wahr.flaecheM2x100, expose.flaecheM2x100),
        { flaecheM2x100: wahr.flaecheM2x100 },
        [{ art: 'MERKMAL', merkmal: 'WOHNFLAECHE', wert: wahr.flaecheM2x100 }],
      ),
      { exposeFlaecheM2x100: expose.flaecheM2x100 },
    ),
    mitLoesung(
      stelle(
        k,
        'MIETVERTRAG.MIETE',
        angabe(wahr.istMieteCent, expose.istMieteCent),
        { mieteCent: wahr.istMieteCent },
        [{ art: 'MERKMAL', merkmal: 'IST_MIETE', wert: wahr.istMieteCent }],
      ),
      { exposeMieteCent: expose.istMieteCent },
    ),
  );
  if (vor?.letzteErhoehung !== undefined) {
    const frist = sperrfristen(vor);
    const naechsteAb = Math.max(frist.unveraendert15ErfuelltAb, frist.seitLetzter12ErfuelltAb) as MonthIndex;
    stellen.push(
      mitLoesung(
        stelle(
          k,
          'MIETVERTRAG.ERHOEHUNG',
          // Wichtig, solange sie dich noch sperrt. Danach zählt sie nur noch bei der Kappungsgrenze.
          naechsteAb > k.geliefert ? 'WICHTIG' : 'GUT_ZU_WISSEN',
          {
            erhoehungMonat: vor.letzteErhoehung,
            vorherCent: vor.historie?.[0]?.kaltmieteCent ?? wahr.istMieteCent,
            mieteCent: wahr.istMieteCent,
          },
          [{ art: 'ERHOEHUNG', monat: vor.letzteErhoehung, naechsteAb }],
        ),
        { naechsteAbMonat: naechsteAb },
      ),
    );
  }
  stellen.push(
    stelle(k, 'MIETVERTRAG.KLAUSEL', 'HARMLOS', { betragCent: pw('dokument.mietvertrag.kleinreparatur') }),
    stelle(
      k,
      'MIETVERTRAG.ZAHLUNGEN',
      rueckstand ? 'WICHTIG' : 'STIMMT',
      { offenCent: rueckstand?.kostenCent ?? 0 },
      rueckstand ? [{ art: 'BEFUND', code: 'MIETRUECKSTAND', kostenCent: rueckstand.kostenCent }] : undefined,
    ),
  );
  return { art: 'MIETVERTRAG', kopf: { einheiten: 1 }, stellen };
}

function lasten(k: Kontext): Dokument {
  const baulast = mangel(k.a, 'BAULAST');
  const stellen: DokumentStelle[] = [];
  if (trifft(k, 'LASTEN.LEITUNG', pw('dokument.lasten.leitung')))
    stellen.push(stelle(k, 'LASTEN.LEITUNG', 'HARMLOS'));
  if (trifft(k, 'LASTEN.WEG', pw('dokument.lasten.weg')))
    stellen.push(stelle(k, 'LASTEN.WEG', 'GUT_ZU_WISSEN'));
  if (trifft(k, 'LASTEN.GRUNDSCHULD', pw('dokument.lasten.grundschuld'))) {
    const jeM2 = wurfel(k, 'LASTEN.GRUNDSCHULD').ganz(
      pw('dokument.lasten.grundschuldMin'),
      pw('dokument.lasten.grundschuldMax'),
      2,
    );
    const schritt = 500_000;
    const betragCent =
      roundHalfAwayFromZero((jeM2 * k.a.expose.flaecheM2x100) / 100 / schritt) * schritt || schritt;
    stellen.push(stelle(k, 'LASTEN.GRUNDSCHULD', 'HARMLOS', { betragCent }));
  }
  stellen.push(
    baulast
      ? mitLoesung(
          stelle(k, 'LASTEN.BAULAST', 'WICHTIG', {}, [
            { art: 'BEFUND', code: 'BAULAST', kostenCent: baulast.kostenCent },
          ]),
          { minderwertCent: baulast.kostenCent },
        )
      : stelle(k, k.a.ohneBaulasten ? 'LASTEN.OHNE_VERZEICHNIS' : 'LASTEN.KEINE_BAULAST', 'STIMMT'),
  );
  return { art: 'LASTEN', kopf: { standMonat: k.geliefert }, stellen };
}

/** Der Makler wiederholt, was schon im Exposé steht. */
function anschreiben(k: Kontext): Dokument {
  const { flaecheM2x100, istMieteCent } = k.a.expose;
  const zahlen = { flaecheM2x100, mieteCent: istMieteCent };
  return {
    art: 'ANSCHREIBEN',
    kopf: { standMonat: k.geliefert },
    stellen: [stelle(k, 'ANSCHREIBEN.ZUSAMMENFASSUNG', 'HARMLOS', zahlen)],
  };
}

const harmlos = (
  k: Kontext,
  art: DokumentArt,
  punkte: readonly string[],
  kopf: Dokument['kopf'],
): Dokument => ({
  art,
  kopf,
  stellen: punkte.map((p) => stelle(k, `${art}.${p}`, 'HARMLOS')),
});

/**
 * Stapel eines Angebots, geliefert im Monat `geliefert`. `zusatz`: auch die unwichtigen Seiten (Profi). Ohne Zustand und ohne Reihenfolge:
 * Öffnen, Neuladen und andere Angebote ändern nichts.
 */
export function stapel(a: Angebot, seed: string, geliefert: MonthIndex, zusatz: boolean): Dokument[] {
  const k: Kontext = { a, seed, geliefert };
  const haus = a.objektart === 'MFH';
  const brief = kommtVomMakler(a) ? [anschreiben(k)] : [];
  const police = zusatz
    ? [harmlos(k, 'VERSICHERUNG', ['UMFANG', 'BEITRAG'], { jahr: jahrVon(geliefert) })]
    : [];
  const ausweis: Dokument = { art: 'ENERGIEAUSWEIS', kopf: {}, stellen: [] };
  if (haus) return [...brief, kostenaufstellung(k), mietvertrag(k), lasten(k), ausweis, ...police];
  const weg = wegVorKauf(a, seed, geliefert);
  const m = massnahme(k, weg);
  const vorjahr = harmlos(k, 'PROTOKOLL_VORJAHR', ['ABRECHNUNG', 'PLAN', 'HAUSORDNUNG'], {
    versammlungMonat: letzteVersammlung(weg, geliefert, 1),
    eigentuemer: weg.einheiten.length,
  });
  return [
    ...brief,
    protokoll(k, weg, m),
    ...(zusatz ? [vorjahr] : []),
    wirtschaftsplan(k, weg, m),
    mietvertrag(k),
    lasten(k),
    ausweis,
    ...police,
  ];
}
