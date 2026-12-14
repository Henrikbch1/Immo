/**
 * Ansichtsmodell der historischen Szenarien (Z19 T6, T7, 03 S-33): Liste, Startprüfung mit Leerzustand und der
 * Marktverlauf am Ende. Rein und testbar; die Spieler-Sicht enthält nur Werte bis zum aktuellen Monat (INV-37).
 */
import { type Auswertung, auswertungFuer } from '@immo/content';
import { MARKTREIHEN, marktreihenStand, type Szenario } from '@immo/data';
import {
  jahrVon,
  type MakroReihen,
  type MonthIndex,
  monatAusText,
  monatVon,
  pruefeSzenario,
  type Spielstand,
  SzenarioFehler,
  sichtbareWerte,
} from '@immo/sim-core';
import { formatMonat } from '@immo/ui';
import { formatDatum } from '../../daten/aufbereitung.ts';

export type Startbarkeit =
  | { startbar: true }
  | { startbar: false; grund: string; details: readonly string[] };

const FEHLER_TITEL: Readonly<Record<string, string>> = {
  DATEN: 'Es fehlen Marktdaten für den Zeitraum.',
  REGELSTAND: 'Es fehlt der damals geltende Rechtsstand.',
  START: 'Das Szenario kann nicht starten.',
  EREIGNISSE: 'Die Ereignisse dieses Szenarios lassen sich noch nicht steuern.',
};

/** Prüft, ob das Szenario mit den Reihen der Welt startet; sonst Grund und Lücken für den Leerzustand. */
export function startbarkeit(sz: Szenario, welt: { marktreihen?: MakroReihen | undefined }): Startbarkeit {
  try {
    pruefeSzenario(sz, welt.marktreihen ?? null);
    return { startbar: true };
  } catch (e) {
    if (e instanceof SzenarioFehler)
      return { startbar: false, grund: FEHLER_TITEL[e.code] ?? e.message, details: e.details };
    throw e;
  }
}

/** „2012“ bis „2021“ oder „Juli 2021“ bis „Okt. 2025“ (genauer, wenn das Szenario nicht im Januar beginnt). */
export function zeitraumText(sz: Pick<Szenario, 'start' | 'ende'>): { von: string; bis: string } {
  const genau = !sz.start.endsWith('-01') || !sz.ende.endsWith('-12');
  const t = (m: string) => (genau ? formatMonat(Number(m.slice(0, 4)), Number(m.slice(5))) : m.slice(0, 4));
  return { von: t(sz.start), bis: t(sz.ende) };
}

export interface SzenarioKarte {
  id: string;
  titel: string;
  zeitraum: { von: string; bis: string };
  phase: string;
  lernziele: readonly { id: string; titel: string }[];
  datenstand: string;
  startbar: Startbarkeit;
  laeuft: boolean;
}

/** Datenstand der Reihen als Satz (ältester Stand aller Reihen), z. B. „Reihen der Deutschen Bundesbank, Stand 19.05.2026“. */
export function datenstandText(): string {
  const stand = marktreihenStand(MARKTREIHEN);
  if (!stand) return 'Keine Reihen im Datenpaket';
  return `Reihen der Deutschen Bundesbank, Stand ${formatDatum(stand)}`;
}

export function szenarioKarten(
  szenarien: readonly Szenario[],
  welt: { marktreihen?: MakroReihen | undefined },
  laufendId: string | null,
): SzenarioKarte[] {
  return szenarien.map((sz) => {
    const a = auswertungFuer(sz.id);
    return {
      id: sz.id,
      titel: sz.titel,
      zeitraum: zeitraumText(sz),
      phase: a?.phase ?? '',
      lernziele: a?.lernziele.map((z) => ({ id: z.id, titel: z.titel })) ?? [],
      datenstand: datenstandText(),
      startbar: startbarkeit(sz, welt),
      laeuft: laufendId === sz.id,
    };
  });
}

