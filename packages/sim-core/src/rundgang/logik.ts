/**
 * Ablauf des Rundgangs (ZR, 02 §2.4): Termin öffnen, Blicke und Anstriche eintragen, abschließen, und was daraus für deine Akte folgt.
 * Blicke lesen die Wahrheit (`zeichen.ts`), die Kostenspanne nie: Sie folgt aus Anstrichen, Fläche laut Exposé und öffentlichen
 * Kostensätzen.
 */
import { kostenrahmen, spanneAusAlter } from '../akquise/kostenrahmen.ts';
import { type AkquiseParameter, akquiseParameter } from '../akquise/parameter.ts';
import { schaetzSpanne } from '../akquise/spanne.ts';
import type { AngebotsWissen, Merkmal, Wissensstand } from '../akquise/typen.ts';
import type { Angebot } from '../angebote/typen.ts';
import { bp } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { istMessung, merkmalZu } from './stellen.ts';
import { type RundgangWissen, STELLEN, type Stelle } from './typen.ts';
import { blickAuf, genauerHinsehen } from './zeichen.ts';

/** Zeilen deiner Akte, die der Rundgang mit einer Kostenspanne füllen kann. */
export const RUNDGANG_MERKMALE = ['GEWERKE', 'FEUCHTE', 'WEG'] as const satisfies readonly Merkmal[];
export type RundgangMerkmal = (typeof RUNDGANG_MERKMALE)[number];

export function neuerRundgang(monat: MonthIndex): RundgangWissen {
  return { offenSeit: monat, selbst: true, gesehen: {}, angestrichen: [] };
}

/** Mikrolage und abgeschrittene Fläche: das misst du, statt ein Zeichen zu deuten. */
function messung(
  a: Angebot,
  stelle: 'UMGEBUNG' | 'FLAECHE',
  seed: string,
  monat: MonthIndex,
  p: AkquiseParameter,
): Wissensstand {
  if (stelle === 'UMGEBUNG')
    return {
      stufe: 'GEPRUEFT',
      wert: a.wahr.mikrolageBp,
      genauigkeitBp: bp(p.genauigkeitGeprueftBp),
      quelle: 'BESICHTIGUNG',
      monat,
    };
  const z = strom(seed, 'INSPECTION', a.id, 'rundgang', stelle);
  return {
    stufe: 'SCHAETZUNG',
    spanne: schaetzSpanne(a.wahr.flaecheM2x100, p.genauigkeitFlaecheBp, z, 2),
    basis: 'BESICHTIGUNG',
  };
}

/**
 * Kostenspanne einer Zeile aus deinen Anstrichen. Zeichen an verschiedenen Bauteilen zählen zusammen; Feuchte ist ein Schaden, auch
 * wenn du sie an zwei Stellen siehst. null ohne Anstrich.
 */
export function spanneAusAnstrichen(
  r: RundgangWissen,
  merkmal: RundgangMerkmal,
  a: Pick<Angebot, 'objektart' | 'expose'>,
): [number, number] | null {
  const code = merkmal === 'GEWERKE' ? 'GEWERK' : merkmal === 'WEG' ? 'SONDERUMLAGE' : 'FEUCHTE';
  const [min, max] = kostenrahmen(code, a.expose.flaecheM2x100);
  let deutlich = 0;
  let alle = 0;
  for (const stelle of r.angestrichen) {
    const b = r.gesehen[stelle];
    if (!b || b.stufe === 'UNAUFFAELLIG' || merkmalZu(stelle, a.objektart, b.wo) !== merkmal) continue;
    alle += 1;
    if (b.stufe === 'DEUTLICH') deutlich += 1;
  }
  if (alle === 0) return null;
  return merkmal === 'FEUCHTE' ? [deutlich > 0 ? min : 0, max] : [deutlich * min, alle * max];
}

