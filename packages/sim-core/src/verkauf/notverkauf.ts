/**
 * Notverkauf und Zwangsversteigerung (02 §2.16, §2.17, Z16). Beides löst Z17 aus (Krisen-Flow, Eskalation der Bank), der Verkauf
 * stellt nur die Bausteine: ein Vorgang mit festem Preis und fester Frist (`notverkaufRezept`) und die Vorschau beider Erlöse
 * nebeneinander (`krisenVorschau`), damit der Spieler vor der Entscheidung sieht, was ihm jeder Weg lässt. Reicht der Erlös nicht,
 * bleibt die Restschuld bei der Bank bestehen und wird nie gelöscht. Der Preis folgt dem wahren Wert (INV-17), die Vorschau dem
 * Wert, den der Spieler kennt (INV-09).
 */
import type { Draft } from 'immer';
import { sichtSpieler, sichtWahr } from '../bewertung/sichten.ts';
import { type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { type MonthIndex, plusMonate } from '../kern/kalender.ts';
import type { Zufall } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { regionStatisch, type Welt } from '../welt/typen.ts';
import { aktiverVorgang } from './select.ts';
import type { Verkaufsvorgang } from './typen.ts';
import { erloesWasserfall, type WasserfallErgebnis } from './wasserfall.ts';

const EINS = 10_000;

export type Notlage = 'NOTVERKAUF' | 'ZWANG';

/** Zuschlag der Versteigerung in Basispunkten des Verkehrswerts, gleichverteilt in der Spanne des Parameters. */
export function zuschlagBp(z: Zufall): number {
  const von = pw('sale.zwang.zuschlag.min');
  const bis = pw('sale.zwang.zuschlag.max');
  return von + Math.floor(z.zahl() * (bis - von + 1));
}

/** Preis und Dauer eines Wegs aus dem Wert. */
export function notlagePreis(
  wertCent: number,
  art: Notlage,
  zuschlag: number,
): { preisCent: Cents; dauer: number } {
  if (art === 'NOTVERKAUF')
    return {
      preisCent: cents(roundHalfAwayFromZero((wertCent * (EINS - pw('sale.notverkauf.abschlag'))) / EINS)),
      dauer: pw('sale.notverkauf.frist'),
    };
  return {
    preisCent: cents(roundHalfAwayFromZero((wertCent * zuschlag) / EINS)),
    dauer: pw('sale.zwang.dauer'),
  };
}

/**
 * Rezept (für `ctx.aendere`): bricht einen laufenden Verkauf des Objekts ab und legt einen Vorgang mit festem Preis an. Der
 * Vollzug folgt nach der Frist in A08, ohne Absprung und ohne Finanzierungsrisiko. null, wenn das Objekt oder die Region fehlt.
 */
export function notverkaufRezept(
  s: Readonly<Spielstand>,
  welt: Welt,
  objektId: string,
  art: Notlage,
  monat: MonthIndex,
  z: Zufall,
): ((d: Draft<Spielstand>) => void) | null {
  const o = Object.hasOwn(s.objekte, objektId) ? s.objekte[objektId] : undefined;
  if (!o || !(o.regionId in s.regionen)) return null;
  const wahr = sichtWahr(s, regionStatisch(welt, o.regionId), objektId);
  const { preisCent, dauer } = notlagePreis(wahr, art, zuschlagBp(z));
  const vollzugMonate = pw('sale.vollzug.monate');
  const beurkundet = plusMonate(monat, Math.max(0, dauer - vollzugMonate));
  const id = `V${Object.keys(s.verkauf.vorgaenge).length + 1}`;
  const vorgang: Verkaufsvorgang = {
    id,
    objektId,
    kanal: art === 'ZWANG' ? 'ZWANG' : 'MAKLER',
    listenpreisCent: preisCent,
    status: 'VERHANDLUNG',
    beginn: monat,
    gebote: [],
    angenommen: { geboteId: 'NOT', preisCent, monat },
    beurkundet,
    vollzugMonat: plusMonate(beurkundet, vollzugMonate),
    kostenCent: cents(0),
    notlage: art,
    preisaenderungen: 0,
  };
  const alt = aktiverVorgang(s, objektId);
  return (d) => {
    if (alt) {
      const a = d.verkauf.vorgaenge[alt.id];
      if (a) {
        a.status = 'ABGEBROCHEN';
        a.abbruch = { monat, grund: 'NOTLAGE' };
      }
    }
    d.verkauf.vorgaenge[id] = vorgang as Draft<Verkaufsvorgang>;
  };
}

export interface KrisenWeg {
  preisCent: Cents;
  /** Monate bis zum Vollzug. */
  dauerMonate: number;
  ergebnis: WasserfallErgebnis;
}

export interface KrisenVorschau {
  freihand: KrisenWeg;
  zwang: KrisenWeg & { preisVonCent: Cents; preisBisCent: Cents };
}

/**
 * Beide Erlöse nebeneinander für die Folgenvorschau (Z17). Rechnet mit dem Wert, den der Spieler kennt (`sichtSpieler`), und der
 * Mitte der Spanne des Zuschlags. Liest nur, hash-neutral (INV-08). null ohne Objekt oder Region.
 */
export function krisenVorschau(s: Spielstand, welt: Welt, objektId: string): KrisenVorschau | null {
  const o = Object.hasOwn(s.objekte, objektId) ? s.objekte[objektId] : undefined;
  if (!o || !(o.regionId in s.regionen)) return null;
  const sicht = sichtSpieler(s, regionStatisch(welt, o.regionId), objektId);
  if (!sicht) return null;
  const mitte = Math.floor((pw('sale.zwang.zuschlag.min') + pw('sale.zwang.zuschlag.max')) / 2);
  const f = notlagePreis(sicht.mitteCent, 'NOTVERKAUF', 0);
  const zw = notlagePreis(sicht.mitteCent, 'ZWANG', mitte);
  const ef = erloesWasserfall(s, objektId, f.preisCent, plusMonate(s.uhr.monat, f.dauer), 'MAKLER', {
    teilweise: true,
  });
  const ez = erloesWasserfall(s, objektId, zw.preisCent, plusMonate(s.uhr.monat, zw.dauer), 'ZWANG', {
    teilweise: true,
  });
  if (!ef || !ez) return null;
  return {
    freihand: { preisCent: f.preisCent, dauerMonate: f.dauer, ergebnis: ef },
    zwang: {
      preisCent: zw.preisCent,
      dauerMonate: zw.dauer,
      ergebnis: ez,
      preisVonCent: notlagePreis(sicht.mitteCent, 'ZWANG', pw('sale.zwang.zuschlag.min')).preisCent,
      preisBisCent: notlagePreis(sicht.mitteCent, 'ZWANG', pw('sale.zwang.zuschlag.max')).preisCent,
    },
  };
}
