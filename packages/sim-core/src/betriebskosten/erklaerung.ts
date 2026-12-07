/**
 * Rechenwege der Nebenkostenabrechnung für die Erklär-Karte (O-01, `explain()`): umgelegte Kosten als Summe der
 * Positionen, Saldo des Mieters als Kosten minus Vorauszahlungen. Nach verpasster Frist entfällt die Nachforderung.
 */
import { abgeleitet, aus, eingabe, type Kennzahl, type Posten } from '../kalkulation/kennzahl.ts';
import type { KostenArt } from './typen.ts';

export interface NkaErklaerungEingabe {
  /** Betrag je Position, der dem Mieter angelastet wird (vor dem Erstellen der umlagefähige, danach der geforderte). */
  positionen: ReadonlyArray<{ art: KostenArt; betragCent: number }>;
  vorauszahlungCent: number;
  fristVerpasst: boolean;
}

/** Kennzahlen `nka.umlage` und `nka.saldo` (positiv: Nachzahlung des Mieters, negativ: Guthaben). */
export function nkaErklaerung(e: NkaErklaerungEingabe): Record<string, Kennzahl> {
  const umlage = abgeleitet({
    schluessel: 'nka.umlage',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung: e.positionen
      .filter((p) => p.betragCent !== 0)
      .map(
        (p): Posten => ({ schluessel: `kostenart.${p.art}`, op: '+', wert: p.betragCent, einheit: 'EUR' }),
      ),
  });
  const herleitung: Posten[] = [aus(umlage), eingabe('vorauszahlungen', e.vorauszahlungCent, 'EUR', '−')];
  const roh = umlage.wert - e.vorauszahlungCent;
  if (e.fristVerpasst && roh > 0) {
    // INV-26: Nach Ablauf der Frist ist eine Nachforderung ausgeschlossen, ein Guthaben bleibt.
    herleitung.push({
      schluessel: 'konst.nachforderungEntfaellt',
      op: '−',
      wert: roh,
      einheit: 'EUR',
      parameter: 'opex.fristen.abrechnung',
    });
  }
  const saldo = abgeleitet({
    schluessel: 'nka.saldo',
    einheit: 'EUR',
    zeitbezug: 'JAHR',
    rechenart: 'summe',
    herleitung,
    aus: [umlage],
  });
  return { [umlage.schluessel]: umlage, [saldo.schluessel]: saldo };
}
