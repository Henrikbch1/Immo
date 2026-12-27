/**
 * Sicht der Seite Instandhaltung und Modernisierung (03 S-24): Bauteilplan, Maßnahmen mit Wirtschaftlichkeit, Tracker,
 * Umlage nach § 559 und Versicherungen. Rein aus dem Spielstand. Der wahre Zustand der Bauteile und verdeckte Mehrkosten
 * erscheinen nie (INV-09): Alter, Wissen als Spanne und die Angebote, wie du sie siehst.
 */
import {
  type Bauprojekt,
  type BauteilTyp,
  bauteilSichten,
  bauteilVon,
  deckungsVorschau,
  einheitIdFuer,
  erhaltungsanteilBp,
  fenster15Stand,
  foerderungCent,
  gebaeudeOrNull,
  leerstandMonate,
  type MassnahmeUmfang,
  type ModernisierungsUmlage,
  objektArt,
  offenesProjekt,
  POLICE_WAEHLBAR,
  type Police,
  type PoliceArt,
  policeAktiv,
  policenVonObjekt,
  projekteVonObjekt,
  projektFortschritt,
  pruefeProjektUmlage,
  pw,
  type Schadenfall,
  type Spielstand,
  schaedenVonObjekt,
  type UmlageVerfahren,
  umlagefaehigeProjekte,
  wendeVersicherungsBefehlAn,
  wertzuwachsCent,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, monatLang } from '../../spiel/texte.ts';
import { type FensterZeile, fensterZeile } from '../steuern/ansicht.ts';
import {
  BAUTEIL_NAME,
  DECKUNG_TEXT,
  GEFAHR_NAME,
  POLICE_DECKUNG,
  POLICE_NAME,
  PROJEKT_SCHRITT,
  SCHADEN_STATUS,
  UMLAGE_GRUND,
} from './texte.ts';

const EINS = 10_000;

export interface BauteilZeile {
  typ: BauteilTyp;
  name: string;
  eigentumText: string;
  alterText: string;
  lebensdauerText: string;
  wissenText: string;
  erneuerungText: string;
  kostenCent: number;
  ausgefallen: boolean;
  /** Du kannst es selbst planen (Sondereigentum, kein offenes Projekt). */
  planbar: boolean;
  /** Warum du es nicht planen kannst. */
  planGrund: string | null;
  /** Notreparatur möglich (Sondereigentum und ausgefallen). */
  notreparatur: boolean;
}

export interface SchrittAnsicht {
  status: Bauprojekt['status'];
  text: string;
  zustand: 'erledigt' | 'aktuell' | 'ausstehend';
}

export interface AngebotAnsicht {
  nr: number;
  qualitaetText: string;
  kostenCent: number;
  dauerMonate: number;
  foerderungCent: number;
  /** Einmalige Kosten nach Förderung. */
  nettoCent: number;
  /** Mieterhöhung je Monat nach § 559 (regulär), `null` ohne Umlage. */
  umlageMonatCent: number | null;
  umlageHinweis: string | null;
  wertzuwachsCent: number;
  /** Wie oft im Bau Mehrkosten auftauchen, als Wort. Der Risikowert selbst bleibt verdeckt. */
  mehrkostenText: string;
  /** Preis mit den höchsten Mehrkosten, die im Bau dazukommen können. */
  hoechstensCent: number;
}

export interface ProjektAnsicht {
  id: string;
  titel: string;
  umfang: MassnahmeUmfang;
  status: Bauprojekt['status'];
  schritte: SchrittAnsicht[];
  restText: string | null;
  baufortschrittBp: number;
  angebote: AngebotAnsicht[];
  /** Betrifft die vermietete Wohnung: Text vor der Beauftragung (AK-S24-2). */
  mieterHinweis: string | null;
  kostenText: string | null;
  /** Abschlag deines Handwerkers in der Region (Netzwerk), in den Angeboten schon enthalten. */
  nachlassText: string | null;
  umlage: UmlageAnsicht | null;
  umlageErklaert: string | null;
  wertzuwachs: number | null;
}