/** Ersatz-Hinweise des Szenarios für den Startdialog („Was vereinfacht ist“). */
export function ersatzTexte(sz: Szenario): string[] {
  return sz.regeln.ersatz.map((e) => `${e.text} (${e.luecke})`);
}

// ---------------------------------------------------------------------------------------------
// Marktverlauf (T7)
// ---------------------------------------------------------------------------------------------

export interface VerlaufPunkt {
  monat: MonthIndex;
  wert: number;
}

export interface Entscheidung {
  monat: MonthIndex;
  art: 'KAUF' | 'DARLEHEN' | 'ANSCHLUSS';
  text: string;
}

export interface MarktVerlauf {
  /** Bauzins in bp je Monat. */
  zins: VerlaufPunkt[];
  /** Häuserpreisindex, Start des Szenarios = 100 (mal 100, also 10 000). */
  preis: VerlaufPunkt[];
  entscheidungen: Entscheidung[];
  /** Letzter Monat, der gezeigt wird: der aktuelle Spielmonat, höchstens das Szenario-Ende. */
  bis: MonthIndex;
  vollstaendig: boolean;
}

function monatText(m: MonthIndex): string {
  return formatMonat(jahrVon(m), monatVon(m));
}

/** Deine Entscheidungen im Szenario: Kauf (Nutzen-Lasten-Wechsel), Darlehen mit Bindung, Anschluss. */
export function entscheidungen(s: Spielstand, von: MonthIndex, bis: MonthIndex): Entscheidung[] {
  const aus: Entscheidung[] = [];
  for (const o of Object.values(s.objekte))
    if (o.nlw >= von && o.nlw <= bis)
      aus.push({ monat: o.nlw, art: 'KAUF', text: `Kauf ${monatText(o.nlw)}` });
  for (const d of Object.values(s.darlehen)) {
    if (d.auszahlung !== undefined && d.auszahlung >= von && d.auszahlung <= bis)
      aus.push({
        monat: d.auszahlung,
        art: 'DARLEHEN',
        text: `Darlehen ${monatText(d.auszahlung)}${d.bindungJahre ? `, ${d.bindungJahre} Jahre fest` : ''}`,
      });
    if (
      d.vereinbart !== undefined &&
      d.vereinbart !== d.auszahlung &&
      d.vereinbart >= von &&
      d.vereinbart <= bis
    )
      aus.push({ monat: d.vereinbart, art: 'ANSCHLUSS', text: `Anschluss ${monatText(d.vereinbart)}` });
  }
  return aus.sort((a, b) => a.monat - b.monat || a.art.localeCompare(b.art));
}

/**
 * Verlauf von Bauzins und Preisindex vom Szenario-Start bis zum aktuellen Monat (INV-37); am Ende vollständig.
 * Der Preisindex ist auf den ersten sichtbaren Wert normiert (100), damit Anstieg und Rückgang direkt lesbar sind.
 */
export function marktVerlauf(s: Spielstand, sz: Szenario, reihen: MakroReihen): MarktVerlauf {
  const von = monatAusText(sz.start);
  const ende = monatAusText(sz.ende);
  const bis = Math.min(s.uhr.monat, ende) as MonthIndex;
  const zins = sichtbareWerte(reihen.bauzins10, von, bis).map((p) => ({
    monat: p.monat,
    wert: Math.round(p.wert),
  }));
  const preisRoh = sichtbareWerte(reihen.preis, von, bis);
  const basis = preisRoh[0]?.wert ?? 1;
  const preis = preisRoh.map((p) => ({ monat: p.monat, wert: Math.round((p.wert * 10_000) / basis) }));
  return { zins, preis, entscheidungen: entscheidungen(s, von, bis), bis, vollstaendig: s.uhr.monat >= ende };
}

/** Auswertung des Szenarios (Lehren), nur wenn das Ende erreicht ist; vorher nichts aus der Zukunft. */
export function auswertungAmEnde(s: Spielstand, sz: Szenario): Auswertung | null {
  return s.uhr.monat >= monatAusText(sz.ende) ? (auswertungFuer(sz.id) ?? null) : null;
}
