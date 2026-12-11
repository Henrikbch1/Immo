/**
 * Ablösung der Darlehen eines Objekts beim Verkauf (02 §2.16 Erlös-Wasserfall, §2.6 VFE, Z16): Restschuld und Vorfälligkeits-
 * entschädigung kommen allein aus der Bank (INV-05), der Verkauf liest nur diese Funktionen. Die Entschädigung nutzt die
 * Näherung aus `vfe.ts` (keine Rechtsauskunft). Buchungen tragen `ursache: BEFEHL`, damit der Bankbestand sie nicht als laufenden
 * Kapitaldienst zählt.
 */
import type { Cents } from '../kern/geld.ts';
import { cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { aktuellerBauzins } from '../makro/select.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { BuchungsEingabe } from '../zeit/engine.ts';
import type { Darlehen } from './typen.ts';
import { type Vfe, vfe, wiederanlageZins } from './vfe.ts';

export interface DarlehenAbloesung {
  darlehenId: string;
  restschuldCent: Cents;
  vfe: Vfe;
}

export interface Abloesungen {
  posten: DarlehenAbloesung[];
  restschuldCent: Cents;
  vfeCent: Cents;
}

/** Ausgezahlte Darlehen eines Objekts, nach Id sortiert. */
export function darlehenDesObjekts(s: Pick<Spielstand, 'darlehen'>, objektId: string): Darlehen[] {
  return Object.keys(s.darlehen)
    .sort()
    .map((id) => s.darlehen[id] as Darlehen)
    .filter((d) => d.objektId === objektId && d.status === 'AUSGEZAHLT' && d.restschuldCent > 0);
}

/** Was die Bank beim Verkauf im Monat `monat` verlangt: Restschuld und Vorfälligkeitsentschädigung je Darlehen. */
export function abloesungenFuerObjekt(
  s: Pick<Spielstand, 'darlehen' | 'makro'>,
  objektId: string,
  monat: MonthIndex,
): Abloesungen {
  const wiederanlage = wiederanlageZins(aktuellerBauzins(s));
  const posten = darlehenDesObjekts(s, objektId).map((d) => ({
    darlehenId: d.id,
    restschuldCent: d.restschuldCent,
    vfe: vfe(d, d.restschuldCent, monat, wiederanlage),
  }));
  return {
    posten,
    restschuldCent: cents(posten.reduce((a, x) => a + x.restschuldCent, 0)),
    vfeCent: cents(posten.reduce((a, x) => a + x.vfe.betragCent, 0)),
  };
}

export interface AbloesungErgebnis {
  darlehen: Darlehen;
  buchungen: BuchungsEingabe[];
}

/**
 * Zahlt `tilgungCent` auf das Darlehen und `vfeCent` Entschädigung. Deckt die Zahlung die Restschuld, ist das Darlehen
 * abgelöst; sonst bleibt der Rest bestehen und wird nie gelöscht (Unterdeckung bei Notverkauf und Zwangsversteigerung).
 */
export function abloesungVerkauf(
  d: Darlehen,
  tilgungCent: Cents,
  vfeCent: Cents,
  monat: MonthIndex,
  vorgangId: string,
): AbloesungErgebnis {
  const tilgung = cents(Math.min(Math.max(tilgungCent, 0), d.restschuldCent));
  const rest = cents(d.restschuldCent - tilgung);
  const bezug = {
    darlehenId: d.id,
    dealId: d.dealId,
    objektId: d.objektId,
    ursache: { typ: 'BEFEHL', id: vorgangId } as const,
  };
  const buchungen: BuchungsEingabe[] = [];
  if (tilgung > 0) buchungen.push({ art: 'TILGUNG', betragCent: -tilgung, ...bezug });
  if (vfeCent > 0) buchungen.push({ art: 'ZINS_DARLEHEN', betragCent: -vfeCent, ...bezug });
  const historie = [
    ...(d.anschlussHistorie ?? []),
    { monat, option: 'VERKAUF' as const, zinsBp: d.sollzinsBp, bankId: d.bankId },
  ];
  const { anschluss: _a, ...ohneAnschluss } = d;
  void _a;
  return {
    darlehen:
      rest === 0
        ? { ...ohneAnschluss, restschuldCent: cents(0), status: 'ABGELOEST', anschlussHistorie: historie }
        : { ...d, restschuldCent: rest },
    buchungen,
  };
}