export interface UmlageOption {
  verfahren: UmlageVerfahren;
  name: string;
  erklaerung: string;
  zulaessig: boolean;
  grund: string | null;
  anrechenbarCent: number;
  erhoehungCent: number;
  gekappt: boolean;
}

export interface UmlageAnsicht {
  projektId: string;
  wirksamText: string;
  optionen: UmlageOption[];
  /** Grund, warum keine Umlage möglich ist (keine Mieterin oder kein Mieter, Erhöhung läuft). */
  sperre: string | null;
}

export interface PoliceZeile {
  id: string;
  name: string;
  deckung: string;
  praemieJahrCent: number;
  selbstbehaltCent: number;
  statusText: string;
  umlagefaehig: boolean;
  kuendbar: boolean;
}

export interface PoliceAngebot {
  art: PoliceArt;
  name: string;
  deckung: string;
  praemieJahrCent: number;
  selbstbehaltCent: number;
}

export interface SchadenZeile {
  id: string;
  titel: string;
  betragCent: number;
  statusText: string;
  deckungText: string;
  leistungCent: number | null;
  offen: boolean;
  frist: string;
}

export interface InstandhaltungAnsicht {
  objektId: string;
  bauteile: BauteilZeile[];
  projekte: ProjektAnsicht[];
  policen: PoliceZeile[];
  policenAngebot: PoliceAngebot[];
  schaeden: SchadenZeile[];
  leerstandMelden: { monate: number } | null;
  leerstandGemeldet: boolean;
  /** Stand der 15-%-Grenze aus S-30 (AK-S30-3: dieselbe Quelle wie die Steuern-Seite). */
  grenze: FensterZeile | null;
}

function jahre(n: number): string {
  return n === 1 ? '1 Jahr' : `${n} Jahre`;
}

/** Nach „in“ und „in bis zu“. */
function jahren(n: number): string {
  return n === 1 ? '1 Jahr' : `${n} Jahren`;
}

function spannenText(von: number, bis: number): string {
  if (bis <= 0) return 'jetzt oder bald';
  if (von === bis) return `in etwa ${jahren(bis)}`;
  if (von <= 0) return `in bis zu ${jahren(bis)}`;
  return `in ${von} bis ${bis} Jahren`;
}

function bauteilZeilen(s: Spielstand, objektId: string): BauteilZeile[] {
  const g = gebaeudeOrNull(s, objektId);
  if (!g) return [];
  const o = s.objekte[objektId];
  const deins = o && objektArt(o) === 'MFH' ? 'dein Haus' : 'deine Wohnung';
  return bauteilSichten(g, s.uhr.monat, o).map((b) => {
    const offen = offenesProjekt(s, objektId, b.typ);
    const se = b.eigentum === 'SE';
    return {
      typ: b.typ,
      name: BAUTEIL_NAME[b.typ],
      eigentumText: se ? deins : 'Gemeinschaft',
      alterText: jahre(b.alterJahre),
      lebensdauerText: `Nutzungsdauer etwa ${jahre(b.lebensdauerJ)}`,
      wissenText: b.wissen
        ? `Zustand etwa ${b.wissen.zustandGeschaetzt} von 100, plus oder minus ${b.wissen.spanne}`
        : 'Zustand unbekannt',
      erneuerungText: spannenText(b.erneuerungJahreVon, b.erneuerungJahreBis),
      kostenCent: b.kostenCent,
      ausgefallen: b.ausgefallen,
      planbar: se && !offen,
      planGrund: !se
        ? 'Das beschließt die Gemeinschaft in der Eigentümerversammlung.'
        : offen
          ? 'Dafür läuft schon eine Maßnahme.'
          : null,
      notreparatur: se && b.ausgefallen,
    };
  });
}

const ABLAUF: readonly Bauprojekt['status'][] = [
  'GEPLANT',
  'ANGEBOTE',
  'ANGEKUENDIGT',
  'BEAUFTRAGT',
  'BAU',
  'ABGENOMMEN',
];

