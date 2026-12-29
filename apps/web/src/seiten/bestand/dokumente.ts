/**
 * Reiter „Dokumente“ (S-21): alles Schriftliche zu einem Objekt als Liste, jede Zeile führt zu der Seite, auf der es steht.
 * Reine Funktion über den Spielstand, nichts davon wird gespeichert.
 */
import { type MonthIndex, monthIndex, policeAktiv, policenVonObjekt, type Spielstand } from '@immo/sim-core';
import { einheitKurz } from '../../spiel/namen.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { STATUS_TEXT } from '../abrechnung/texte.ts';
import { bankName } from '../finanzierung/ansicht.ts';
import { POLICE_NAME } from '../instandhaltung/texte.ts';

/** Ziel als Pfad der Route mit Parametern; die Spielnummer ergänzt der Link. */
export interface DokumentZiel {
  pfad: string;
  params: Record<string, string>;
}

export interface Dokument {
  id: string;
  monat: MonthIndex;
  titel: string;
  /** Woran du es erkennst, in einem kurzen Satz. */
  dazu: string;
  ziel: DokumentZiel;
}

export interface DokumentGruppe {
  id: 'KAUF' | 'MIETE' | 'HAUS' | 'GELD';
  titel: string;
  dokumente: Dokument[];
}

const OBJEKT = '/spiel/$spielId/bestand/$objektId';
const ANGEBOT = '/spiel/$spielId/markt/$angebotId';

function ausDemKauf(s: Spielstand, objektId: string): Dokument[] {
  const o = s.objekte[objektId];
  const a = o ? s.angebote[o.angebotId] : undefined;
  const deal = o ? s.deals[o.dealId] : undefined;
  // Geerbt: Es gab kein Inserat und keinen Kauf durch dich.
  if (!o || !a || !deal || o.erbe) return [];
  const w = s.wissen[a.id];
  const params = { angebotId: a.id };
  const liste: Dokument[] = [
    {
      id: 'expose',
      monat: a.eingestellt,
      titel: 'Exposé',
      dazu: `Angeboten für ${euro(a.preisCent, true)}.`,
      ziel: { pfad: ANGEBOT, params },
    },
  ];
  if (w?.dokumente)
    liste.push({
      id: 'unterlagen',
      monat: w.dokumente.geliefert,
      titel: 'Unterlagen des Verkäufers',
      dazu: w.dokumente.selbst ? 'Du hast sie selbst gelesen.' : 'Mit der Checkliste geprüft.',
      ziel: { pfad: `${ANGEBOT}/unterlagen`, params },
    });
  if (deal.termine.beurkundet !== undefined)
    liste.push({
      id: 'kaufvertrag',
      monat: deal.termine.beurkundet,
      titel: 'Kaufvertrag',
      dazu: `Kaufpreis ${euro(o.kaufpreisCent, true)}, Übergabe im ${monatLang(o.nlw)}.`,
      ziel: { pfad: '/spiel/$spielId/markt/kaeufe/$dealId', params: { dealId: deal.id } },
    });
  return liste;
}

function ausDerVermietung(s: Spielstand, objektId: string): Dokument[] {
  const einheiten = new Set(
    Object.values(s.einheiten).flatMap((e) => (e.objektId === objektId ? [e.id] : [])),
  );
  const vertraege = Object.values(s.mietvertraege)
    .filter((mv) => einheiten.has(mv.einheitId))
    .map((mv): Dokument => {
      const wo = einheiten.size > 1 ? `, ${einheitKurz(mv.einheitId)}` : '';
      const art = mv.art === 'STANDARD' ? '' : ` ${mv.art === 'INDEX' ? 'Indexmiete' : 'Staffelmiete'}.`;
      return {
        id: mv.id,
        monat: mv.beginn,
        titel: `Mietvertrag${wo}`,
        dazu: `${euro(mv.kaltmieteCent, true)} kalt.${art}${mv.ende !== undefined ? ` Beendet im ${monatLang(mv.ende)}.` : ''}`,
        ziel: {
          pfad: `${OBJEKT}/einheit/$einheitId`,
          params: { objektId, einheitId: mv.einheitId },
        },
      };
    });
  // Je Jahr eine Zeile, auch wenn das Haus viele Mieter hat: Die Seite zeigt alle Abrechnungen des Jahres.
  const jahre = new Map<number, string[]>();
  for (const x of Object.values(s.abrechnungen))
    if (x.objektId === objektId) jahre.set(x.jahr, [...(jahre.get(x.jahr) ?? []), STATUS_TEXT[x.status]]);
  const abrechnungen = [...jahre].map(([jahr, stand]): Dokument => {
    const einig = stand.every((x) => x === stand[0]);
    return {
      id: `nka-${jahr}`,
      monat: monthIndex(jahr, 12),
      titel: `Nebenkostenabrechnung ${jahr}`,
      dazu: einig ? `Stand: ${stand[0]}.` : `${stand.length} Abrechnungen, unterschiedlich weit.`,
      ziel: { pfad: `${OBJEKT}/abrechnung/$jahr`, params: { objektId, jahr: String(jahr) } },
    };
  });
  return [...vertraege, ...abrechnungen];
}

