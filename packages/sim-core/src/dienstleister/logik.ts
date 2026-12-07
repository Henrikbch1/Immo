/**
 * Dienstleister (02 §2.7, §2.10): Honorar, Fehlerminderung und der Vergleich „selbst oder abgeben“ für die Oberfläche.
 * Das Honorar ist nie umlagefähig (Matrix 12 §8.3) und steuerlich sofort abziehbar.
 */
import { fehlerRateBp } from '../betriebskosten/abrechnung.ts';
import { erfahrung } from '../betriebskosten/select.ts';
import { abgeleitet, ausParameter, eingabe, type Kennzahl } from '../kalkulation/kennzahl.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import {
  type Delegation,
  delegationOrNull,
  istUebernommen,
  type Rolle,
  uebernommeneAufgaben,
  WAEHLBARE_ROLLEN,
} from '../spieler/delegation.ts';
import { apErsparnis } from '../spieler/zeitbudget.ts';
import type { WaehlbareRolle } from './parameter.ts';
import { nkaQualitaetBp } from './qualitaet.ts';

export function istWaehlbar(rolle: string): rolle is WaehlbareRolle {
  return (WAEHLBARE_ROLLEN as readonly string[]).includes(rolle);
}

export function einheitenZahl(s: Pick<Spielstand, 'einheiten'>, objektId: string): number {
  return Object.values(s.einheiten).filter((e) => e.objektId === objektId).length;
}

/** Honorar je Monat für alle Einheiten des Objekts (Cent, positiv). */
export function honorarMonatCent(s: Pick<Spielstand, 'einheiten'>, objektId: string, rolle: Rolle): number {
  if (!istWaehlbar(rolle)) return 0;
  return pw(`weg.verwaltung.kosten.${rolle}`) * einheitenZahl(s, objektId);
}

export function neueDelegation(rolle: WaehlbareRolle, monat: number): Delegation {
  return {
    rolle,
    qualitaetBp: pw(`dienstleister.qualitaet.${rolle}`),
    beginn: monat as Delegation['beginn'],
    vertragBis: (monat + pw('dienstleister.laufzeit.min') - 1) as Delegation['beginn'],
  };
}

/** Fehlerrate je Abrechnungsposition (bp), wenn du selbst (`null`) oder die Rolle rechnet; Erfahrung zählt in beiden Fällen. */
export function fehlerRateFuer(s: Spielstand, rolle: Rolle | null): number {
  const q =
    rolle !== null && istWaehlbar(rolle) && uebernommeneAufgaben(rolle).includes('NKA')
      ? pw(`dienstleister.qualitaet.${rolle}`)
      : undefined;
  return fehlerRateBp('SONSTIGE', erfahrung(s), q);
}

export interface Vergleich {
  /** Freie AP je Monat, die du gewinnst (negativ: du verlierst welche). Spielmechanik. */
  apFreiDelta: number;
  /** Honorar der Rolle je Monat (Cent), nie umlagefähig. */
  kostenMonatCent: number;
  /** Änderung der Fehlerrate je Abrechnungsposition in bp (negativ: weniger Fehler). */
  fehlerrisikoDelta: number;
  erklaerung: { ap: Kennzahl; kosten: Kennzahl; fehler: Kennzahl };
}

/** Vorher (jetzt) gegen Nachher (mit der Rolle). Ändert nichts (INV-08). */
export function vergleich(s: Spielstand, objektId: string, rolle: Rolle): Vergleich {
  const roh = pw('player.ap.objekt.basis') + pw('player.ap.objekt.jeEinheit') * einheitenZahl(s, objektId);
  const jetzt = delegationOrNull(s, objektId);
  const neu: Delegation = {
    rolle,
    qualitaetBp: istWaehlbar(rolle) ? pw(`dienstleister.qualitaet.${rolle}`) : 0,
    beginn: s.uhr.monat,
  };
  const ersparnisNeu = apErsparnis(roh, neu);
  const ersparnisJetzt = jetzt ? apErsparnis(roh, jetzt) : 0;
  const erf = erfahrung(s);
  const rateJetzt = fehlerRateBp('SONSTIGE', erf, nkaQualitaetBp(s, objektId));
  const rateNeu = fehlerRateBp('SONSTIGE', erf, istUebernommen(neu, 'NKA') ? neu.qualitaetBp : undefined);
  const apFreiDelta = ersparnisNeu - ersparnisJetzt;
  const kostenMonatCent = honorarMonatCent(s, objektId, rolle);
  const fehlerrisikoDelta = rateNeu - rateJetzt;
  return {
    apFreiDelta,
    kostenMonatCent,
    fehlerrisikoDelta,
    erklaerung: {
      ap: abgeleitet({
        schluessel: 'dienstleister.apFreiDelta',
        einheit: 'ANZAHL',
        zeitbezug: 'MONAT',
        rechenart: 'summe',
        herleitung: [
          eingabe('apErsparnisNeu', ersparnisNeu, 'ANZAHL'),
          eingabe('apErsparnisJetzt', ersparnisJetzt, 'ANZAHL', '−'),
        ],
        vereinfachungen: ['SPIELMECHANIK'],
      }),
      kosten: abgeleitet({
        schluessel: 'dienstleister.kostenMonat',
        einheit: 'EUR',
        zeitbezug: 'MONAT',
        rechenart: 'produkt',
        herleitung: [
          istWaehlbar(rolle)
            ? ausParameter(`weg.verwaltung.kosten.${rolle}`, '×')
            : eingabe('honorarJeEinheit', 0, 'EUR', '×'),
          eingabe('einheiten', einheitenZahl(s, objektId), 'ANZAHL', '×'),
        ],
      }),
      fehler: abgeleitet({
        schluessel: 'dienstleister.fehlerrisikoDelta',
        einheit: 'BP',
        zeitbezug: 'EINMALIG',
        rechenart: 'summe',
        herleitung: [
          eingabe('fehlerrateNeu', rateNeu, 'BP'),
          eingabe('fehlerrateJetzt', rateJetzt, 'BP', '−'),
        ],
        vereinfachungen: ['REPRAESENTATIVE_POSITION'],
      }),
    },
  };
}