function schritte(p: Bauprojekt): SchrittAnsicht[] {
  const aktuell = ABLAUF.indexOf(p.status);
  // „Angekündigt“ gibt es nur für eine Modernisierung in einer vermieteten Wohnung.
  const zeigen = ABLAUF.filter(
    (st) => st !== 'ANGEKUENDIGT' || p.angekuendigtMonat !== undefined || p.status === 'ANGEKUENDIGT',
  );
  return zeigen.map((st) => {
    const i = ABLAUF.indexOf(st);
    return {
      status: st,
      text: PROJEKT_SCHRITT[st],
      zustand:
        i < aktuell || p.status === 'ABGENOMMEN' ? 'erledigt' : i === aktuell ? 'aktuell' : 'ausstehend',
    };
  });
}

function mieterHinweis(s: Spielstand, p: Bauprojekt): string | null {
  const e = Object.hasOwn(s.einheiten, einheitIdFuer(p.objektId))
    ? s.einheiten[einheitIdFuer(p.objektId)]
    : undefined;
  if (e?.status !== 'AKTIV' || !e.mvId) return null;
  const aussen = p.bauteil === 'DACH' || p.bauteil === 'FASSADE' || p.bauteil === 'FENSTER';
  const minderung = formatProzentAusBp(
    pw(aussen ? 'building.bau.minderung.AUSSEN' : 'building.bau.minderung.INNEN'),
    0,
  );
  const teile = [
    `Die Wohnung ist vermietet. Während der Bauzeit mindert dein Mieter die Kaltmiete um etwa ${minderung}.`,
  ];
  if (p.umfang === 'MODERNISIERUNG')
    teile.push(
      `Du kündigst die Modernisierung drei Monate vorher an (§ 555c BGB). Baubeginn ist frühestens ${pw('building.ankuendigung.frist')} Monate nach der Ankündigung.`,
    );
  return teile.join(' ');
}

function angebote(s: Spielstand, p: Bauprojekt): AngebotAnsicht[] {
  const g = gebaeudeOrNull(s, p.objektId);
  if (!g) return [];
  const bt = bauteilVon(g, p.bauteil);
  return p.angebote.map((a) => {
    const foerderung = foerderungCent(p.bauteil, p.umfang, a.kostenCent);
    const hypo: Bauprojekt = {
      ...p,
      status: 'ABGENOMMEN',
      kostenCent: a.kostenCent,
      mehrkostenCent: 0 as Bauprojekt['mehrkostenCent'],
      foerderungCent: foerderung,
      erhaltungsanteilBp: erhaltungsanteilBp(bt, s.uhr.monat),
    };
    const u = p.umfang === 'MODERNISIERUNG' ? pruefeProjektUmlage(s, hypo, 'REGULAER') : null;
    return {
      nr: a.nr,
      qualitaetText: a.qualitaet === 1 ? 'günstig' : a.qualitaet === 2 ? 'mittel' : 'hochwertig',
      kostenCent: a.kostenCent,
      dauerMonate: a.dauerMonate,
      foerderungCent: foerderung,
      nettoCent: a.kostenCent - foerderung,
      umlageMonatCent: u?.ergebnis?.zulaessig ? u.ergebnis.erhoehungCent : null,
      umlageHinweis:
        p.umfang !== 'MODERNISIERUNG'
          ? 'Eine Instandsetzung kannst du nicht auf die Miete umlegen.'
          : u?.ergebnis?.zulaessig
            ? 'Mehrmiete ab dem übernächsten Monat nach der Erklärung, nach Abzug von Erhaltungsanteil und Förderung und nach Kappung.'
            : u?.sperre
              ? (UMLAGE_GRUND[u.sperre] ?? null)
              : u?.ergebnis?.grund
                ? (UMLAGE_GRUND[u.ergebnis.grund] ?? null)
                : 'Die Wohnung ist nicht vermietet. Eine Umlage fällt nicht an.',
      wertzuwachsCent: wertzuwachsCent(hypo),
      mehrkostenText: a.qualitaet === 1 ? 'häufiger' : a.qualitaet === 2 ? 'manchmal' : 'selten',
      hoechstensCent:
        a.kostenCent + Math.round((a.kostenCent * pw('building.angebote.mehrkostenMax')) / EINS),
    };
  });
}

