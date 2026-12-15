/**
 * Auslöser des Mentors v1 (03 O-03, Z20 T6): genau vier Themen, nur hohe Tragweite und hohe Sicherheit. Reine
 * Funktionen über die `MentorLage`; welche Hinweise wirklich erscheinen, entscheidet die Dämpfung.
 */
import { MENTOR, type MentorDaempfung, type ThemaId } from '@immo/content';
import { monatLang } from '../spiel/texte.ts';
import { bindungBald, type MentorLage } from './lage.ts';

export interface AktivesThema {
  thema: ThemaId;
  /** Die Lage in einem Satz, aus den Zahlen des Spiels. */
  fakt: string;
}

export function aktiveThemen(l: MentorLage, d: MentorDaempfung = MENTOR.daempfung): AktivesThema[] {
  const aus: AktivesThema[] = [];
  if (l.unterReserve && l.monateSeitKauf !== null && l.monateSeitKauf <= d.kaufFensterMonate)
    aus.push({ thema: 'KAUF_OHNE_RESERVE', fakt: 'Dein Kontostand liegt unter deiner Reserveschwelle.' });
  const b = bindungBald(l, d);
  if (b) aus.push({ thema: 'BINDUNG_OHNE_ANSCHLUSS', fakt: `Bindungsende: ${monatLang(b.bindungEnde)}.` });
  if (l.krisenStufe !== 'GRUEN')
    aus.push({ thema: 'FRUEHWARNUNG', fakt: 'Krisenstufe: Frühwarnung oder höher.' });
  const n = l.erhoehungMoeglich.length;
  if (n > 0)
    aus.push({
      thema: 'MIETERHOEHUNG_ZULAESSIG',
      fakt:
        n === 1
          ? 'Bei einem Mietvertrag sind die Fristen erfüllt.'
          : `Bei ${n} Mietverträgen sind die Fristen erfüllt.`,
    });
  return aus;
}
