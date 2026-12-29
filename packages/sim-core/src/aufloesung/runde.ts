/**
 * Übung „Zehn Exposés“ (Z26 T4): zehn Eigentumswohnungen einer Stadt aus demselben Generator wie der Markt, mit eigenem Seed und
 * ohne Spielstand. Gefragt ist nur, was ein Exposé hergibt: Passt die Miete zum Preis? Ob das Objekt sonst taugt, zeigt erst die
 * Prüfung. Darum nennt die Auflösung auch, was in keinem Exposé stand.
 */
import type { Angebot, MangelCode } from '../angebote/typen.ts';
import { neuesSpiel } from '../befehle/neuesSpiel.ts';
import { type Bp, bp } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import type { RegionStatisch, Welt } from '../welt/typen.ts';

const EINS = 10_000;

export interface ExposeBlatt {
  angebot: Pick<Angebot, 'id' | 'regionId' | 'preisCent' | 'expose'>;
  /** Preis geteilt durch Monatsmiete. */
  monatsmieten: number;
  renditeBp: Bp;
  jeM2Cent: number;
  /** Preis höchstens so viele Monatsmieten wie die Grenze der Runde. */
  lohnt: boolean;
  /** Was der Verkäufer nicht nennt. */
  verdeckt: readonly MangelCode[];
}

export interface ExposeRunde {
  region: RegionStatisch;
  /** Grenze in Monatsmieten: etwa die Mitte aller Wohnungen der Stadt, auf volle zehn abgerundet. */
  grenze: number;
  blaetter: readonly ExposeBlatt[];
}

const mitte = (x: readonly number[]) => [...x].sort((a, b) => a - b)[Math.floor(x.length / 2)] ?? 0;

function blatt(a: Angebot, grenze: number): ExposeBlatt {
  const miete = a.expose.istMieteCent;
  return {
    angebot: { id: a.id, regionId: a.regionId, preisCent: a.preisCent, expose: a.expose },
    monatsmieten: a.preisCent / miete,
    renditeBp: bp(Math.round((miete * 12 * EINS) / a.preisCent)),
    jeM2Cent: Math.round((a.preisCent * 100) / a.expose.flaecheM2x100),
    lohnt: a.preisCent <= grenze * miete,
    verdeckt: a.wahr.maengel.map((m) => m.code),
  };
}

/** Runde in einer Stadt; `null`, wenn dort zu wenige Angebote auf beiden Seiten der Grenze liegen. */
function rundeIn(seed: string, region: RegionStatisch, welt: Welt): ExposeRunde | null {
  const s = neuesSpiel({ profilId: 'S1', seed, welt: { ...welt, regionen: [region] } });
  const wohnungen = Object.keys(s.angebote)
    .sort()
    .flatMap((id) => s.angebote[id] ?? [])
    .filter((a) => a.objektart === 'ETW' && a.status === 'AKTIV' && a.expose.istMieteCent > 0);
  const grenze = Math.floor(mitte(wohnungen.map((a) => a.preisCent / a.expose.istMieteCent)) / 10) * 10;
  const z = strom(seed, 'OFFERS', 'exposerunde', region.id);
  const klar = wohnungen
    .map((a, i) => ({ b: blatt(a, grenze), wurf: z.zahl(i + 1) }))
    .filter(({ b }) => Math.abs(b.monatsmieten - grenze) * EINS >= grenze * pw('aufloesung.runde.abstandBp'))
    .sort((x, y) => x.wurf - y.wurf);
  const gut = z.ganz(pw('aufloesung.runde.gutMin'), pw('aufloesung.runde.gutMax'));
  const groesse = pw('aufloesung.runde.groesse');
  const gewaehlt = [
    ...klar.filter((x) => x.b.lohnt).slice(0, gut),
    ...klar.filter((x) => !x.b.lohnt).slice(0, groesse - gut),
  ];
  if (gewaehlt.length < groesse) return null;
  return { region, grenze, blaetter: gewaehlt.sort((x, y) => x.wurf - y.wurf).map((x) => x.b) };
}

export function exposeRunde(seed: string, welt: Welt): ExposeRunde {
  const z = strom(seed, 'OFFERS', 'exposerunde');
  const regionen = welt.regionen
    .map((r, i) => ({ r, wurf: z.zahl(i) }))
    .sort((x, y) => x.wurf - y.wurf)
    .map((x) => x.r);
  for (const r of regionen) {
    const runde = rundeIn(seed, r, welt);
    if (runde) return runde;
  }
  throw new RangeError('Keine Region hat genug Angebote für eine Übungsrunde');
}

/**
 * Was deine Fehler gemeinsam haben. `BILLIG_JE_M2`: Ein niedriger Quadratmeterpreis hat dich gelockt, obwohl die Miete nicht passt.
 * `TEUER_JE_M2`: Ein hoher Quadratmeterpreis hat dich abgeschreckt, obwohl sie passt.
 */
export type RundenMuster =
  | 'ALLES_RICHTIG'
  | 'BILLIG_JE_M2'
  | 'TEUER_JE_M2'
  | 'ZU_GROSSZUEGIG'
  | 'ZU_STRENG'
  | 'KEINS';

export interface RundenErgebnis {
  richtig: number;
  /** Angesehen, obwohl die Miete nicht passt. */
  umsonst: number;
  /** Weggelegt, obwohl die Miete passt. */
  verpasst: number;
  muster: RundenMuster;
}

/** Wertet eine Runde aus; `ansehen[i]` ist deine Entscheidung zu Blatt i. */
export function rundenErgebnis(runde: ExposeRunde, ansehen: readonly boolean[]): RundenErgebnis {
  const mitteM2 = mitte(runde.blaetter.map((b) => b.jeM2Cent));
  const umsonst = runde.blaetter.filter((b, i) => ansehen[i] && !b.lohnt);
  const verpasst = runde.blaetter.filter((b, i) => !ansehen[i] && b.lohnt);
  const gemeinsam = (liste: readonly ExposeBlatt[], f: (b: ExposeBlatt) => boolean) => {
    const n = liste.filter(f).length;
    return n >= 2 && n * 3 >= liste.length * 2 ? n : 0;
  };
  const billig = gemeinsam(umsonst, (b) => b.jeM2Cent < mitteM2);
  const teuer = gemeinsam(verpasst, (b) => b.jeM2Cent > mitteM2);
  const d = umsonst.length - verpasst.length;
  const muster: RundenMuster =
    umsonst.length + verpasst.length === 0
      ? 'ALLES_RICHTIG'
      : billig > 0 && billig >= teuer
        ? 'BILLIG_JE_M2'
        : teuer > 0
          ? 'TEUER_JE_M2'
          : d >= 2
            ? 'ZU_GROSSZUEGIG'
            : d <= -2
              ? 'ZU_STRENG'
              : 'KEINS';
  return {
    richtig: runde.blaetter.length - umsonst.length - verpasst.length,
    umsonst: umsonst.length,
    verpasst: verpasst.length,
    muster,
  };
}
