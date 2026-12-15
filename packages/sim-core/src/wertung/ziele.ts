/**
 * Ziele (01 §9, 03 S-37, Z21 T3): du wählst Ziele aus Vorlagen (Cashflow je Monat bis zu einem Datum, Nettovermögen,
 * „Davon leben“) und Lernziele (vollständige Prüfungen, Stresstest bestanden). Jede Änderung bleibt im Verlauf sichtbar.
 * Der Fortschritt liest nur Hauptbuch und Zustand (INV-04). Die Prognose rechnet wenige Marktpfade wie der Stresstest
 * (Z17) und ändert den Spielstand nicht (INV-08, Hash-Test).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { abgeleitet, eingabe, type Kennzahl, type KennzahlEinheit } from '../kalkulation/kennzahl.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { type StressBand, stresstest, stressVoreinstellungen } from '../projektion/stresstest.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
import { monatsSchritt } from '../zeit/monat.ts';
import { cashflowFenster, jeMonat, nettovermoegenBand } from './nettovermoegen.ts';
import type { Ziel, ZielAenderung, ZielArt } from './typen.ts';

export type ZielBefehl = Extract<Befehl, { typ: 'zielSetzen' | 'zielAendern' }>;

/** Geldziele brauchen ein Datum, Lernziele nicht. */
export const ZIEL_MIT_DATUM: Readonly<Record<ZielArt, boolean>> = {
  CASHFLOW_MONAT: true,
  NETTOVERMOEGEN: true,
  DAVON_LEBEN: true,
  PRUEFUNGEN: false,
  STRESSTEST: false,
};

/** Ein Ziel mit Zahl als Ziel (bei DAVON_LEBEN gilt die Lebenshaltung, beim Stresstest das Bestehen). */
const MIT_WERT: Readonly<Record<ZielArt, boolean>> = {
  CASHFLOW_MONAT: true,
  NETTOVERMOEGEN: true,
  DAVON_LEBEN: false,
  PRUEFUNGEN: true,
  STRESSTEST: false,
};

/** Obergrenze für Zielwerte (Plausibilität der Eingabe, keine Fachzahl): 100 Mio. € bzw. 99 Prüfungen. */
const WERT_MAX: Readonly<Record<ZielArt, number>> = {
  CASHFLOW_MONAT: 10_000_000_000,
  NETTOVERMOEGEN: 10_000_000_000,
  DAVON_LEBEN: 0,
  PRUEFUNGEN: 99,
  STRESSTEST: 0,
};

export function aktiveZiele(s: Pick<Spielstand, 'wertung'>): Ziel[] {
  return (s.wertung?.ziele ?? []).filter((z) => z.beendet === undefined);
}

function wertFehler(s: Spielstand, art: ZielArt, wert: number, bis: MonthIndex | undefined): Fehler | null {
  if (MIT_WERT[art] && !(Number.isSafeInteger(wert) && wert > 0 && wert <= WERT_MAX[art]))
    return { code: 'ZIEL_UNGUELTIG', params: { feld: 'wert' } };
  if (!MIT_WERT[art] && wert !== 0) return { code: 'ZIEL_UNGUELTIG', params: { feld: 'wert' } };
  if (ZIEL_MIT_DATUM[art]) {
    if (bis === undefined || !Number.isInteger(bis) || bis <= s.uhr.monat)
      return { code: 'ZIEL_UNGUELTIG', params: { feld: 'bis' } };
  } else if (bis !== undefined) return { code: 'ZIEL_UNGUELTIG', params: { feld: 'bis' } };
  return null;
}

export function zielFehler(s: Spielstand, b: ZielBefehl): Fehler | null {
  if (b.typ === 'zielSetzen') {
    if (aktiveZiele(s).length >= pw('ziele.max'))
      return { code: 'ZIELE_VOLL', params: { max: pw('ziele.max') } };
    if (aktiveZiele(s).some((z) => z.art === b.art && !ZIEL_MIT_DATUM[b.art]))
      return { code: 'ZIEL_DOPPELT', params: { art: b.art } };
    return wertFehler(s, b.art, b.wert, b.bis);
  }
  const z = aktiveZiele(s).find((x) => x.id === b.zielId);
  if (!z) return { code: 'ZIEL_UNBEKANNT', params: { zielId: b.zielId } };
  if (b.aufgeben) return null;
  return wertFehler(s, z.art, b.wert ?? z.wert, b.bis ?? z.bis);
}