function umlageAnsicht(s: Spielstand, p: Bauprojekt): UmlageAnsicht | null {
  if (!umlagefaehigeProjekte(s, p.objektId).some((x) => x.id === p.id)) return null;
  const optionen: UmlageOption[] = [];
  let sperre: string | null = null;
  const namen: Record<UmlageVerfahren, [string, string]> = {
    REGULAER: [
      'Regulär',
      'Du rechnest anrechenbare Kosten mit acht Prozent im Jahr, begrenzt durch die Kappung.',
    ],
    VEREINFACHT: [
      'Vereinfacht',
      'Pauschaler Abzug statt Einzelrechnung, nur bis zur Kostengrenze. Danach sind weitere Umlagen grundsätzlich fünf Jahre gesperrt.',
    ],
    HEIZUNG_559E: ['Heizung', ''],
  };
  for (const v of ['REGULAER', 'VEREINFACHT'] as const) {
    const u = pruefeProjektUmlage(s, p, v);
    if (u.sperre) {
      sperre = UMLAGE_GRUND[u.sperre] ?? null;
      break;
    }
    const r: ModernisierungsUmlage | undefined = u.ergebnis;
    if (!r) continue;
    optionen.push({
      verfahren: v,
      name: namen[v][0],
      erklaerung: namen[v][1],
      zulaessig: r.zulaessig,
      grund: r.grund ? (UMLAGE_GRUND[r.grund] ?? null) : null,
      anrechenbarCent: r.anrechenbarCent,
      erhoehungCent: r.erhoehungCent,
      gekappt: r.gekappt,
    });
  }
  return {
    projektId: p.id,
    wirksamText: `Die Erhöhung wirkt ${pw('building.umlage.wirksam')} Monate nach deiner Erklärung.`,
    optionen,
    sperre,
  };
}

function projektAnsicht(s: Spielstand, p: Bauprojekt): ProjektAnsicht {
  const f = projektFortschritt(p, s.uhr.monat);
  const laufend = p.status === 'ANGEKUENDIGT' || p.status === 'BEAUFTRAGT' || p.status === 'BAU';
  return {
    id: p.id,
    titel: `${BAUTEIL_NAME[p.bauteil]}: ${p.umfang === 'MODERNISIERUNG' ? 'Modernisierung' : 'Instandsetzung'}`,
    umfang: p.umfang,
    status: p.status,
    schritte: schritte(p),
    restText:
      f.restMonate === null
        ? laufend
          ? 'Der Zeitplan steht, sobald die Arbeiten beginnen.'
          : null
        : p.status === 'ABGENOMMEN'
          ? null
          : f.restMonate === 0
            ? 'Die Abnahme steht diesen Monat an.'
            : `Noch etwa ${f.restMonate === 1 ? '1 Monat' : `${f.restMonate} Monate`} bis zur Abnahme.`,
    baufortschrittBp: f.baufortschrittBp,
    angebote: p.status === 'ANGEBOTE' ? angebote(s, p) : [],
    mieterHinweis: p.status === 'GEPLANT' || p.status === 'ANGEBOTE' ? mieterHinweis(s, p) : null,
    kostenText:
      p.status === 'GEPLANT' || p.status === 'ANGEBOTE'
        ? null
        : `Vereinbart ${euro(p.kostenCent, true)}${p.foerderungCent > 0 ? `, Förderung ${euro(p.foerderungCent, true)}` : ''}${p.status === 'ABGENOMMEN' && p.mehrkostenCent > 0 ? `, Mehrkosten ${euro(p.mehrkostenCent, true)}` : ''}.`,
    nachlassText:
      p.nachlassBp !== undefined && p.status !== 'GEPLANT'
        ? `Darin stecken schon ${formatProzentAusBp(p.nachlassBp, 0)} Abschlag, weil du den Handwerker in der Region kennst.`
        : null,
    umlage: umlageAnsicht(s, p),
    umlageErklaert: p.umlage
      ? `Umlage erklärt im ${monatLang(p.umlage.monat)}: ${euro(p.umlage.erhoehungCent, true)} mehr Kaltmiete im Monat.`
      : null,
    wertzuwachs: p.status === 'ABGENOMMEN' ? wertzuwachsCent(p) : null,
  };
}

