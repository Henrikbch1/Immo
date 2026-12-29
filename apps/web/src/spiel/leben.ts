/** Texte zu Lebensereignissen (Z29 T7): was eine Antwort in Zahlen ändert und welche Zeit gerade läuft. */
import {
  apNachLage,
  type Lage,
  type LebensWahl,
  lebensFolge,
  nettoNachLageCent,
  type Spielstand,
} from '@immo/sim-core';
import { euro, monatLang } from './texte.ts';

const NAME: Readonly<Record<Lage['art'], string>> = {
  KURZARBEIT: 'Kurzarbeit',
  KRANKHEIT: 'Krankengeld',
  PROBEZEIT: 'Probezeit',
  OHNE_AUTO: 'Ohne Auto',
  FREIE_TAGE: 'Freie Tage',
  AUFTRAG: 'Großes Projekt',
};

const punkte = (n: number) =>
  `${Math.abs(n)}\u00a0${Math.abs(n) === 1 ? 'Aktionspunkt' : 'Aktionspunkte'} ${n < 0 ? 'weniger' : 'mehr'}`;

/** Eine Zeile für „Demnächst“: was gerade anders ist und bis wann. */
export function lageText(s: Spielstand, l: Lage): string {
  const kopf = `${NAME[l.art]} bis ${monatLang(l.bis)}`;
  if (l.art === 'PROBEZEIT') return `${kopf}: Viele Banken lehnen einen Kreditantrag so lange ab`;
  const netto = nettoNachLageCent(s, l.ab);
  const ap = apNachLage(s, l.ab);
  const teile = [
    ...(l.art === 'KURZARBEIT' || l.art === 'KRANKHEIT' || l.art === 'AUFTRAG'
      ? [`${euro(netto, true)} Netto`]
      : []),
    ...(ap !== 0 ? [`${punkte(ap)} im Monat`] : []),
  ];
  return teile.length > 0 ? `${kopf}: ${teile.join(', ')}` : kopf;
}

/** Folgen einer Wahl in Zahlen. Kosten, die sofort anfallen, nennt die Vorschau schon selbst. */
export function lebensFolgeSaetze(s: Spielstand, wahl: LebensWahl): string[] {
  const f = lebensFolge(s, wahl);
  const zeit = f.bis === null ? 'ab nächstem Monat' : `bis ${monatLang(f.bis)}`;
  const saetze: string[] = [];
  if (f.einmalCent > 0) saetze.push(`Du bekommst sofort ${euro(f.einmalCent, true)}.`);
  if (f.nettoNachherCent !== f.nettoVorherCent) {
    const dauerhaft = f.nettoNachherCent > f.nettoVorherCent && wahl === 'STELLE_WECHSELN';
    saetze.push(
      `Netto im Monat: ${euro(f.nettoNachherCent, true)} statt ${euro(f.nettoVorherCent, true)}, ${dauerhaft ? 'ab nächstem Monat' : zeit}.`,
    );
  }
  if (f.lebenNachherCent !== f.lebenVorherCent)
    saetze.push(
      `Lebenshaltung im Monat: ${euro(f.lebenNachherCent, true)} statt ${euro(f.lebenVorherCent, true)}, ${zeit}.`,
    );
  if (f.apMonat !== 0) saetze.push(`Du hast ${punkte(f.apMonat)} im Monat, ${zeit}.`);
  return saetze;
}
