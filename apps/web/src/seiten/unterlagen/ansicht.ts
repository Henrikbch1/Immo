/** Reine Ansichtslogik der Unterlagen (S-13c, Z25 T7). Gelesen wird nur `DokumenteSicht`, vor dem Abschluss kennt sie kein Urteil (INV-09). */
import type {
  DokumentArt,
  DokumenteSicht,
  DokumentSicht,
  KostenArt,
  StelleImBlatt,
  StellenId,
  StellenUrteil,
} from '@immo/sim-core';
import { euro } from '../../spiel/texte.ts';
import { punktNr, stellenOrt, stellenTitel, wertText } from '../../spiel/unterlagen.ts';

const stellenVon = (d: DokumentSicht): readonly StelleImBlatt[] => d.blatt?.stellen ?? [];

export const anstriche = (d: DokumentSicht): StelleImBlatt[] => stellenVon(d).filter((s) => s.angestrichen);

const NBSP = '\u00a0';
const stellenZahl = (n: number) => `${n}${NBSP}${n === 1 ? 'Stelle' : 'Stellen'}`;

/** „2 von 6 Dokumenten geöffnet, 3 Stellen angestrichen“ */
export function stapelZaehler(d: DokumenteSicht): string {
  const offen = d.dokumente.filter((x) => x.gelesen).length;
  const n = d.dokumente.reduce((x, y) => x + anstriche(y).length, 0);
  return `${offen} von ${d.dokumente.length}${NBSP}Dokumenten geöffnet, ${n === 0 ? 'nichts' : stellenZahl(n)} angestrichen`;
}

/** Zeile unter dem Namen im Stapel. Vor dem Abschluss sagt sie nur, was du selbst getan hast. */
export function eintragText(x: DokumentSicht, d: DokumenteSicht): string {
  if (!d.selbst) return 'nach deiner Checkliste';
  if (!x.gelesen) return d.offen ? 'noch nicht geöffnet' : 'nicht geöffnet';
  const n = anstriche(x).length;
  if (n === 0) return 'gelesen, nichts angestrichen';
  const wichtig = anstriche(x).filter((s) => s.aufloesung?.urteil === 'WICHTIG').length;
  if (d.offen || wichtig === 0) return `${stellenZahl(n)} angestrichen`;
  return `${stellenZahl(n)} angestrichen, ${wichtig === n ? (n === 1 ? 'wichtig' : 'alle wichtig') : `${wichtig} wichtig`}`;
}

/** Das nächste Dokument: zuerst eines, das du noch nicht geöffnet hast, sonst das folgende im Stapel. */
export function naechstes(d: DokumenteSicht, art: DokumentArt): DokumentSicht | null {
  const i = d.dokumente.findIndex((x) => x.art === art);
  const danach = d.dokumente.slice(i + 1);
  if (!d.offen) return danach.find((x) => x.blatt) ?? null;
  return danach.find((x) => !x.gelesen) ?? d.dokumente.find((x) => !x.gelesen) ?? danach[0] ?? null;
}

/** Vorlesename einer Stelle: „Tagesordnungspunkt 3, Erhaltung des Gebäudes“. */
export function stellenName(d: DokumentSicht, s: StelleImBlatt): string {
  const ort = stellenOrt(d.art, stellenVon(d), s);
  return punktNr(d.art, stellenVon(d), s.id) === null ? ort : `${ort}, ${stellenTitel(s)}`;
}

/** Die Tabelle einer Kostenstelle: Kostenart und Betrag. */
export function positionen(s: StelleImBlatt): { art: KostenArt; cent: number }[] | null {
  if (!s.id.endsWith('.POSITIONEN')) return null;
  return Object.entries(s.werte).map(([art, cent]) => ({ art: art as KostenArt, cent: Number(cent) }));
}

/** Eine Zeile der Mieterliste. Eine leere Einheit hat keinen Vertrag, also auch keinen Beginn und keine Erhöhung. */
export function mieterZeile(s: StelleImBlatt): { name: string; wert: string }[] | null {
  if (!s.id.startsWith('MIETVERTRAG.EINHEIT.')) return null;
  const w = s.werte;
  const feld = (schluessel: string, sonst: string) =>
    w[schluessel] === undefined ? sonst : wertText(schluessel, w[schluessel]);
  const flaeche = { name: 'Fläche', wert: feld('flaecheM2x100', '') };
  if (w.mieteCent === 0) return [flaeche, { name: 'Miete', wert: 'steht leer' }];
  return [
    flaeche,
    { name: 'Miete', wert: feld('mieteCent', '') },
    { name: 'Mietbeginn', wert: feld('beginnMonat', 'keine Angabe') },
    { name: 'Letzte Erhöhung', wert: feld('erhoehungMonat', 'keine') },
    { name: 'Offen', wert: w.offenCent === 0 ? 'nichts' : feld('offenCent', 'nichts') },
  ];
}

