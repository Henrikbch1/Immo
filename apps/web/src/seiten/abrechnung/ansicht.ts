/**
 * Abrechnungs-Seite (03 §3.7.2, O-09 Phase C): Tabelle je Einheit, Positionen mit Prüfergebnis, Wasserfall, WEG-Abrechnung
 * gegen Plan. Rein aus dem Spielstand. Nicht entdeckte Fehler der Abrechnung (`fehler`, `fehlerhaft`) kommen nie in die
 * Sicht (INV-09): eine erstellte Abrechnung zeigt nur, was gefordert wird, und Prüfergebnisse nur dort, wo sie nichts
 * über versteckte Fehler verraten (Position nicht umlagefähig und nicht gefordert).
 */
import {
  type AbrFehler,
  ALLE_PARAMETER,
  abrechnungenSortiert,
  abrechnungVorschau,
  type Kennzahl,
  type KostenArt,
  KUERZUNG_REGEL,
  type MonthIndex,
  type NkaModus,
  type NkaPosition,
  type NkaStatus,
  nkaErklaerung,
  type ParameterId,
  pw,
  type Spielstand,
  type Weg,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import type { WasserfallEingabe } from '../../komponenten/diagramme/skalen.ts';
import { euro, euroMitVorzeichen, monatLang } from '../../spiel/texte.ts';
import {
  FEHLERKLASSE_TEXT,
  HAUSWART_ABZUG_TEXT,
  HEIZUNG_CO2_TEXT,
  KOSTENART_TEXT,
  KUERZUNG_GRUND_TEXT,
  SCHLUESSEL_TEXT,
  UMLAGE_GRUND_TEXT,
} from './texte.ts';

const NBSP = '\u00a0';
const EINS = 10_000;

export interface Regelverweis {
  titel: string;
  quelle: string;
}

export interface PositionZeile {
  id: string;
  art: KostenArt;
  name: string;
  /** „Nr. 2 BetrKV“ oder `null`. */
  nummer: string | null;
  kostenCent: number;
  /** Beim Erstellen (Vorschau) der umlagefähige Betrag, danach der geforderte. */
  betragCent: number;
  schluessel: string;
  /** Satz zum Prüfergebnis; `null`, wo er nichts verraten darf. */
  hinweis: string | null;
  regel: Regelverweis | null;
}

export interface EntdeckterFehler {
  text: string;
  position: string | null;
  zuVielCent: number;
  entdeckt: MonthIndex;
}

export interface EinheitZeile {
  abrechnungId: string;
  einheitId: string;
  status: NkaStatus;
  /** Zahlen stammen aus der Vorschau (noch nicht erstellt). */
  vorlaeufig: boolean;
  vorauszahlungCent: number;
  kostenCent: number;
  /** Positiv: Nachzahlung des Mieters. Negativ: Guthaben. */
  saldoCent: number;
  saldoText: string;
  frist: MonthIndex;
  fristText: string;
}

export interface AbrechnungSicht {
  id: string;
  mvId: string;
  einheitId: string;
  jahr: number;
  status: NkaStatus;
  zeile: EinheitZeile;
  positionen: PositionZeile[];
  leerstandCent: number;
  eigentuemerCent: number;
  mietmonate: number;
  wasserfall: WasserfallEingabe[];
  beschreibung: string;
  fristVerpasst: boolean;
  /** Modus, in dem erstellt wurde; nur bei erstellter Abrechnung. */
  modus: NkaModus | null;
  kannErstellen: boolean;
  kannVersenden: boolean;
  /** Ein Versand jetzt kommt nach der Frist an: keine Nachzahlung mehr möglich. */
  versandSpaet: boolean;
  versandText: string | null;
  zugangText: string | null;
  fehlerEntdeckt: EntdeckterFehler[];
  /** Vorauszahlung kann angepasst werden; Vorschlag in Cent je Monat. */
  vorauszahlungVorschlagCent: number | null;
  vorauszahlungCent: number;
  /** Rechenwege für die Erklär-Karte: `nka.umlage`, `nka.saldo`. */
  kennzahlen: Record<string, Kennzahl>;
}

export interface WegPostenZeile {
  id: string;
  name: string;
  planCent: number;
  istCent: number;
  abweichungBp: number;
  /** Abweichung über der Schwelle (`weg.abrechnung.schwelle`). */
  auffaellig: boolean;
  text: string;
}

export interface AbrechnungsAnsicht {
  objektId: string;
  jahr: number;
  abrechnungen: AbrechnungSicht[];
  weg: WegPostenZeile[] | null;
}

export function regelverweis(id: ParameterId): Regelverweis {
  const p = ALLE_PARAMETER[id];
  return { titel: p.titel, quelle: p.quelle };
}

export function saldoText(saldoCent: number, fristVerpasst: boolean): string {
  if (saldoCent > 0)
    return fristVerpasst
      ? `Nachzahlung ${euro(saldoCent, true)} entfällt, die Frist ist verpasst`
      : `Nachzahlung ${euro(saldoCent, true)}`;
  if (saldoCent < 0) return `Guthaben ${euro(-saldoCent, true)}`;
  return `ausgeglichen, ${euro(0, true)}`;
}

/** Posten gegen Wirtschaftsplan: Abweichungen über der Schwelle markiert (03 §3.7.2 Schritt 1). */
export function wegPruefung(weg: Weg | undefined, jahr: number): WegPostenZeile[] | null {
  const a = weg?.abrechnungen[String(jahr)];
  if (!a) return null;
  const schwelle = pw('weg.abrechnung.schwelle');
  return a.posten.map((p) => {
    const abweichungBp = p.planCent === 0 ? 0 : Math.round(((p.istCent - p.planCent) * EINS) / p.planCent);
    const auffaellig = Math.abs(abweichungBp) > schwelle;
    const diff = p.istCent - p.planCent;
    return {
      id: p.id,
      name: KOSTENART_TEXT[p.art],
      planCent: p.planCent,
      istCent: p.istCent,
      abweichungBp,
      auffaellig,
      text: auffaellig
        ? `Abweichung ${euroMitVorzeichen(diff)} gegenüber dem Plan, prüfe die Position`
        : 'im Rahmen des Plans',
    };
  });
}

/** Begründung je gekürzter Position: Gründe der Heizkosten-Kürzung, Abzug beim Hauswart, CO₂-Anteil bei der Heizung. */
function begruendung(p: NkaPosition, co2Abgezogen: boolean): string {
  const prozent = (id: ParameterId) => {
    const bp = ALLE_PARAMETER[id].wert;
    return formatProzentAusBp(bp, bp % 100 === 0 ? 0 : 1);
  };
  const saetze = (p.ergebnis.kuerzungGruende ?? []).map((g) =>
    KUERZUNG_GRUND_TEXT[g](prozent(KUERZUNG_REGEL[g])),
  );
  if (p.ergebnis.umlagefaehig && p.art === 'HAUSWART')
    saetze.push(HAUSWART_ABZUG_TEXT(prozent('opex.hauswart.abzug')));
  if (p.ergebnis.umlagefaehig && p.art === 'HEIZUNG' && co2Abgezogen) saetze.push(HEIZUNG_CO2_TEXT);
  return saetze.map((x) => ` ${x}`).join('');
}

function positionZeile(
  p: NkaPosition,
  wert: 'umlage' | 'gefordert',
  mitVerdict: boolean,
  co2Abgezogen: boolean,
): PositionZeile {
  const betragCent = wert === 'umlage' ? p.umlageCent : p.gefordertCent;
  // Nach dem Erstellen zeigt nur eine nicht geforderte, nicht umlagefähige Position ihr Ergebnis: das verrät nichts.
  const zeigeVerdict = mitVerdict || (!p.ergebnis.umlagefaehig && p.gefordertCent === 0);
  return {
    id: p.id,
    art: p.art,
    name: KOSTENART_TEXT[p.art],
    nummer: p.betrkvNr ? `Nr.${NBSP}${p.betrkvNr} BetrKV` : null,
    kostenCent: p.kostenCent,
    betragCent,
    schluessel: SCHLUESSEL_TEXT[p.schluessel],
    hinweis: zeigeVerdict ? `${UMLAGE_GRUND_TEXT[p.ergebnis.code]}${begruendung(p, co2Abgezogen)}` : null,
    regel: zeigeVerdict ? regelverweis(p.ergebnis.regelRef) : null,
  };
}

function wasserfall(
  vorauszahlungCent: number,
  kostenCent: number,
): { zeilen: WasserfallEingabe[]; text: string } {
  const saldo = vorauszahlungCent - kostenCent;
  const ende = saldo >= 0 ? 'Guthaben des Mieters' : 'Nachzahlung des Mieters';
  return {
    zeilen: [
      { schluessel: 'vz', label: 'Vorauszahlungen', art: 'summe', wertCent: vorauszahlungCent },
      { schluessel: 'kosten', label: 'Umgelegte Kosten', art: 'delta', wertCent: -kostenCent },
      { schluessel: 'saldo', label: ende, art: 'summe', wertCent: saldo },
    ],
    text:
      `Der Mieter hat ${euro(vorauszahlungCent, true)} vorausgezahlt, umgelegt werden ${euro(kostenCent, true)}. ` +
      (saldo >= 0 ? `Er bekommt ${euro(saldo, true)} zurück.` : `Er zahlt ${euro(-saldo, true)} nach.`),
  };
}

function entdeckt(fehler: readonly AbrFehler[]): EntdeckterFehler[] {
  return fehler
    .filter((f) => f.entdeckt !== undefined)
    .map((f) => ({
      text: FEHLERKLASSE_TEXT[f.klasse],
      position: f.positionId ? (KOSTENART_TEXT[f.positionId as KostenArt] ?? null) : null,
      zuVielCent: f.erstattetCent ?? f.zuVielCent,
      entdeckt: f.entdeckt as MonthIndex,
    }));
}

export function abrechnungsAnsicht(s: Spielstand, objektId: string, jahr: number): AbrechnungsAnsicht | null {
  if (!Object.hasOwn(s.objekte, objektId)) return null;
  const alle = abrechnungenSortiert(s).filter((a) => a.objektId === objektId && a.jahr === jahr);
  const abrechnungen = alle.map((a): AbrechnungSicht => {
    const offen = a.status === 'OFFEN';
    const vorschau = offen ? abrechnungVorschau(s, a.id, 'PRUEFEN') : null;
    const q = vorschau ?? a;
    const fristVerpasst =
      a.status === 'FRIST_VERSTRICHEN' ||
      (a.status === 'ZUGEGANGEN' && a.zugangMonat !== undefined && a.zugangMonat > a.frist);
    const co2Abgezogen = q.positionen.some((p) => p.art === 'CO2_VERMIETER' && p.kostenCent > 0);
    const positionen = q.positionen.map((p) =>
      positionZeile(p, offen ? 'umlage' : 'gefordert', offen, co2Abgezogen),
    );
    const umgelegt = offen ? q.umlageCent : q.gefordertCent;
    const kennzahlen = nkaErklaerung({
      positionen: positionen.map((p) => ({ art: p.art, betragCent: p.betragCent })),
      vorauszahlungCent: q.vorauszahlungCent,
      fristVerpasst,
    });
    const saldoCent = umgelegt - q.vorauszahlungCent;
    const wf = wasserfall(q.vorauszahlungCent, umgelegt);
    const anpassbar = a.status === 'ZUGEGANGEN' && !a.vorauszahlungAngepasst;
    const proMonat = a.mietmonate > 0 ? Math.round(a.umlageCent / a.mietmonate) : 0;
    return {
      id: a.id,
      mvId: a.mvId,
      einheitId: a.einheitId,
      jahr: a.jahr,
      status: a.status,
      zeile: {
        abrechnungId: a.id,
        einheitId: a.einheitId,
        status: a.status,
        vorlaeufig: offen,
        vorauszahlungCent: q.vorauszahlungCent,
        kostenCent: umgelegt,
        saldoCent,
        saldoText: saldoText(saldoCent, fristVerpasst),
        frist: a.frist,
        fristText: `bis ${monatLang(a.frist)}`,
      },
      positionen,
      leerstandCent: q.leerstandCent,
      eigentuemerCent: q.eigentuemerCent,
      mietmonate: q.mietmonate,
      wasserfall: wf.zeilen,
      beschreibung: wf.text,
      fristVerpasst,
      modus: a.modus ?? null,
      kannErstellen: offen && s.uhr.monat <= a.frist,
      kannVersenden: a.status === 'ERSTELLT' && a.versandMonat === undefined,
      versandSpaet: s.uhr.monat > a.frist - 1,
      versandText:
        a.versandMonat !== undefined && a.status === 'ERSTELLT'
          ? `Versand vorgemerkt. Die Abrechnung geht zum Monatswechsel raus und kommt im ${monatLang((a.versandMonat + 1) as MonthIndex)} an.`
          : null,
      zugangText:
        a.zugangMonat !== undefined
          ? `Beim Mieter angekommen im ${monatLang(a.zugangMonat)}.${a.saldoGebucht ? ' Der Betrag ist gebucht.' : ' Der Betrag wird im Folgemonat gebucht.'}`
          : null,
      fehlerEntdeckt: entdeckt(a.fehler),
      vorauszahlungVorschlagCent: anpassbar ? proMonat : null,
      vorauszahlungCent: a.vorauszahlungCent,
      kennzahlen,
    };
  });
  const weg = Object.values(s.weg).find((w) => w.objektId === objektId);
  const wegZeilen = wegPruefung(weg, jahr);
  if (abrechnungen.length === 0 && !wegZeilen) return null;
  return { objektId, jahr, abrechnungen, weg: wegZeilen };
}
