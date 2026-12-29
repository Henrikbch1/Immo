/**
 * Optionen der Krise mit Folgenvorschau (03 3.6.2, 02 §2.17): Stundung, Freihandverkauf, Nebenjob und Familiendarlehen.
 * `krisenOptionen` liest nur und ist hash-neutral (INV-08); die Wirkung der Befehle steht in `befehle.ts`.
 */
import type { MonthIndex } from '../kern/kalender.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import { liquiditaet } from '../projektion/liquiditaet.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { nettoNachLageCent } from '../spieler/leben.ts';
import { krisenVorschau } from '../verkauf/notverkauf.ts';
import { aktiverVorgang } from '../verkauf/select.ts';
import type { Welt } from '../welt/typen.ts';
import { krisenZustand } from './eskalation.ts';
import { type KrisenOption, OPTION_IDS, type OptionId } from './typen.ts';

/** Reichweite in Hundertsteln Monaten nach einer Änderung von Kontostand und Nettoabfluss; null ohne Nettoabfluss. */
function danach(giroCent: number, nettoAbflussCent: number): number | null {
  if (nettoAbflussCent <= 0) return null;
  return giroCent <= 0 ? 0 : Math.floor((giroCent * 100) / nettoAbflussCent);
}

export function monatlicheRate(s: Spielstand, monat: MonthIndex): number {
  return Object.values(s.darlehen)
    .filter((d) => d.status === 'AUSGEZAHLT' && (d.stundungBis === undefined || d.stundungBis < monat))
    .reduce((a, d) => a + d.rateCent, 0);
}

/**
 * Alle Optionen mit Wirkung. Verkauf erscheint je Objekt (Freihand mit dem Erlös nach Wasserfall, Zwang als Vergleich in der
 * Oberfläche über `krisenVorschau`). Optionen ohne Chance (verbraucht) fehlen, abgelehnte bleiben mit Status sichtbar.
 */
export function krisenOptionen(s: Spielstand, welt: Welt | null): KrisenOption[] {
  const k = krisenZustand(s);
  const monat = s.uhr.monat;
  const l = liquiditaet(s);
  const netto = l.abflussCent - nettoNachLageCent(s, monat);
  const giro = s.konten.giroCent;
  const aus: KrisenOption[] = [];
  const status = (id: OptionId) => k.optionen[id] ?? 'VERFUEGBAR';
  for (const id of OPTION_IDS) {
    const st = status(id);
    if (st === 'VERBRAUCHT') continue;
    switch (id) {
      case 'STUNDUNG': {
        const rate = monatlicheRate(s, monat);
        if (rate <= 0) break;
        aus.push({
          id,
          einmalCent: 0,
          monatseffektCent: rate,
          wirkungAb: monat,
          reichweiteDanachHundert: danach(giro, netto - rate),
          verschiebtNur: plusMonate(monat, pw('crisis.stundung.monate')),
          status: st,
        });
        break;
      }
      case 'VERKAUF': {
        if (!welt) break;
        for (const oid of Object.keys(s.objekte).sort()) {
          if (aktiverVorgang(s, oid)?.notlage) continue;
          const v = krisenVorschau(s, welt, oid);
          if (!v) continue;
          const rate = Object.values(s.darlehen)
            .filter((d) => d.objektId === oid && d.status === 'AUSGEZAHLT')
            .reduce((a, d) => a + d.rateCent, 0);
          const wirkungAb = plusMonate(monat, v.freihand.dauerMonate);
          const einmal = v.freihand.ergebnis.wasserfall.nettoCent;
          aus.push({
            id,
            objektId: oid,
            einmalCent: einmal,
            monatseffektCent: rate,
            wirkungAb,
            reichweiteDanachHundert: danach(giro + einmal, netto - rate),
            // Ein Freihandverkauf entscheidet die Option, die übrigen Objekte bleiben verkäuflich; „Ablehnen“ gilt für alle.
            status: st === 'GEWAEHLT' ? 'VERFUEGBAR' : st,
          });
        }
        break;
      }
      case 'NEBENJOB': {
        const m = pw('crisis.nebenjob.monatCent');
        aus.push({
          id,
          einmalCent: 0,
          monatseffektCent: m,
          wirkungAb: monat,
          reichweiteDanachHundert: danach(giro, netto - m),
          status: st,
        });
        break;
      }
      case 'FAMILIENDARLEHEN': {
        const betrag = pw('crisis.familie.betragCent');
        const rate = Math.floor(betrag / pw('crisis.familie.monate'));
        aus.push({
          id,
          einmalCent: betrag,
          monatseffektCent: -rate,
          wirkungAb: monat,
          reichweiteDanachHundert: danach(giro + betrag, netto + rate),
          verschiebtNur: plusMonate(monat, pw('crisis.familie.monate')),
          status: st,
        });
        break;
      }
    }
  }
  return aus;
}