/** Womit „stimmt“ gemeint ist: Miete und Fläche nennt das Exposé, beim Hausgeld rechnest du bis dahin mit einem Richtwert. */
export function urteilText(id: StellenId, urteil: StellenUrteil): string {
  if (urteil === 'WICHTIG') return 'Wichtig';
  if (urteil === 'GUT_ZU_WISSEN') return 'Gut zu wissen';
  if (urteil === 'HARMLOS') return 'Harmlos';
  if (/^MIETVERTRAG\.(MIETE|FLAECHE|EINHEIT)/.test(id)) return 'Stimmt mit dem Exposé überein';
  if (id === 'WIRTSCHAFTSPLAN.HAUSGELD' || id === 'KOSTENAUFSTELLUNG.SUMME')
    return 'Passt zu deiner Rechnung';
  return 'In Ordnung';
}

export interface Rechenzeile {
  name: string;
  betrag: string;
  summe?: true;
}

/** Dein Anteil an der vertagten Maßnahme, Schritt für Schritt: Gesamtkosten mal Miteigentumsanteil, dann was die Rücklage deckt. */
export function anteilRechnung(s: StelleImBlatt): Rechenzeile[] | null {
  if (s.id !== 'PROTOKOLL.MASSNAHME' || !s.aufloesung) return null;
  const w = { ...s.werte, ...s.aufloesung.werte } as Record<string, number | string>;
  const cent = (k: string) => Number(w[k] ?? 0);
  const gedeckt = cent('anteilCent') - cent('umlageCent');
  return [
    { name: 'Kosten für das ganze Haus', betrag: wertText('gesamtCent', w.gesamtCent) },
    { name: `Dein Anteil, ${wertText('meaBp', w.meaBp)}`, betrag: euro(cent('anteilCent')) },
    { name: 'Davon deckt die Rücklage', betrag: euro(-gedeckt) },
    { name: 'Mögliche Sonderumlage für dich', betrag: euro(cent('umlageCent')), summe: true },
  ];
}

export interface Bilanz {
  dokument: DokumentSicht;
  stelle: StelleImBlatt;
}

/** Alles mit Urteil, in der Reihenfolge der Dokumente: zuerst deine Anstriche, dann was du überlesen hast. */
export function bilanz(d: DokumenteSicht): { anstriche: Bilanz[]; ueberlesen: Bilanz[] } {
  const alle = d.dokumente.flatMap((dokument) =>
    stellenVon(dokument)
      .filter((s) => s.aufloesung)
      .map((stelle) => ({ dokument, stelle })),
  );
  return {
    anstriche: alle.filter((x) => !x.stelle.aufloesung?.ueberlesen),
    ueberlesen: alle.filter((x) => x.stelle.aufloesung?.ueberlesen),
  };
}

/** „Du hast 4 Stellen angestrichen, 2 davon waren wichtig.“ */
export function bilanzSatz(b: ReturnType<typeof bilanz>): string {
  const n = b.anstriche.length;
  if (n === 0) return 'Du hast nichts angestrichen.';
  const w = b.anstriche.filter((x) => x.stelle.aufloesung?.urteil === 'WICHTIG').length;
  if (n === 1) return `Du hast eine Stelle angestrichen, sie war ${w === 1 ? 'wichtig' : 'nicht wichtig'}.`;
  const davon =
    w === 0 ? 'keine davon war' : w === 1 ? 'eine davon war' : w === n ? 'alle waren' : `${w} davon waren`;
  return `Du hast ${n} Stellen angestrichen, ${davon} wichtig.`;
}

/** „2 von 6 Dokumenten geöffnet“ */
export function geoeffnet(d: DokumenteSicht): string {
  const n = d.dokumente.filter((x) => x.gelesen).length;
  return n === d.dokumente.length
    ? `alle ${n} Dokumente geöffnet`
    : `${n} von ${d.dokumente.length} Dokumenten geöffnet`;
}

/** Lernmodus: Wie viele Stellen wichtig sind, steht fest, sobald du das Dokument öffnest. */
export function wichtigText(d: DokumentSicht): string | null {
  if (d.wichtig === null || stellenVon(d).length === 0) return null;
  if (d.wichtig === 0) return 'Keine Stelle in diesem Dokument ist wichtig für deinen Kauf.';
  return `${d.wichtig === 1 ? 'Eine Stelle' : `${d.wichtig} Stellen`} in diesem Dokument ${d.wichtig === 1 ? 'ist' : 'sind'} wichtig für deinen Kauf.`;
}
