/**
 * Raten der Zufallsereignisse im Katalog (`events.rate.<Kürzel>`, 02 §2.15, Z11 T6): Wahrscheinlichkeit je Monat in
 * Basispunkten (10.000 = sicher), vor Skalierung mit `events.dichte.*`. Keine Rate ist belegt: Es gibt keine Datenreihe,
 * die Häufigkeit solcher Ereignisse je Wohnung und Monat misst. Die Raten 20 bis 40 bp ergeben je Kontext im Mittel ein
 * Ereignis alle 21 bis 42 Jahre (1 / Rate); über mehrere Verträge, Objekte und Arten zusammen kommt etwa alle paar Jahre
 * eines (Lücken-Register LR-25, LR-37). Das Lebensereignis des Spielers ist reine Spielmechanik (DESIGN), wie sein
 * Katalogeintrag E-P1.
 */
import type { Parameter, ParameterStatus } from '../parameter/parameter.ts';

const STAND = '2026-12-07';

function rate(
  id: string,
  titel: string,
  wert: number,
  luecke: string,
  status: ParameterStatus = 'GESCHÄTZT',
): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit: 'bp',
      status,
      quelle: '12 §6 Ereigniskatalog; Zahlenwert Annahme Z11',
      stand: STAND,
      luecke,
      hinweis:
        status === 'DESIGN'
          ? 'Je Monat. Spielmechanik, keine Messgröße.'
          : 'Je Monat, je Kontext (Vertrag, Objekt). Ohne Datenreihe geschätzt.',
    },
  ];
}

export const KATALOG_PARAMETER = Object.fromEntries([
  rate('events.rate.E04', 'Rate der Stundungsanfrage eines Mieters je Monat', 30, 'LR-37'),
  rate('events.rate.E19', 'Rate eines Anstiegs von Grundsteuer und Gebühren je Monat', 40, 'LR-25'),
  rate('events.rate.E24', 'Rate einer Beschlussvorlage zum Elementarschutz je Monat', 25, 'LR-37'),
  rate('events.rate.EP1', 'Rate eines Lebensereignisses des Spielers je Monat', 20, 'LR-37', 'DESIGN'),
  // Z29 T7: rund 8, 3, 3, 11, 10 und 10 % im Jahr. Mit Pausen dazwischen trifft es dich in zehn Jahren zwei- bis dreimal.
  rate('events.rate.EP2', 'Rate eines Angebots für eine neue Stelle je Monat', 70, 'LR-56'),
  rate('events.rate.EP3', 'Rate von Kurzarbeit je Monat', 25, 'LR-56'),
  rate('events.rate.EP4', 'Rate einer langen Krankheit je Monat', 25, 'LR-56'),
  rate('events.rate.EP5', 'Rate eines Autoschadens je Monat', 100, 'LR-56'),
  rate('events.rate.EP6', 'Rate einer Prämie vom Arbeitgeber je Monat', 85, 'LR-56'),
  rate('events.rate.EP7', 'Rate eines großen Zusatzauftrags für Selbständige je Monat', 85, 'LR-56'),
]) as Record<KatalogParameterId, Parameter>;

export type KatalogParameterId =
  | 'events.rate.E04'
  | 'events.rate.E19'
  | 'events.rate.E24'
  | 'events.rate.EP1'
  | 'events.rate.EP2'
  | 'events.rate.EP3'
  | 'events.rate.EP4'
  | 'events.rate.EP5'
  | 'events.rate.EP6'
  | 'events.rate.EP7';