export function wendeZielBefehlAn(s: Spielstand, b: ZielBefehl): Spielstand {
  const w = s.wertung ?? { meilensteine: {} };
  const ziele = w.ziele ?? [];
  const verlauf = w.zielVerlauf ?? [];
  const monat = s.uhr.monat;
  if (b.typ === 'zielSetzen') {
    const id = `Z${ziele.length + 1}`;
    const z: Ziel = {
      id,
      art: b.art,
      wert: b.wert,
      ...(b.bis !== undefined ? { bis: b.bis } : {}),
      gesetzt: monat,
    };
    const eintrag: ZielAenderung = { monat, zielId: id, art: 'GESETZT' };
    return { ...s, wertung: { ...w, ziele: [...ziele, z], zielVerlauf: [...verlauf, eintrag] } };
  }
  const neueZiele = ziele.map((z) => {
    if (z.id !== b.zielId) return z;
    if (b.aufgeben) return { ...z, beendet: monat };
    const bis = b.bis ?? z.bis;
    return { ...z, wert: b.wert ?? z.wert, ...(bis !== undefined ? { bis } : {}) };
  });
  const alt = ziele.find((z) => z.id === b.zielId);
  const eintrag: ZielAenderung = b.aufgeben
    ? { monat, zielId: b.zielId, art: 'AUFGEGEBEN' }
    : {
        monat,
        zielId: b.zielId,
        art: 'GEAENDERT',
        alt: { wert: alt?.wert ?? 0, ...(alt?.bis !== undefined ? { bis: alt.bis } : {}) },
      };
  return { ...s, wertung: { ...w, ziele: neueZiele, zielVerlauf: [...verlauf, eintrag] } };
}

/** Angebote mit vollständiger Prüfung (Besichtigung und Unterlagen), gekauft oder nicht. */
export function vollstaendigePruefungen(s: Pick<Spielstand, 'befehlslog'>): number {
  const sicht = new Set<string>();
  const unterlagen = new Set<string>();
  for (const b of s.befehlslog) {
    if (b.typ === 'besichtigungBuchen') sicht.add(b.angebotId);
    if (b.typ === 'unterlagenAnfordern') unterlagen.add(b.angebotId);
  }
  return [...sicht].filter((id) => unterlagen.has(id)).length;
}

/** Stresstest „Zins plus 2 Prozentpunkte“ (Voreinstellung aus Z17): bestanden, wenn das Konto im schlechten Pfad nie ins Minus fällt. */
export function stresstestBestanden(s: Spielstand, welt: Welt | null): boolean {
  const zins = stressVoreinstellungen(s).filter((a) => a.id === 'ZINS');
  return Object.keys(s.objekte).length > 0 && stresstest(s, welt, zins).unterschreitungAb === undefined;
}

/** Messgröße eines Ziels im Stand (Cent je Monat, Cent oder Anzahl). */
export function zielIst(s: Spielstand, welt: Welt | null, art: ZielArt, stressBestanden = false): number {
  switch (art) {
    case 'CASHFLOW_MONAT': {
      const f = cashflowFenster(s);
      return jeMonat(f.vorSteuernCent, f.monate);
    }
    case 'NETTOVERMOEGEN':
      return nettovermoegenBand(s, welt).nominal.mitteCent;
    case 'DAVON_LEBEN': {
      const f = cashflowFenster(s);
      return jeMonat(f.nachSteuernCent, f.monate);
    }
    case 'PRUEFUNGEN':
      return vollstaendigePruefungen(s);
    case 'STRESSTEST':
      return stressBestanden ? 1 : 0;
  }
}

/** Zielwert in der Einheit der Messgröße (DAVON_LEBEN: deine Lebenshaltung je Monat; Stresstest: 1). */
export function zielWert(s: Spielstand, z: Ziel): number {
  if (z.art === 'DAVON_LEBEN') return s.spieler.lebenshaltungMonatCent;
  if (z.art === 'STRESSTEST') return 1;
  return z.wert;
}

const EINHEIT: Readonly<Record<ZielArt, KennzahlEinheit>> = {
  CASHFLOW_MONAT: 'EUR',
  NETTOVERMOEGEN: 'EUR',
  DAVON_LEBEN: 'EUR',
  PRUEFUNGEN: 'ANZAHL',
  STRESSTEST: 'ANZAHL',
};

export interface ZielFortschritt {
  ziel: Ziel;
  ist: number;
  zielwert: number;
  erreicht: boolean;
  /** Zieldatum vorbei und nicht erreicht. */
  verfehlt: boolean;
  /** Ist im Verhältnis zum Ziel (bp, 0 bis 10 000, für den Balken; negativ wird 0). */
  anteilBp: number;
  explain: Kennzahl;
}

