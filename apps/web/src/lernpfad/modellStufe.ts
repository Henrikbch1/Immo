/**
 * Modell-Progression (03 §3.11, Z18 T5): Der Kern rechnet immer den vollen Realismus (L7). Die Oberfläche kennzeichnet, was in der
 * aktuellen Stufe des Lernpfads noch nicht erklärt ist, als „geschätzt“ mit Hinweis auf das Kapitel. Nichts wird weggelassen.
 * Standard und Profi (Hilfestufe 2 und 3) und freie Spiele zeigen alles, ohne Kennzeichnung.
 */
import type { Spielstand } from '@immo/sim-core';

export type KennzahlGruppe =
  | 'BASIS'
  | 'NEBENKOSTEN'
  | 'INSTANDHALTUNG'
  | 'LEERSTAND'
  | 'MIETERHOEHUNG'
  | 'STEUERN'
  | 'STEUERDETAIL'
  | 'ANSCHLUSS'
  | 'BANKRAHMEN'
  | 'BELEIHUNG';

export type Stufe = 1 | 2 | 3 | 4 | 5;

/** Je Stufe: was neu voll sichtbar wird und was in dieser Stufe vereinfacht angezeigt wird (Tabelle 03 §3.11). */
export const STUFEN: Readonly<
  Record<Stufe, { neu: readonly KennzahlGruppe[]; vereinfacht: readonly KennzahlGruppe[]; kapitel: string }>
> = {
  1: {
    neu: ['BASIS'],
    vereinfacht: ['NEBENKOSTEN', 'INSTANDHALTUNG', 'LEERSTAND', 'STEUERN'],
    kapitel: 'K2',
  },
  2: {
    neu: ['NEBENKOSTEN', 'INSTANDHALTUNG', 'LEERSTAND', 'MIETERHOEHUNG'],
    vereinfacht: ['STEUERN', 'STEUERDETAIL'],
    kapitel: 'K3',
  },
  3: { neu: ['STEUERN', 'STEUERDETAIL'], vereinfacht: ['ANSCHLUSS'], kapitel: 'K4' },
  4: { neu: ['ANSCHLUSS'], vereinfacht: ['BANKRAHMEN'], kapitel: 'K7' },
  5: { neu: ['BANKRAHMEN', 'BELEIHUNG'], vereinfacht: [], kapitel: 'K8' },
};

/** Das Kapitel, das eine vereinfachte Gruppe erklärt (01 §4.1), und der Satz dazu. */
export const ERKLAERT_IN: Readonly<Record<KennzahlGruppe, { kapitel: string; wort: string }>> = {
  BASIS: { kapitel: 'K2', wort: 'Kaltmiete, Zins, Tilgung und Reserve' },
  NEBENKOSTEN: { kapitel: 'K4', wort: 'Nebenkosten' },
  INSTANDHALTUNG: { kapitel: 'K6', wort: 'Instandhaltung' },
  LEERSTAND: { kapitel: 'K3', wort: 'Leerstand' },
  MIETERHOEHUNG: { kapitel: 'K5', wort: 'Mieterhöhung' },
  STEUERN: { kapitel: 'K4', wort: 'Steuern' },
  STEUERDETAIL: { kapitel: 'K4', wort: 'Abschreibung und Werbungskosten' },
  ANSCHLUSS: { kapitel: 'K7', wort: 'Anschlussfinanzierung und Zinsrisiko' },
  BANKRAHMEN: { kapitel: 'K8', wort: 'Bankrahmen für das Portfolio' },
  BELEIHUNG: { kapitel: 'K8', wort: 'Beleihung' },
};

export function istVereinfacht(stufe: number | null, gruppe: KennzahlGruppe): boolean {
  if (stufe === null) return false;
  const s = STUFEN[Math.min(5, Math.max(1, stufe)) as Stufe];
  return s.vereinfacht.includes(gruppe);
}

/** Hinweis neben dem Wert: nur „geschätzt“ als Wort, dazu das Kapitel. */
export function vereinfachtText(gruppe: KennzahlGruppe): { text: string; kapitel: string } {
  const e = ERKLAERT_IN[gruppe];
  return { text: `${e.wort}: pauschal geschätzt, wird in Kapitel ${e.kapitel} erklärt`, kapitel: e.kapitel };
}

/** Gruppe einer Kennzahl nach ihrem Schlüssel (Schlüssel aus `texte/kennzahlen.ts`); alles Übrige gehört zur Basis. */
export function gruppeVon(schluessel: string): KennzahlGruppe {
  if (/^steuer\.(afa|est)/.test(schluessel)) return 'STEUERDETAIL';
  if (/^steuer\./.test(schluessel)) return 'STEUERN';
  if (schluessel === 'reserve.mietausfallJahr' || schluessel === 'portfolio.summe.leerstandskosten')
    return 'LEERSTAND';
  if (schluessel.startsWith('reserve.instandhaltung') || schluessel === 'weg.ruecklage.anteil')
    return 'INSTANDHALTUNG';
  if (/^(nka\.|weg\.hausgeld|kosten\.nichtUmlagefaehig)/.test(schluessel)) return 'NEBENKOSTEN';
  if (schluessel === 'bank.anschlussRate' || schluessel === 'portfolio.klumpen.bindungsende')
    return 'ANSCHLUSS';
  if (schluessel === 'bank.beleihungsauslauf' || schluessel === 'bank.beleihungswert') return 'BELEIHUNG';
  if (schluessel.startsWith('portfolio.klumpen.bank')) return 'BANKRAHMEN';
  return 'BASIS';
}

/**
 * Stufe der Darstellung für einen Spielstand: nur im Lernmodus (Hilfestufe 1) und nur in einem Spiel, das aus einem Kapitel
 * gestartet wurde; sonst `null` (alles sichtbar). `stufeVonKapitel` liefert die Stufe des Szenarios.
 */
export function stufeFuerSpiel(
  stand: Spielstand | null,
  stufeVonSzenario: (szenarioId: string) => number | undefined,
): number | null {
  const sz = stand?.meta.szenario;
  if (stand?.einstellungen.hilfestufe !== 1 || !sz) return null;
  return stufeVonSzenario(sz.id) ?? null;
}

/** Banner bei Stufenwechsel („Neu: …“), `null`, wenn sich nichts geändert hat oder es nichts Neues gibt. */
export function stufenBanner(
  gesehen: number,
  jetzt: number | null,
): { text: string; kapitel: string } | null {
  if (jetzt === null || jetzt <= gesehen || jetzt < 2) return null;
  const s = STUFEN[Math.min(5, jetzt) as Stufe];
  const woerter = s.neu.map((g) => ERKLAERT_IN[g].wort);
  return { text: `Neu: ${woerter.join(', ')} sind jetzt aufgeschlüsselt.`, kapitel: s.kapitel };
}