function vomHaus(s: Spielstand, objektId: string): Dokument[] {
  const weg = Object.values(s.weg).find((x) => x.objektId === objektId);
  const liste: Dokument[] = Object.values(weg?.abrechnungen ?? {}).map((x) => ({
    id: `weg-${x.jahr}`,
    monat: monthIndex(x.jahr, 12),
    titel: `Hausgeldabrechnung ${x.jahr}`,
    dazu: 'Von der Verwaltung der Gemeinschaft.',
    ziel: { pfad: `${OBJEKT}/weg`, params: { objektId } },
  }));
  for (const p of policenVonObjekt(s, objektId)) {
    if (p.ueberWeg || !policeAktiv(p, s.uhr.monat)) continue;
    liste.push({
      id: p.id,
      monat: p.abgeschlossenMonat,
      titel: POLICE_NAME[p.art],
      dazu: `Police, ${euro(p.praemieJahrCent, true)} im Jahr.`,
      ziel: { pfad: `${OBJEKT}/instandhaltung`, params: { objektId } },
    });
  }
  return liste;
}

function vomGeld(s: Spielstand, objektId: string): Dokument[] {
  const kredite = Object.values(s.darlehen).flatMap((d): Dokument[] =>
    d.objektId === objektId && d.auszahlung !== undefined
      ? [
          {
            id: d.id,
            monat: d.auszahlung,
            titel: `Darlehensvertrag, ${bankName(d.bankId)}`,
            dazu: `Über ${euro(d.ursprungCent, true)}, ${d.status === 'ABGELOEST' ? 'abgelöst' : `Zinsbindung bis ${monatLang(d.bindungEnde)}`}.`,
            ziel: { pfad: '/spiel/$spielId/finanzen/kredit/$darlehenId', params: { darlehenId: d.id } },
          },
        ]
      : [],
  );
  const gutachten = Object.values(s.verkauf.gutachten).flatMap((g): Dokument[] =>
    g.objektId === objektId && g.fertig <= s.uhr.monat
      ? [
          {
            id: g.id,
            monat: g.fertig,
            titel: 'Verkehrswertgutachten',
            dazu: `Ermittelter Wert ${euro(g.wertCent, true)}.`,
            ziel: { pfad: `${OBJEKT}/verkauf`, params: { objektId } },
          },
        ]
      : [],
  );
  return [...kredite, ...gutachten];
}

/** Gruppen mit mindestens einem Dokument, darin das Neueste zuerst. */
export function dokumente(s: Spielstand, objektId: string): DokumentGruppe[] {
  const gruppen: DokumentGruppe[] = [
    { id: 'KAUF', titel: 'Kauf', dokumente: ausDemKauf(s, objektId) },
    { id: 'GELD', titel: 'Darlehen und Gutachten', dokumente: vomGeld(s, objektId) },
    { id: 'MIETE', titel: 'Vermietung', dokumente: ausDerVermietung(s, objektId) },
    { id: 'HAUS', titel: 'Haus und Versicherung', dokumente: vomHaus(s, objektId) },
  ];
  return gruppen
    .filter((g) => g.dokumente.length > 0)
    .map((g) => ({
      ...g,
      dokumente: [...g.dokumente].sort((a, b) => b.monat - a.monat || (a.id < b.id ? -1 : 1)),
    }));
}