export function zielFortschritt(
  s: Spielstand,
  welt: Welt | null,
  z: Ziel,
  stressBestanden = false,
): ZielFortschritt {
  const ist = zielIst(s, welt, z.art, stressBestanden);
  const zielwert = zielWert(s, z);
  const erreicht = ist >= zielwert;
  const anteil = zielwert > 0 ? Math.max(0, Math.min(10_000, Math.trunc((ist * 10_000) / zielwert))) : 0;
  const explain = abgeleitet({
    schluessel: `ziel.${z.art.toLowerCase()}`,
    einheit: EINHEIT[z.art],
    zeitbezug: z.art === 'CASHFLOW_MONAT' || z.art === 'DAVON_LEBEN' ? 'MONAT' : 'EINMALIG',
    rechenart: 'summe',
    herleitung: [eingabe('ist', ist, EINHEIT[z.art])],
  });
  return {
    ziel: z,
    ist,
    zielwert,
    erreicht,
    verfehlt: !erreicht && z.bis !== undefined && s.uhr.monat > z.bis,
    anteilBp: anteil,
    explain,
  };
}

export interface ZielPrognose {
  /** Monat, für den das Band gilt (Zieldatum oder Ende des Horizonts). */
  monat: MonthIndex;
  band: StressBand;
  /** Erster Monat, in dem der mittlere Pfad das Ziel erreicht; fehlt, wenn nicht im Horizont. */
  erreichtAb?: MonthIndex;
  pfade: number;
  monate: number;
  explain: Kennzahl;
}

function perzentil(sortiert: readonly number[], p: number): number {
  const i = Math.min(sortiert.length - 1, Math.max(0, Math.floor((sortiert.length - 1) * p)));
  return sortiert[i] ?? 0;
}

/**
 * Prognose eines Geldziels über `pfade` Marktpfade bis zum Zieldatum (höchstens `ziele.prognose.monateMax` Monate).
 * Jeder Pfad läuft mit eigenem Seed wie im Stresstest, ohne Spielerbefehle (Basisannahme: du tust nichts weiter).
 * Als Generator, damit die Oberfläche in Abschnitten rechnen kann; `zielPrognose` läuft ihn in einem Zug.
 */
export function* zielPrognoseGen(
  s: Spielstand,
  welt: Welt | null,
  z: Ziel,
  pfade: number = pw('ziele.prognose.pfade'),
): Generator<number, ZielPrognose | null> {
  if (z.bis === undefined || z.bis <= s.uhr.monat) return null;
  const monate = Math.min(z.bis - s.uhr.monat, pw('ziele.prognose.monateMax'));
  const zielwert = zielWert(s, z);
  const ende: number[] = [];
  const reihen: number[][] = [];
  for (let p = 0; p < pfade; p++) {
    let x: Spielstand = { ...s, meta: { ...s.meta, seed: `${s.meta.seed}~ziel${p}` } };
    const reihe: number[] = [];
    for (let i = 0; i < monate; i++) {
      x = monatsSchritt(x, welt);
      reihe.push(zielIst(x, welt, z.art));
    }
    reihen.push(reihe);
    ende.push(reihe.at(-1) ?? zielIst(s, welt, z.art));
    yield p + 1;
  }
  const sortiert = [...ende].sort((a, b) => a - b);
  const band = {
    p10: perzentil(sortiert, 0.1),
    p50: perzentil(sortiert, 0.5),
    p90: perzentil(sortiert, 0.9),
  };
  let erreichtAb: MonthIndex | undefined;
  for (let i = 0; i < monate && erreichtAb === undefined; i++) {
    const werte = reihen.map((r) => r[i] ?? 0).sort((a, b) => a - b);
    if (perzentil(werte, 0.5) >= zielwert) erreichtAb = (s.uhr.monat + i + 1) as MonthIndex;
  }
  return {
    monat: (s.uhr.monat + monate) as MonthIndex,
    band,
    ...(erreichtAb !== undefined ? { erreichtAb } : {}),
    pfade,
    monate,
    explain: abgeleitet({
      schluessel: `ziel.prognose.${z.art.toLowerCase()}`,
      einheit: EINHEIT[z.art],
      zeitbezug: 'EINMALIG',
      rechenart: 'summe',
      herleitung: [eingabe('mittlererPfad', band.p50, EINHEIT[z.art])],
    }),
  };
}

export function zielPrognose(s: Spielstand, welt: Welt | null, z: Ziel, pfade?: number): ZielPrognose | null {
  const g = zielPrognoseGen(s, welt, z, pfade);
  let r = g.next();
  while (!r.done) r = g.next();
  return r.value;
}
