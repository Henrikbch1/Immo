/**
 * Ansicht des Jahresberichts (S-31) und Bausteine des Debriefs (S-36). Rechnet nichts selbst: Wasserfall, Kennzahlen, Raster und
 * Chronik kommen aus `projektion/jahresbericht.ts`, die Oberfläche übersetzt sie in Sätze.
 */

import {
  bereiteAbschluesse,
  chronikDesJahres,
  type DebriefStatus,
  type Frist,
  fristen,
  type JahresChronikEintrag,
  jahresabschlussOrNull,
  jahrVon,
  type Kennzahl,
  kernkennzahlen,
  MEILENSTEIN_IDS,
  type MonthIndex,
  meilensteinStand,
  type Nachricht,
  RASTER_IDS,
  raster,
  type Spielstand,
  vermoegenswasserfall,
} from '@immo/sim-core';
import type { WasserfallEingabe } from '../../komponenten/diagramme/skalen.ts';
import { jahrAusSuche } from '../../spiel/suche.ts';
import {
  BEFEHL_AKTION,
  euro,
  euroMitVorzeichen,
  monatLang,
  NACHRICHT_TEXTE,
  optionText,
} from '../../spiel/texte.ts';
import { ereignisOptionText } from '../../texte/ereignisse.ts';
import { FRIST_TEXT } from '../kalender/texte.ts';
import { MEILENSTEIN_TEXT } from '../ziele/texte.ts';
import {
  KERN_TITEL,
  RASTER_TITEL,
  REFLEXION,
  rasterBegruendung,
  STUFE_TEXT,
  VORSCHLAG,
  WASSERFALL_LABEL,
} from './texte.ts';

export interface JahresberichtSuche {
  jahr?: number;
}

export function jahresberichtSucheAus(s: Record<string, unknown>): JahresberichtSuche {
  return jahrAusSuche(s);
}

export interface KernZeile {
  id: string;
  titel: string;
  wertText: string;
  deltaText: string | null;
  schluessel: string;
}

export interface ChronikZeile {
  id: string;
  monat: MonthIndex;
  monatText: string;
  art: 'ENTSCHEIDUNG' | 'EREIGNIS';
  artText: string;
  titel: string;
  detail: string | null;
  nachrichtId: string | null;
  wichtig: boolean;
}

export interface FristKurz {
  id: string;
  titel: string;
  monatText: string;
}

export interface RasterAnsicht {
  id: string;
  titel: string;
  stufe: string;
  stufeText: string;
  begruendung: string;
  vorschlag: string;
}

export interface JahresberichtAnsicht {
  jahr: number;
  jahre: number[];
  debrief: DebriefStatus;
  wasserfall: WasserfallEingabe[];
  beschreibung: string;
  kennzahlen: KernZeile[];
  kennzahlenRecord: Record<string, Kennzahl>;
  entscheidungen: ChronikZeile[];
  fristen: FristKurz[];
  reflexion: string;
  /** Ohne Objekt im Bestand: kürzere Sequenz, keine Pflichten. */
  ohneObjekt: boolean;
  raster: RasterAnsicht[];
  /** Meilensteine, die in diesem Jahr erreicht wurden (Z21 T8). */
  meilensteine: Array<{ id: string; titel: string; monatText: string }>;
}

const MAX_ENTSCHEIDUNGEN = 6;
const MAX_FRISTEN = 6;

function nachrichtVon(s: Spielstand, id: string | undefined): Nachricht | undefined {
  return id && Object.hasOwn(s.posteingang, id) ? s.posteingang[id] : undefined;
}

/** Zeile der Chronik: Entscheidung mit gewählter Option oder Ereignis von außen, jeweils mit Monat. */
export function chronikZeile(s: Spielstand, e: JahresChronikEintrag): ChronikZeile {
  const n = nachrichtVon(s, e.nachrichtId);
  const nachrichtTitel = n ? NACHRICHT_TEXTE[n.code].titel(n) : null;
  if (e.art === 'EREIGNIS') {
    return {
      id: `E:${e.nachrichtId}`,
      monat: e.monat,
      monatText: monatLang(e.monat),
      art: 'EREIGNIS',
      artText: 'Ereignis von außen',
      titel: nachrichtTitel ?? 'Ereignis',
      detail: null,
      nachrichtId: e.nachrichtId ?? null,
      wichtig: false,
    };
  }
  const gewaehlt = n?.gewaehlt;
  const option = gewaehlt
    ? e.katalogId
      ? ereignisOptionText(e.katalogId, gewaehlt, optionText)
      : optionText(gewaehlt)
    : null;
  return {
    id: `B:${e.befehlId}`,
    monat: e.monat,
    monatText: monatLang(e.monat),
    art: 'ENTSCHEIDUNG',
    artText: 'Deine Entscheidung',
    titel: nachrichtTitel ?? (e.befehl ? BEFEHL_AKTION[e.befehl].tat : 'Entscheidung'),
    detail: option ? `Du hast gewählt: ${option}` : null,
    nachrichtId: e.nachrichtId ?? null,
    wichtig: e.wichtig,
  };
}

export function chronikZeilen(s: Spielstand, jahr: number): ChronikZeile[] {
  return chronikDesJahres(s, jahr).map((e) => chronikZeile(s, e));
}

function fristKurz(f: Frist): FristKurz {
  return { id: f.id, titel: FRIST_TEXT[f.code].titel(f), monatText: monatLang(f.monat) };
}

