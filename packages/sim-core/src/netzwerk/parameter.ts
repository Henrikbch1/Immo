/**
 * Parameter des Netzwerks (02 §2.7 `player.netzwerk.*`, ADR 0009). Dass Kontakte zu Angeboten ohne Inserat führen, ist als
 * Fallstudie belegt (01 §6, Research 14 §4.4); Höhe, Tempo und Wahrscheinlichkeiten sind es nicht. Die Punkte sind
 * Spielmechanik (DESIGN), Kosten und Häufigkeit der Hinweise GESCHÄTZT (LR-89).
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';
import type { KontaktRolle } from './typen.ts';

const STAND = '2026-12-22';
const Q =
  '02 §2.7 Netzwerk (DESIGN), [[Off-Market-Deal]] (Recherche 13 §3.5, 14 §4.4; nur dem Grunde nach); Zahlenwert Annahme';

function p(
  id: string,
  titel: string,
  wert: number,
  einheit: Parameter['einheit'],
  status: ParameterStatus = 'DESIGN',
  hinweis?: string,
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit,
      status,
      quelle: Q,
      stand: STAND,
      luecke: 'LR-89',
      ...(hinweis ? { hinweis } : {}),
    },
  ];
}

const SPIELMECHANIK = 'Spielmechanik: Punkte von 0 bis 100, keine Aussage über echte Beziehungen.';

export const NETZWERK_PARAMETER = Object.fromEntries([
  p(
    'player.netzwerk.treffen.kostenCent',
    'Kosten eines Treffens (Fahrt, Kaffee)',
    6_000,
    'cent',
    'GESCHÄTZT',
  ),
  p('player.netzwerk.treffen.punkte', 'Beziehung je Treffen', 8, 'anzahl', 'DESIGN', SPIELMECHANIK),
  p('player.netzwerk.treffen.pause', 'Monate zwischen zwei Treffen', 2, 'monate'),
  p('player.netzwerk.start', 'Beziehung nach dem Kennenlernen', 10, 'anzahl', 'DESIGN', SPIELMECHANIK),
  p(
    'player.netzwerk.deckel.ohneGeschaeft',
    'Höchste Beziehung nur durch Treffen, ohne Geschäft',
    45,
    'anzahl',
  ),
  p(
    'player.netzwerk.deckel.mitGeschaeft',
    'Höchste Beziehung durch Treffen nach einem Geschäft',
    70,
    'anzahl',
  ),
  p('player.netzwerk.geschaeft.MAKLER', 'Beziehung je Kauf über den Makler', 25, 'anzahl'),
  p('player.netzwerk.geschaeft.BANKBERATER', 'Beziehung je ausgezahltem Darlehen', 25, 'anzahl'),
  p('player.netzwerk.geschaeft.HANDWERKER', 'Beziehung je beauftragter Maßnahme', 12, 'anzahl'),
  p('player.netzwerk.verfall.schonfrist', 'Monate ohne Kontakt, bis die Beziehung nachlässt', 4, 'monate'),
  p('player.netzwerk.verfall.jeMonat', 'Verlust je Monat ohne Kontakt', 1, 'anzahl'),
  p('player.netzwerk.schwelle.MAKLER', 'Beziehung, ab der ein Makler Hinweise gibt', 30, 'anzahl'),
  p('player.netzwerk.schwelle.BANKBERATER', 'Beziehung, ab der ein Bankberater Hinweise gibt', 50, 'anzahl'),
  p('player.netzwerk.tipp.chance.basis', 'Hinweis je Monat an der Schwelle', 1_000, 'bp', 'GESCHÄTZT'),
  p('player.netzwerk.tipp.chance.jePunkt', 'Zuwachs je Punkt über der Schwelle', 40, 'bp', 'GESCHÄTZT'),
  p('player.netzwerk.tipp.offenMax', 'Offene Hinweise je Kontakt, höchstens', 1, 'anzahl'),
  p(
    'player.netzwerk.tipp.aufschlag',
    'Zusatzaufschlag des Verkäufers bei einem Hinweis (negativ: günstiger)',
    -500,
    'bp',
    'GESCHÄTZT',
    'Der Verkäufer spart Inserat und Suche. Bleibt unter den Kaufnebenkosten, damit kein Gratis-Gewinn entsteht (INV-15).',
  ),
  p(
    'player.netzwerk.nachlass.max',
    'Preisabschlag des Handwerkers bei Beziehung 100',
    1_000,
    'bp',
    'DESIGN',
    'Obergrenze 10 % aus 02 §2.7; darunter anteilig in ganzen Prozent.',
  ),
  p('player.netzwerk.stufe.bekannt', 'Beziehung, ab der ihr euch kennt', 20, 'anzahl'),
  p('player.netzwerk.stufe.gut', 'Beziehung, ab der das Verhältnis gut ist', 50, 'anzahl'),
  p('player.netzwerk.stufe.eng', 'Beziehung, ab der ihr euch vertraut', 75, 'anzahl'),
]) as Record<NetzwerkParameterId, Parameter>;

export type NetzwerkParameterId =
  | 'player.netzwerk.treffen.kostenCent'
  | 'player.netzwerk.treffen.punkte'
  | 'player.netzwerk.treffen.pause'
  | 'player.netzwerk.start'
  | 'player.netzwerk.deckel.ohneGeschaeft'
  | 'player.netzwerk.deckel.mitGeschaeft'
  | `player.netzwerk.geschaeft.${KontaktRolle}`
  | 'player.netzwerk.verfall.schonfrist'
  | 'player.netzwerk.verfall.jeMonat'
  | 'player.netzwerk.schwelle.MAKLER'
  | 'player.netzwerk.schwelle.BANKBERATER'
  | 'player.netzwerk.tipp.chance.basis'
  | 'player.netzwerk.tipp.chance.jePunkt'
  | 'player.netzwerk.tipp.offenMax'
  | 'player.netzwerk.tipp.aufschlag'
  | 'player.netzwerk.nachlass.max'
  | 'player.netzwerk.stufe.bekannt'
  | 'player.netzwerk.stufe.gut'
  | 'player.netzwerk.stufe.eng';