/** Rechnet die Kostenspannen der Akte aus den Anstrichen neu; ohne Anstrich gilt wieder das Alter laut Unterlagen. */
function mitSpannen(w: AngebotsWissen, a: Angebot): AngebotsWissen {
  const merkmale = { ...w.merkmale };
  for (const m of RUNDGANG_MERKMALE) {
    const alt = merkmale[m];
    if (alt && alt.stufe !== 'SCHAETZUNG') continue;
    const spanne = w.rundgang && spanneAusAnstrichen(w.rundgang, m, a);
    if (spanne) merkmale[m] = { stufe: 'SCHAETZUNG', spanne, basis: 'BESICHTIGUNG' };
    else if (alt?.basis === 'BESICHTIGUNG') {
      const papier = w.erledigt.find((e) => e.art === 'UNTERLAGEN' && e.ergebnis === 'FERTIG');
      if (m === 'GEWERKE' && w.einbauJahre && papier)
        merkmale[m] = {
          stufe: 'SCHAETZUNG',
          spanne: spanneAusAlter(w.einbauJahre, a.expose.flaecheM2x100, papier.fertig),
          basis: 'UNTERLAGEN',
        };
      else delete merkmale[m];
    }
  }
  return { ...w, merkmale };
}

const aendere = (w: AngebotsWissen, teil: Partial<RundgangWissen>): AngebotsWissen => ({
  ...w,
  rundgang: { ...(w.rundgang as RundgangWissen), ...teil },
});

/** Hinsehen: Das Zeichen steht ab jetzt in deiner Akte. */
export function seheAn(
  w: AngebotsWissen,
  a: Angebot,
  stelle: Stelle,
  seed: string,
  monat: MonthIndex,
  p: AkquiseParameter = akquiseParameter(),
): AngebotsWissen {
  const r = w.rundgang as RundgangWissen;
  const neu = aendere(w, { gesehen: { ...r.gesehen, [stelle]: blickAuf(a, stelle, seed) } });
  if (!istMessung(stelle)) return neu;
  const m = stelle === 'UMGEBUNG' ? 'MIKROLAGE' : 'WOHNFLAECHE';
  const alt = w.merkmale[m];
  // Ein Aufmaß aus den Unterlagen schlägt das Abschreiten.
  if (alt?.stufe === 'GEPRUEFT' || alt?.stufe === 'AMTLICH') return neu;
  return { ...neu, merkmale: { ...neu.merkmale, [m]: messung(a, stelle, seed, monat, p) } };
}

export function seheGenauerHin(w: AngebotsWissen, a: Angebot, stelle: Stelle, seed: string): AngebotsWissen {
  const r = w.rundgang as RundgangWissen;
  const blick = r.gesehen[stelle];
  if (!blick) return w;
  return aendere(w, { gesehen: { ...r.gesehen, [stelle]: genauerHinsehen(a, stelle, blick, seed) } });
}

export function streicheAn(w: AngebotsWissen, a: Angebot, stelle: Stelle, an: boolean): AngebotsWissen {
  const r = w.rundgang as RundgangWissen;
  const menge = new Set(r.angestrichen);
  if (an) menge.add(stelle);
  else menge.delete(stelle);
  // Feste Reihenfolge, damit derselbe Stand denselben Hash hat.
  return mitSpannen(aendere(w, { angestrichen: STELLEN.filter((s) => menge.has(s)) }), a);
}

/** Beendet den Termin. Was du nicht angesehen hast, bleibt „nicht angesehen“. */
export function beende(w: AngebotsWissen): AngebotsWissen {
  const { offenSeit: _o, ...r } = w.rundgang as RundgangWissen;
  void _o;
  return { ...w, rundgang: r };
}

/** Deine Checkliste: alle 14 Stellen ansehen und jedes Zeichen anstreichen, ohne genauer hinzusehen. */
export function nachCheckliste(
  w: AngebotsWissen,
  a: Angebot,
  seed: string,
  monat: MonthIndex,
  p: AkquiseParameter = akquiseParameter(),
): AngebotsWissen {
  let neu = aendere(w, { selbst: false });
  for (const stelle of STELLEN) neu = seheAn(neu, a, stelle, seed, monat, p);
  const gesehen = (neu.rundgang as RundgangWissen).gesehen;
  const angestrichen = STELLEN.filter((s) => (gesehen[s]?.stufe ?? 'UNAUFFAELLIG') !== 'UNAUFFAELLIG');
  return beende(mitSpannen(aendere(neu, { angestrichen }), a));
}
