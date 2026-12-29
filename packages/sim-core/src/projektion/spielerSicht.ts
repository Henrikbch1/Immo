/**
 * Spielersicht auf Angebote (02 §1.9, INV-09): nur sichtbare Felder und Wissen. `wahr` und `verkaeufer` kommen hier
 * nicht vor; der Typ `AngebotSicht` hat keine solchen Felder (Typtest). Die Exposé-Spalte der Aufdeckungsmatrix
 * (◐ Ist-Miete, Wohnfläche, Gewerke, WEG) leitet sich allein aus `expose` ab, alles Weitere aus `wissen`.
 */

import type { AngebotsWissen, Merkmal, Pruefauftrag, WissensStufe, Wissensstand } from '../akquise/typen.ts';
import { MERKMALE } from '../akquise/typen.ts';
import { aktiveAngebotIds } from '../angebote/select.ts';
import { strasseVon } from '../angebote/strasse.ts';
import type { Angebot, MangelCode } from '../angebote/typen.ts';
import { inserateVon, type Preisverlauf, preisverlauf } from '../inserate/logik.ts';
import type { Inserat } from '../inserate/typen.ts';
import { anteil, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { type RundgangSicht, sichtAus } from '../rundgang/select.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

export interface AngebotSicht {
  id: string;
  regionId: string;
  objektart: Angebot['objektart'];
  kanal: Angebot['kanal'];
  /** Kontakt, von dem der Hinweis kam; fehlt bei Marktangeboten. */
  kontaktId?: string;
  eingestellt: MonthIndex;
  preisCent: Cents;
  preisschritt: number;
  /** Alle Preise seit dem Einstellen (ZP). */
  preisverlauf: Preisverlauf;
  /** Wo das Objekt inseriert ist, das älteste zuerst; leer ohne öffentliches Inserat (ZP). */
  inserate: readonly Inserat[];
  /** Erfundene Straße ohne Hausnummer, bleibt nach dem Kauf gleich (`strasseVon`). */
  strasse: string;
  /** Bayern (ZL): Baulasten gibt es dort nicht. */
  ohneBaulasten?: true;
  expose: Angebot['expose'];
  /** Je Merkmal der beste Wissensstand: Prüfergebnis, sonst Exposé-Angabe, sonst UNBEKANNT. */
  wissen: Record<Merkmal, Wissensstand>;
  /** Monate seit Einstellung (0 im Einstellmonat). */
  alterMonate: number;
  status: Angebot['status'];
  laufend: readonly Pruefauftrag[];
  erledigt: AngebotsWissen['erledigt'];
  /** Belegte Mängel mit Kosten (aus Unterlagen). */
  befunde: Partial<Record<MangelCode, Cents>>;
  /** Bauteil zum belegten Mangel; fehlt bei Prüfungen von vor ZR. */
  befundBauteile: NonNullable<AngebotsWissen['befundBauteile']>;
  /** Dein Rundgang (ZR); null ohne Termin und bei Besichtigungen von vor ZR. */
  rundgang: RundgangSicht | null;
  /** Was du mit den Unterlagen gemacht hast (Z25); fehlt vor der Lieferung. Den Inhalt liefert `dokumenteSicht`. */
  dokumente?: Pick<NonNullable<AngebotsWissen['dokumente']>, 'offen' | 'selbst' | 'gelesen'>;
  /** Laut Unterlagen, nur wenn du die Stelle angestrichen hast (Z25). */
  hausgeld?: NonNullable<AngebotsWissen['hausgeld']>;
  ruecklageAnteilCent?: Cents;
  letzteErhoehung?: NonNullable<AngebotsWissen['letzteErhoehung']>;
  /** Einbaujahre laut Unterlagen, leer vor der Prüfung. */
  einbauJahre: NonNullable<AngebotsWissen['einbauJahre']>;
  /** Nur MFH: Einheitenliste des Exposés mit dem Prüfstand je Einheit (Mieterliste aus den Unterlagen). */
  einheiten?: readonly EinheitSicht[];
}

/** Eine Einheit im MFH-Exposé: was das Exposé nennt und, nach den Unterlagen, was geprüft ist (INV-09). */
export interface EinheitSicht {
  nr: number;
  flaecheM2x100: number;
  /** Ist-Miete laut Exposé (Parteivortrag); 0 = leer. */
  exposeMieteCent: Cents;
  /** Nach der Prüfung der Unterlagen; sonst unbekannt (`null`). */
  geprueft: { istMieteCent: Cents; rueckstandCent: Cents } | null;
}

/** Exposé-Spalte der Matrix: was das Exposé behauptet (Parteivortrag). Gewerke und WEG: „0 €“ nur bei Zusicherung. */
function exposeWissen(e: Angebot['expose'], m: Merkmal): Wissensstand {
  switch (m) {
    case 'IST_MIETE':
      return { stufe: 'ANGABE', quelle: 'EXPOSE', wert: e.istMieteCent };
    case 'WOHNFLAECHE':
      return { stufe: 'ANGABE', quelle: 'EXPOSE', wert: e.flaecheM2x100 };
    case 'GEWERKE':
      return e.textBausteine.includes('ZUSTAND_GEPFLEGT') || e.textBausteine.includes('ZUSTAND_SOLIDE')
        ? { stufe: 'ANGABE', quelle: 'EXPOSE', wert: 0 }
        : { stufe: 'UNBEKANNT' };
    case 'WEG':
      return e.textBausteine.includes('RUECKLAGE_SOLIDE')
        ? { stufe: 'ANGABE', quelle: 'EXPOSE', wert: 0 }
        : { stufe: 'UNBEKANNT' };
    default:
      return { stufe: 'UNBEKANNT' };
  }
}

/** Sicht auf ein Angebot (auch inaktive mit Wissen). Wirft bei unbekannter Id. */
export function spielerSicht(s: Spielstand, angebotId: string): AngebotSicht {
  const a = Object.hasOwn(s.angebote, angebotId) ? s.angebote[angebotId] : undefined;
  if (!a) throw new RangeError(`Angebot unbekannt: ${angebotId}`);
  const w = s.wissen[angebotId];
  const wissen = {} as Record<Merkmal, Wissensstand>;
  for (const m of MERKMALE) wissen[m] = w?.merkmale[m] ?? exposeWissen(a.expose, m);
  return {
    id: a.id,
    regionId: a.regionId,
    objektart: a.objektart,
    kanal: a.kanal,
    ...(a.kontaktId !== undefined ? { kontaktId: a.kontaktId } : {}),
    ...(a.ohneBaulasten ? { ohneBaulasten: true as const } : {}),
    eingestellt: a.eingestellt,
    preisCent: a.preisCent,
    preisschritt: a.preisschritt,
    preisverlauf: preisverlauf(a),
    inserate: inserateVon(a, s.meta.seed, s.uhr.monat),
    strasse: strasseVon(s.meta.seed, a.id),
    expose: a.expose,
    wissen,
    alterMonate: s.uhr.monat - a.eingestellt,
    status: a.status,
    laufend: w?.laufend ?? [],
    erledigt: w?.erledigt ?? [],
    befunde: w?.befunde ?? {},
    befundBauteile: w?.befundBauteile ?? {},
    rundgang: sichtAus(w?.rundgang, a),
    ...(w?.dokumente
      ? { dokumente: { offen: w.dokumente.offen, selbst: w.dokumente.selbst, gelesen: w.dokumente.gelesen } }
      : {}),
    ...(w?.hausgeld ? { hausgeld: w.hausgeld } : {}),
    ...(w?.ruecklageAnteilCent !== undefined ? { ruecklageAnteilCent: w.ruecklageAnteilCent } : {}),
    ...(w?.letzteErhoehung ? { letzteErhoehung: w.letzteErhoehung } : {}),
    einbauJahre: w?.einbauJahre ?? {},
    ...(a.expose.einheiten ? { einheiten: einheitenSicht(a.expose.einheiten, w) } : {}),
  };
}

function einheitenSicht(
  liste: NonNullable<Angebot['expose']['einheiten']>,
  w: AngebotsWissen | undefined,
): EinheitSicht[] {
  return liste.map((e, i) => {
    const g = w?.einheiten?.[i];
    const wert = g?.istMiete.stufe === 'GEPRUEFT' ? g.istMiete.wert : null;
    return {
      nr: i + 1,
      flaecheM2x100: e.flaecheM2x100,
      exposeMieteCent: e.istMieteCent,
      geprueft: g && wert !== null ? { istMieteCent: cents(wert), rueckstandCent: g.rueckstandCent } : null,
    };
  });
}

/** Sichten der aktiven Angebote einer Region, neueste zuerst. */
export function angebotSichten(s: Spielstand, regionId: string): AngebotSicht[] {
  return aktiveAngebotIds(s, regionId).map((id) => spielerSicht(s, id));
}

export interface Schaetzung {
  /** Bester Einzelwert (Mitte der Spanne bei einer Schätzung). */
  wert: number;
  von: number;
  bis: number;
  stufe: Exclude<WissensStufe, 'UNBEKANNT'>;
  /** true, solange der Wert nur Exposé-Angabe oder Schätzung ist (UI: „geschätzt“). */
  geschaetzt: boolean;
}

/**
 * Beste Schätzung eines Merkmals für Exposé und Kalkulator: Exposé-Angabe, solange nichts geprüft ist; nach einer
 * Besichtigung die Spanne (Wert = Mitte); nach Unterlagen der geprüfte Wert. null bei UNBEKANNT.
 * Für Wohnfläche und Ist-Miete nie null (das Exposé nennt beide).
 */
export function besteSchaetzung(sicht: Pick<AngebotSicht, 'wissen'>, merkmal: Merkmal): Schaetzung | null {
  const w = sicht.wissen[merkmal];
  switch (w.stufe) {
    case 'UNBEKANNT':
      return null;
    case 'ANGABE':
      return { wert: w.wert, von: w.wert, bis: w.wert, stufe: w.stufe, geschaetzt: true };
    case 'SCHAETZUNG': {
      const [von, bis] = w.spanne;
      return { wert: roundHalfAwayFromZero((von + bis) / 2), von, bis, stufe: w.stufe, geschaetzt: true };
    }
    case 'GEPRUEFT': {
      const d = anteil(cents(w.wert), bp(w.genauigkeitBp));
      return { wert: w.wert, von: w.wert - d, bis: w.wert + d, stufe: w.stufe, geschaetzt: false };
    }
    case 'AMTLICH':
      return { wert: w.wert, von: w.wert, bis: w.wert, stufe: w.stufe, geschaetzt: false };
  }
}
