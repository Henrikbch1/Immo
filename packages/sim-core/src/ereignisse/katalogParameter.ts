/**
 * Raten der Zufallsereignisse im Katalog (`events.rate.<Kürzel>`, 02 §2.15, Z11 T6): Wahrscheinlichkeit je Monat in
 * Basispunkten (10.000 = sicher), vor Skalierung mit `events.dichte.*`. Keine Rate ist belegt: Es gibt keine Datenreihe,
 * die Häufigkeit solcher Ereignisse je Wohnung und Monat misst. Stattdessen sind sie so gewählt, dass ein Ereignis dieser
 * Art im Schnitt alle paar Jahre auftritt (Lücken-Register LR-25, LR-37).
 */
import type { Parameter } from '../parameter/parameter.ts';

const STAND = '2026-12-07';

function rate(id: string, titel: string, wert: number, luecke: string): [string, Parameter] {
  return [
    id,
    {
      id,
      titel,
      wert,
      einheit: 'bp',
      status: 'GESCHÄTZT',
      quelle: '12 §6 Ereigniskatalog; Zahlenwert Annahme Z11',
      stand: STAND,
      luecke,
      hinweis: 'Je Monat, je Kontext (Vertrag, Objekt). Ohne Datenreihe geschätzt.',
    },
  ];
}

export const KATALOG_PARAMETER = Object.fromEntries([
  rate('events.rate.E04', 'Rate der Stundungsanfrage eines Mieters je Monat', 30, 'LR-37'),
  rate('events.rate.E19', 'Rate eines Anstiegs von Grundsteuer und Gebühren je Monat', 40, 'LR-25'),
  rate('events.rate.E24', 'Rate einer Beschlussvorlage zum Elementarschutz je Monat', 25, 'LR-37'),
  rate('events.rate.EP1', 'Rate eines Lebensereignisses des Spielers je Monat', 20, 'LR-37'),
]) as Record<KatalogParameterId, Parameter>;

export type KatalogParameterId =
  | 'events.rate.E04'
  | 'events.rate.E19'
  | 'events.rate.E24'
  | 'events.rate.EP1';
