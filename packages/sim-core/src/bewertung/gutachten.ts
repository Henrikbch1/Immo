/**
 * Gutachten (02 §2.16, Z16): `gutachtenBeauftragen` kostet Honorar und Zeit und deckt auf, was ein Gutachter für den Wert sieht,
 * `wahr × (1 + δ)`. Es ändert den wahren Wert nie (INV-16): gespeichert wird nur das Ergebnis, der Spieler liest es erst im
 * Fertigmonat (`sichtSpieler`). Ein zweites Gutachten für dasselbe Objekt gibt es erst nach Ablauf der Gültigkeit, der Fehler des
 * Gutachters lässt sich also nicht durch Wiederholen wegmitteln (Wiederholungs-Exploit, 02 §3.2).
 */
import type { Befehl, Fehler } from '../befehle/befehle.ts';
import { bucheSofort } from '../buch/konto.ts';
import { cents } from '../kern/geld.ts';
import { plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Gutachten } from '../verkauf/typen.ts';
import { regionStatisch, type Welt } from '../welt/typen.ts';
import { normalzahl, sichtGutachter, sichtWahr } from './sichten.ts';

export type GutachtenBefehl = Extract<Befehl, { typ: 'gutachtenBeauftragen' }>;

/** Das laufende oder noch gültige Gutachten eines Objekts (das jüngste), sonst undefined. */
export function gueltigesGutachten(
  s: Pick<Spielstand, 'verkauf' | 'uhr'>,
  objektId: string,
): Gutachten | undefined {
  let treffer: Gutachten | undefined;
  for (const id of Object.keys(s.verkauf.gutachten).sort()) {
    const g = s.verkauf.gutachten[id] as Gutachten;
    if (g.objektId !== objektId) continue;
    if (s.uhr.monat >= plusMonate(g.beauftragt, pw('val.gutachter.gueltigkeit'))) continue;
    if (!treffer || g.beauftragt >= treffer.beauftragt) treffer = g;
  }
  return treffer;
}

function naechsteId(s: Pick<Spielstand, 'verkauf'>): string {
  return `G${Object.keys(s.verkauf.gutachten).length + 1}`;
}

export function gutachtenFehler(s: Spielstand, b: GutachtenBefehl, welt: Welt | null): Fehler | null {
  if (!Object.hasOwn(s.objekte, b.objektId))
    return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
  if (!welt) return { code: 'WELT_FEHLT', params: {} };
  const g = gueltigesGutachten(s, b.objektId);
  if (g)
    return {
      code: 'GUTACHTEN_GUELTIG',
      params: { objektId: b.objektId, gutachtenId: g.id, fertig: g.fertig },
    };
  const honorar = pw('val.gutachter.honorar');
  if (s.konten.giroCent < honorar)
    return { code: 'GELD_FEHLT', params: { fehltCent: honorar - s.konten.giroCent } };
  return null;
}

export function wendeGutachtenBefehlAn(s: Spielstand, b: GutachtenBefehl, welt: Welt | null): Spielstand {
  if (!welt) return s;
  const monat = s.uhr.monat;
  const o = s.objekte[b.objektId];
  const region = o ? s.regionen[o.regionId] : undefined;
  if (!o || !region) return s;
  const wahr = sichtWahr(s, regionStatisch(welt, o.regionId), b.objektId);
  const sigma = pw('val.gutachter.sigma');
  const z = normalzahl(strom(s.meta.seed, 'VALUATION', b.objektId, monat));
  const honorar = cents(pw('val.gutachter.honorar'));
  const g: Gutachten = {
    id: naechsteId(s),
    objektId: b.objektId,
    beauftragt: monat,
    fertig: plusMonate(monat, pw('val.gutachter.dauer')),
    honorarCent: honorar,
    wertCent: sichtGutachter(wahr, sigma, z),
    genauigkeitBp: sigma * pw('val.gutachter.genauigkeitFaktor'),
    preisIdx: region.preisIdx,
  };
  const gebucht = bucheSofort(s, {
    art: 'GUTACHTEN',
    betragCent: -honorar,
    objektId: b.objektId,
    ursache: { typ: 'BEFEHL', id: b.id },
  });
  return {
    ...gebucht,
    verkauf: { ...gebucht.verkauf, gutachten: { ...gebucht.verkauf.gutachten, [g.id]: g } },
  };
}
