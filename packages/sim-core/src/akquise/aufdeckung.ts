/**
 * Aufdeckung (02 §2.4 Aufdeckungsmatrix, §1.9): Besichtigung, Unterlagen und Gutachter machen aus verdeckter Wahrheit Wissen.
 * Hier ist die einzige Stelle außerhalb der Angebots-Engine, die `wahr` liest; sie schreibt nur `wissen` (INV-16).
 * Befehle (`besichtigungBuchen`, `unterlagenAnfordern`, `gutachterBestellen`) validieren und beauftragen hier; das Ergebnis liefert die
 * Engine B08 (`engine.ts`) im Monat `fertig`.
 */
import { kommtVomMakler } from '../angebote/select.ts';
import type { Angebot, MangelCode } from '../angebote/typen.ts';
import type { Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { bauteileVorKauf } from '../gebaeude/bauteile.ts';
import type { BauteilTyp } from '../gebaeude/typen.ts';
import { bp, type Cents, cents } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import { strom, type Zufall } from '../kern/zufall.ts';
import { bauteilZu } from '../maengel/bauteil.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { einbauJahre, spanneAusAlter } from './kostenrahmen.ts';
import { type AkquiseParameter, akquiseParameter } from './parameter.ts';
import {
  type AngebotsWissen,
  type EinheitWissen,
  MANGEL_JE_MERKMAL,
  MERKMALE,
  type Merkmal,
  type PruefArt,
  type Pruefauftrag,
  type WissensStufe,
  type Wissensstand,
} from './typen.ts';

const EINS = 10_000;

/** VOLL = ✓ (geprüfter Wert), SPANNE = ◐ (Schätzspanne), VERDACHT = Spanne nur, wenn bemerkt (Feuchte). */
export type Aufdeckung = 'VOLL' | 'SPANNE' | 'VERDACHT';

/**
 * Spalten Besichtigung, Unterlagen und Gutachter der Aufdeckungsmatrix (02 §2.4). Fehlt ein Merkmal: „–“. Seit ZF haben die
 * Schritte getrennte Stärken: Papier belegt Fläche, Miete, Beschlüsse und Lasten, vom Sanierungsbedarf aber nur das Alter.
 */
export const AUFDECKUNGSMATRIX: Readonly<Record<PruefArt, Readonly<Partial<Record<Merkmal, Aufdeckung>>>>> = {
  BESICHTIGUNG: { MIKROLAGE: 'VOLL', WOHNFLAECHE: 'SPANNE', GEWERKE: 'SPANNE', FEUCHTE: 'VERDACHT' },
  UNTERLAGEN: { IST_MIETE: 'VOLL', WOHNFLAECHE: 'VOLL', GEWERKE: 'SPANNE', WEG: 'VOLL', GRUNDBUCH: 'VOLL' },
  GUTACHTER: { GEWERKE: 'VOLL', FEUCHTE: 'VOLL' },
};

const RANG: Readonly<Record<WissensStufe, number>> = {
  UNBEKANNT: 0,
  ANGABE: 1,
  SCHAETZUNG: 2,
  GEPRUEFT: 3,
  AMTLICH: 4,
};

/** Rang eines Wissensstands; Neues ersetzt Altes nur bei gleichem oder höherem Rang. */
export function wissensRang(w: Wissensstand): number {
  return RANG[w.stufe];
}

/** Wahrer Wert eines Merkmals (Einheiten siehe `typen.ts`). Mängelmerkmale: Summe der zugehörigen Mängelkosten. */
export function wahrerWert(a: Angebot, m: Merkmal): number {
  switch (m) {
    case 'MIKROLAGE':
      return a.wahr.mikrolageBp;
    case 'IST_MIETE':
      return a.wahr.istMieteCent;
    case 'WOHNFLAECHE':
      return a.wahr.flaecheM2x100;
    default: {
      let summe = 0;
      for (const mangel of a.wahr.maengel)
        if (MANGEL_JE_MERKMAL[mangel.code] === m) summe += mangel.kostenCent;
      return summe;
    }
  }
}

/**
 * Schätzspanne um den wahren Wert `t` mit relativer Genauigkeit `g` (bp): Schätzer s = t × (1 + ε), ε gleichverteilt
 * in [−g, g]; Spanne [s / (1 + g), s / (1 − g)]. Sie enthält `t` immer, ihre Mitte ist nicht `t`.
 */
export function schaetzSpanne(t: number, gBp: number, z: Zufall, k: number): [number, number] {
  const e = z.ganz(-gBp, gBp, k);
  return [Math.floor((t * (EINS + e)) / (EINS + gBp)), Math.ceil((t * (EINS + e)) / (EINS - gBp))];
}

const QUELLE: Readonly<Record<PruefArt, 'UNTERLAGE' | 'BESICHTIGUNG' | 'GUTACHTEN'>> = {
  BESICHTIGUNG: 'BESICHTIGUNG',
  UNTERLAGEN: 'UNTERLAGE',
  GUTACHTER: 'GUTACHTEN',
};

export interface AufdeckungsErgebnis {
  merkmale: Partial<Record<Merkmal, Wissensstand>>;
  /** MFH, Unterlagen: Mieterliste je Einheit (geprüfte Ist-Miete und Rückstand). */
  einheiten?: EinheitWissen[];
  /** Mängel, deren Merkmal dieser Schritt voll aufdeckt (✓), mit Kosten. */
  befunde: Partial<Record<MangelCode, Cents>>;
  /** Betroffenes Bauteil je Befund. */
  bauteile: Partial<Record<MangelCode, BauteilTyp>>;
  /** Nur Unterlagen: Einbaujahre der Bauteile, die du selbst zahlst. */
  einbauJahre?: Partial<Record<BauteilTyp, number>>;
}

/** Ein Prüfschritt am Angebot: Wissen nach Matrix, Zufall aus dem Strom `INSPECTION` (Ziehung k = Merkmalsindex). */
export function aufdecken(
  a: Angebot,
  art: PruefArt,
  monat: MonthIndex,
  z: Zufall,
  /** Weltseed: Die Unterlagen nennen die Einbaujahre der Bauteile, die auch nach dem Kauf gelten (ZR). */
  seed: string,
  p: AkquiseParameter = akquiseParameter(),
): AufdeckungsErgebnis {
  const merkmale: Partial<Record<Merkmal, Wissensstand>> = {};
  const spalte = AUFDECKUNGSMATRIX[art];
  const jahre = art === 'UNTERLAGEN' ? einbauJahre(a.objektart, bauteileVorKauf(a, seed, monat)) : undefined;
  MERKMALE.forEach((m, k) => {
    const wie = spalte[m];
    if (!wie) return;
    const t = wahrerWert(a, m);
    if (wie === 'VOLL') {
      merkmale[m] = {
        stufe: 'GEPRUEFT',
        wert: t,
        genauigkeitBp: bp(p.genauigkeitGeprueftBp),
        quelle: QUELLE[art],
        monat,
      };
      return;
    }
    if (jahre) {
      merkmale[m] = {
        stufe: 'SCHAETZUNG',
        spanne: spanneAusAlter(jahre, a.expose.flaecheM2x100, monat),
        basis: 'UNTERLAGEN',
      };
      return;
    }
    const g = m === 'WOHNFLAECHE' ? p.genauigkeitFlaecheBp : p.genauigkeitBesichtigungBp;
    if (wie === 'VERDACHT') {
      // Nur ein vorhandener Mangel kann bemerkt werden; Ziehung k + Merkmalsanzahl, damit sie unabhängig von der Spanne ist.
      if (t === 0 || z.ganz(0, EINS - 1, k + MERKMALE.length) >= p.verdachtFeuchteBp) return;
    }
    merkmale[m] = {
      stufe: 'SCHAETZUNG',
      spanne: schaetzSpanne(t, g, z, k),
      basis: 'BESICHTIGUNG',
    };
  });
  const befunde: Partial<Record<MangelCode, Cents>> = {};
  const bauteile: Partial<Record<MangelCode, BauteilTyp>> = {};
  for (const mangel of a.wahr.maengel) {
    if (spalte[MANGEL_JE_MERKMAL[mangel.code]] !== 'VOLL') continue;
    befunde[mangel.code] = cents((befunde[mangel.code] ?? 0) + mangel.kostenCent);
    const bauteil = bauteilZu(mangel);
    if (bauteil) bauteile[mangel.code] = bauteil;
  }
  // Mieterliste und Mietverträge: Unterlagen decken je Einheit Ist-Miete und Rückstand auf (INV-09: nur hier gelesen).
  const einheiten =
    art === 'UNTERLAGEN' && a.wahr.einheiten
      ? a.wahr.einheiten.map(
          (e): EinheitWissen => ({
            istMiete: {
              stufe: 'GEPRUEFT',
              wert: e.istMieteCent,
              genauigkeitBp: bp(p.genauigkeitGeprueftBp),
              quelle: 'UNTERLAGE',
              monat,
            },
            rueckstandCent: e.rueckstandCent,
          }),
        )
      : undefined;
  return {
    merkmale,
    befunde,
    bauteile,
    ...(jahre ? { einbauJahre: jahre } : {}),
    ...(einheiten ? { einheiten } : {}),
  };
}

/** Leeres Wissen zu einem Angebot. */
export function leeresWissen(): AngebotsWissen {
  return { merkmale: {}, laufend: [], erledigt: [], befunde: {} };
}

/** Ersetzt Neues das Alte? Höherer Rang ja; bei zwei Schätzungen zählt, was du selbst gesehen hast, vor dem Alter laut Papier. */
function istBesser(neu: Wissensstand, alt: Wissensstand | undefined): boolean {
  if (!alt) return true;
  if (neu.stufe === 'SCHAETZUNG' && alt.stufe === 'SCHAETZUNG')
    return neu.basis === 'BESICHTIGUNG' || alt.basis !== 'BESICHTIGUNG';
  return wissensRang(neu) >= wissensRang(alt);
}

/** Arbeitet ein Ergebnis ein: Merkmale nur, wenn sie das Wissen verbessern, Auftrag von laufend nach erledigt. */
export function einarbeiten(
  w: AngebotsWissen,
  erg: AufdeckungsErgebnis,
  auftrag: Pruefauftrag,
): AngebotsWissen {
  const merkmale = { ...w.merkmale };
  for (const m of MERKMALE) {
    const neu = erg.merkmale[m];
    if (neu && istBesser(neu, merkmale[m])) merkmale[m] = neu;
  }
  return {
    merkmale,
    laufend: w.laufend.filter((l) => l !== auftrag),
    erledigt: [...w.erledigt, { ...auftrag, ergebnis: 'FERTIG' }],
    befunde: { ...w.befunde, ...erg.befunde },
    befundBauteile: { ...w.befundBauteile, ...erg.bauteile },
    ...(erg.einbauJahre || w.einbauJahre ? { einbauJahre: { ...w.einbauJahre, ...erg.einbauJahre } } : {}),
    ...(erg.einheiten ? { einheiten: erg.einheiten } : w.einheiten ? { einheiten: w.einheiten } : {}),
  };
}

/** Nachrichtenparameter: Exposé-Werte, je Merkmal Wert (`<MERKMAL>`) oder Spanne (`<MERKMAL>_VON`/`_BIS`), Befunde. */
export function ergebnisParams(
  a: Angebot,
  art: PruefArt,
  erg: AufdeckungsErgebnis,
): Record<string, number | string> {
  const params: Record<string, number | string> = {
    angebotId: a.id,
    art,
    EXPOSE_WOHNFLAECHE: a.expose.flaecheM2x100,
    EXPOSE_IST_MIETE: a.expose.istMieteCent,
  };
  for (const m of MERKMALE) {
    const w = erg.merkmale[m];
    if (!w) continue;
    if (w.stufe === 'SCHAETZUNG') {
      params[`${m}_VON`] = w.spanne[0];
      params[`${m}_BIS`] = w.spanne[1];
    } else if (w.stufe === 'GEPRUEFT' || w.stufe === 'AMTLICH' || w.stufe === 'ANGABE') {
      params[m] = w.wert;
    }
  }
  for (const [code, kosten] of Object.entries(erg.befunde)) params[`MANGEL_${code}`] = kosten;
  for (const [code, bauteil] of Object.entries(erg.bauteile)) params[`BAUTEIL_${code}`] = bauteil;
  for (const [typ, jahr] of Object.entries(erg.einbauJahre ?? {})) params[`EINBAU_${typ}`] = jahr;
  return params;
}

// ---------------------------------------------------------------------------------------------------------------
// Befehle

/** Kosten eines Prüfschritts in Cent (Parameter `acq.kosten.*`). */
export function pruefKosten(
  art: PruefArt,
  p: AkquiseParameter = akquiseParameter(),
  /** Einheiten des Objekts: bei einem MFH kostet die Prüfung der Mieterliste und der Mietverträge je weitere Einheit mehr. */
  einheiten = 1,
  /** Angebot über einen Makler: Der besorgt die Unterlagen selbst, du zahlst nur den Anteil `acq.kosten.unterlagen.makler`. */
  ueberMakler = false,
): Cents {
  if (art === 'BESICHTIGUNG') return cents(p.kostenBesichtigungCent);
  if (art === 'GUTACHTER') {
    const je = Math.max(0, einheiten - 1) * p.mfhGutachterJeEinheitBp;
    return cents(Math.round((p.kostenGutachterCent * (EINS + je)) / EINS));
  }
  const zuschlagBp = Math.max(0, einheiten - 1) * p.mfhUnterlagenJeEinheitBp;
  const voll = Math.round((p.kostenUnterlagenCent * (EINS + zuschlagBp)) / EINS);
  return cents(ueberMakler ? Math.round((voll * p.unterlagenMaklerAnteilBp) / EINS) : voll);
}

/** Läuft das Angebot über einen Makler? Dann sind die Unterlagen für dich günstiger (siehe `pruefKosten`). */
export function ueberMakler(a: Pick<Angebot, 'kanal' | 'kontaktId'> | undefined): boolean {
  return a !== undefined && kommtVomMakler(a);
}

/** Einheiten, über die ein Prüfschritt am Angebot läuft (ETW: 1). */
export function pruefEinheiten(a: Pick<Angebot, 'wahr'> | undefined): number {
  return a?.wahr.einheiten?.length ?? 1;
}

/** Dauer eines Prüfschritts in Monaten als Spanne (Parameter `acq.dauer.*`). */
export function pruefDauer(
  art: PruefArt,
  p: AkquiseParameter = akquiseParameter(),
  einheiten = 1,
): { min: number; max: number } {
  if (art === 'BESICHTIGUNG') return { min: p.dauerBesichtigung, max: p.dauerBesichtigung };
  if (art === 'GUTACHTER') return { min: p.dauerGutachter, max: p.dauerGutachter };
  const plus = einheiten > 1 ? p.mfhUnterlagenDauerPlus : 0;
  return { min: p.dauerUnterlagenMin + plus, max: p.dauerUnterlagenMax + plus };
}

/** Prüft, ob der Prüfschritt jetzt beauftragt werden kann (ohne Monat und Befehls-Id). */
export function pruefFehler(s: Spielstand, angebotId: string, art: PruefArt): Fehler | null {
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  if (!a) return { code: 'ANGEBOT_UNBEKANNT', params: { angebotId } };
  if (a.status !== 'AKTIV') return { code: 'ANGEBOT_NICHT_AKTIV', params: { angebotId, status: a.status } };
  const w = s.wissen[angebotId];
  if (w?.laufend.some((l) => l.art === art)) return { code: 'PRUEFUNG_LAEUFT', params: { angebotId, art } };
  if (w?.erledigt.some((l) => l.art === art && l.ergebnis === 'FERTIG')) {
    return { code: 'PRUEFUNG_ERLEDIGT', params: { angebotId, art } };
  }
  const kosten = pruefKosten(art, akquiseParameter(), pruefEinheiten(a), ueberMakler(a));
  if (s.konten.giroCent < kosten) {
    return {
      code: 'GELD_FEHLT',
      params: { angebotId, art, kostenCent: kosten, kontoCent: s.konten.giroCent },
    };
  }
  return null;
}

/** Beauftragt den Prüfschritt: Kosten sofort buchen, Auftrag mit Fertigmonat ablegen. Setzt `pruefFehler` = null voraus. */
export function beauftrage(s: Spielstand, angebotId: string, art: PruefArt): Spielstand {
  const p = akquiseParameter();
  const monat = s.uhr.monat;
  const a = s.angebote[angebotId];
  const einheiten = pruefEinheiten(a);
  const { min, max } = pruefDauer(art, p, einheiten);
  const dauer =
    min === max ? min : strom(s.meta.seed, 'INSPECTION', monat, angebotId, art, 'dauer').ganz(min, max);
  const kostenCent = pruefKosten(art, p, einheiten, ueberMakler(a));
  const auftrag: Pruefauftrag = { art, beauftragt: monat, fertig: plusMonate(monat, dauer), kostenCent };
  const w = s.wissen[angebotId] ?? leeresWissen();
  const gebucht = kostenCent > 0 ? bucheSofort(s, { art, betragCent: -kostenCent }) : s;
  return {
    ...gebucht,
    wissen: { ...gebucht.wissen, [angebotId]: { ...w, laufend: [...w.laufend, auftrag] } },
  };
}