function statusText(p: Police): string {
  if (p.ueberWeg) return 'Über die Gemeinschaft, die Prämie steckt im Hausgeld';
  if (p.vomVersichererGekuendigt) return 'Vom Versicherer gekündigt';
  if (p.gekuendigtZum !== undefined) return `Gekündigt zum ${monatLang(p.gekuendigtZum)}`;
  return 'Läuft';
}

function policenZeilen(s: Spielstand, objektId: string): PoliceZeile[] {
  return policenVonObjekt(s, objektId)
    .filter((p) => policeAktiv(p, s.uhr.monat) || p.gekuendigtZum === undefined)
    .map((p) => ({
      id: p.id,
      name: POLICE_NAME[p.art],
      deckung: POLICE_DECKUNG[p.art],
      praemieJahrCent: Math.round((p.praemieJahrCent * (EINS + (p.aufschlagBp ?? 0))) / EINS),
      selbstbehaltCent: p.selbstbehaltCent,
      statusText: statusText(p),
      umlagefaehig: p.umlagefaehig,
      kuendbar: !p.ueberWeg && p.gekuendigtZum === undefined,
    }));
}

function policenAngebot(s: Spielstand, objektId: string): PoliceAngebot[] {
  const aktive = new Set(
    policenVonObjekt(s, objektId)
      .filter((p) => p.gekuendigtZum === undefined || p.gekuendigtZum >= s.uhr.monat)
      .map((p) => p.art),
  );
  return POLICE_WAEHLBAR.filter((art) => !aktive.has(art)).map((art) => {
    const neu = wendeVersicherungsBefehlAn(s, {
      id: 'vorschau',
      monat: s.uhr.monat,
      typ: 'policeAbschliessen',
      objektId,
      art,
      summeAnteilBp: EINS,
    });
    const p = Object.values(neu.versicherung.policen).find(
      (x) => x.objektId === objektId && x.art === art && !(x.id in s.versicherung.policen),
    );
    return {
      art,
      name: POLICE_NAME[art],
      deckung: POLICE_DECKUNG[art],
      praemieJahrCent: p?.praemieJahrCent ?? 0,
      selbstbehaltCent: p?.selbstbehaltCent ?? 0,
    };
  });
}

function schadenZeile(s: Spielstand, x: Schadenfall): SchadenZeile {
  const offen = x.status === 'ENTSTANDEN';
  const d = x.deckung ?? (offen ? deckungsVorschau(s, x, s.uhr.monat) : undefined);
  return {
    id: x.id,
    titel: `${GEFAHR_NAME[x.gefahr]} im ${monatLang(x.monat)}`,
    betragCent: x.betragCent,
    statusText: SCHADEN_STATUS[x.status] ?? x.status,
    deckungText: d ? (DECKUNG_TEXT[d.grund] ?? '') : '',
    leistungCent: d ? d.leistungCent : null,
    offen,
    frist: `Melden bis ${monatLang(x.meldefristMonat)}`,
  };
}

/** Sicht auf die ganze Seite; `null`, wenn es zum Objekt noch kein Gebäude gibt (kein Nutzen-Lasten-Wechsel). */
function grenzeVon(s: Spielstand, objektId: string): FensterZeile | null {
  const f = fenster15Stand(s, objektId, s.uhr.monat);
  return f ? fensterZeile(f) : null;
}

export function instandhaltungAnsicht(s: Spielstand, objektId: string): InstandhaltungAnsicht | null {
  if (!gebaeudeOrNull(s, objektId)) return null;
  const leer = leerstandMonate(s, objektId, s.uhr.monat);
  const gemeldet = Object.hasOwn(s.versicherung.leerstandGemeldet, objektId);
  return {
    objektId,
    bauteile: bauteilZeilen(s, objektId),
    projekte: projekteVonObjekt(s, objektId).map((p) => projektAnsicht(s, p)),
    policen: policenZeilen(s, objektId),
    policenAngebot: policenAngebot(s, objektId),
    schaeden: schaedenVonObjekt(s, objektId).map((x) => schadenZeile(s, x)),
    leerstandMelden: leer > 0 && !gemeldet ? { monate: leer } : null,
    leerstandGemeldet: gemeldet,
    grenze: grenzeVon(s, objektId),
  };
}