/** Fristen des Folgejahres, nach Monat geordnet. */
export function fristenImJahr(s: Spielstand, jahr: number): FristKurz[] {
  return fristen(s)
    .filter((f) => jahrVon(f.monat) === jahr)
    .sort((a, b) => a.monat - b.monat)
    .map(fristKurz);
}

export function rasterAnsicht(s: Spielstand, jahr: number): RasterAnsicht[] {
  const r = raster(s, jahr);
  if (!r) return [];
  return r.map((z) => ({
    id: z.id,
    titel: RASTER_TITEL[z.id],
    stufe: z.stufe,
    stufeText: STUFE_TEXT[z.stufe],
    begruendung: rasterBegruendung(z),
    vorschlag: VORSCHLAG[z.id],
  }));
}

/** Die Frage, die der Bericht stellt: zur schwächsten Dimension, sonst eine allgemeine. */
export function reflexionsFrage(raster: readonly RasterAnsicht[]): string {
  for (const stufe of ['SCHWACH', 'MITTEL']) {
    const z = RASTER_IDS.map((id) => raster.find((r) => r.id === id)).find((r) => r?.stufe === stufe);
    if (z) return REFLEXION[z.id as keyof typeof REFLEXION];
  }
  return REFLEXION.ALLGEMEIN;
}

/** Ein Satz zum Wasserfall: wohin das Vermögen ging und welcher Posten am meisten bewegt hat. */
export function wasserfallBeschreibung(
  anfang: number,
  ende: number,
  deltas: ReadonlyArray<{ label: string; cent: number }>,
): string {
  const groesster = [...deltas].sort((a, b) => Math.abs(b.cent) - Math.abs(a.cent))[0];
  const kern = `Dein Vermögen ging von ${euro(anfang, true)} auf ${euro(ende, true)}.`;
  return groesster && groesster.cent !== 0
    ? `${kern} Am meisten bewegte: ${groesster.label} mit ${euroMitVorzeichen(groesster.cent, true)}.`
    : kern;
}

export function berichtAnsicht(s: Spielstand, jahr: number): JahresberichtAnsicht | null {
  const z = jahresabschlussOrNull(s, jahr);
  const w = vermoegenswasserfall(s, jahr);
  const k = kernkennzahlen(s, jahr);
  if (!z || !w || !k || z.bereitMonat > s.uhr.monat) return null;
  const wasserfall: WasserfallEingabe[] = w.posten
    .filter((p) => p.id !== 'sonstiges' || p.cent !== 0)
    .map((p) => ({
      schluessel: p.id,
      label: WASSERFALL_LABEL[p.id],
      art: p.art === 'delta' ? 'delta' : 'summe',
      wertCent: p.cent,
    }));
  const deltas = wasserfall
    .filter((x) => x.art === 'delta')
    .map((x) => ({ label: x.label, cent: x.wertCent }));
  const kennzahlen: KernZeile[] = k.map((x) => ({
    id: x.id,
    titel: KERN_TITEL[x.id],
    wertText: euro(x.kennzahl.wert, true),
    deltaText:
      x.deltaCent === null
        ? null
        : `${euroMitVorzeichen(x.deltaCent, true)} ${x.id === 'VERMOEGEN' ? 'seit Jahresbeginn' : 'gegenüber dem Vorjahr'}`,
    schluessel: x.kennzahl.schluessel,
  }));
  const r = rasterAnsicht(s, jahr);
  return {
    jahr,
    jahre: bereiteAbschluesse(s).map((a) => a.jahr),
    debrief: z.debrief,
    wasserfall,
    beschreibung: wasserfallBeschreibung(w.anfangCent, w.endeCent, deltas),
    kennzahlen,
    kennzahlenRecord: Object.fromEntries(k.map((x) => [x.kennzahl.schluessel, x.kennzahl])),
    entscheidungen: chronikZeilen(s, jahr)
      .filter((c) => c.art === 'ENTSCHEIDUNG' && c.wichtig)
      .slice(0, MAX_ENTSCHEIDUNGEN),
    fristen: fristenImJahr(s, jahr + 1).slice(0, MAX_FRISTEN),
    reflexion: reflexionsFrage(r),
    ohneObjekt: z.schnappschuss.objekte === 0,
    raster: r,
    meilensteine: meilensteineImJahr(s, jahr),
  };
}

/** Meilensteine mit Monat im Jahr `jahr`, in der Reihenfolge des Erreichens. */
export function meilensteineImJahr(
  s: Spielstand,
  jahr: number,
): Array<{ id: string; titel: string; monatText: string }> {
  const stand = meilensteinStand(s);
  return MEILENSTEIN_IDS.flatMap((id) => {
    const m = stand[id];
    return m !== 'OFFEN' && jahrVon(m.erreicht) === jahr
      ? [{ id, titel: MEILENSTEIN_TEXT[id].titel, monat: m.erreicht, monatText: monatLang(m.erreicht) }]
      : [];
  })
    .sort((a, b) => a.monat - b.monat)
    .map(({ id, titel, monatText }) => ({ id, titel, monatText }));
}

/** Jahr, das Bericht und Debrief ohne Angabe zeigen: das neueste bereite Jahr. */
export function neuestesAbschlussJahr(s: Spielstand): number | null {
  return bereiteAbschluesse(s)[0]?.jahr ?? null;
}
