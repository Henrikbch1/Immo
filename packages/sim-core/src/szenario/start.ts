/**
 * Start aus einem Szenario (02 §2.1, Z18 T1, Z19): `spielAusSzenario` macht aus einem geprüften Szenario ein normales Spiel.
 * Das freie Spiel ist der Spezialfall ohne Szenario (Startmonat Nov. 2026, keine Overrides) und bleibt hash-gleich.
 * `MODELL` startet im Spielstart. `HISTORISCH` und `GEMISCHT` starten im Startmonat der Datei und brauchen die Marktreihen
 * der Welt (Replay bis zum Ende bzw. bis `replayBis`) und einen Rechtsjahrgang für jeden Bereich (oder erklärten Ersatz).
 */
import { type NeuesSpielEingabe, neuesSpiel } from '../befehle/neuesSpiel.ts';
import { jahrVon, type MonthIndex, monatVon, monthIndex } from '../kern/kalender.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { makroStart } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import { type MakroReihen, reihenSchluessel, replayLuecken, replayZustand } from '../makro/replay.ts';
import { schockOverrides } from '../makro/schocks.ts';
import type { MakroOverride } from '../makro/typen.ts';
import { pw, RULES_VERSION } from '../parameter/parameter.ts';
import { startMonat } from '../parameter/spielstart.ts';
import { jahrgangLuecken, jahrgangVon } from '../regeln/jahrgang.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import { nachrichtenId } from '../spieler/engine.ts';
import type { Welt } from '../welt/typen.ts';
import { marktlageParams } from './engine.ts';
import { type SzenarioDaten, SzenarioFehler } from './typen.ts';

/** JJJJ-MM als Monatsindex. */
export function monatAusText(text: string): MonthIndex {
  const m = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(text);
  if (!m) throw new RangeError(`Monat „${text}“ ist nicht JJJJ-MM`);
  return monthIndex(Number(m[1]), Number(m[2]));
}

/** Prüfsumme der Szenario-Datei: ändert sich bei jeder Änderung der Datei (INV-23). */
export function szenarioHash(sz: SzenarioDaten): string {
  return pruefsumme(sz);
}

function jahrgangAktuell(): string {
  // 'de-2026.1' -> 'DE-2026'
  return `DE-${RULES_VERSION.slice(3, 7)}`;
}

function historisch(sz: SzenarioDaten): boolean {
  return sz.modus !== 'MODELL';
}

/** Letzter Monat aus den Reihen: GEMISCHT bis `replayBis`, HISTORISCH bis zum Ende. */
export function replayBisMonat(sz: SzenarioDaten): MonthIndex | undefined {
  if (!historisch(sz)) return undefined;
  return monatAusText(sz.modus === 'GEMISCHT' ? (sz.makro.replayBis ?? sz.ende) : sz.ende);
}

const REIHEN_NAMEN: Record<string, string> = {
  bauzins10: 'Bauzins (Zinsbindung über 10 Jahre)',
  vpi: 'Verbraucherpreisindex',
  miete: 'Mietindex',
  preis: 'Häuserpreisindex',
};

function monatText(m: MonthIndex): string {
  const monat = monatVon(m);
  return `${monat < 10 ? '0' : ''}${monat}/${jahrVon(m)}`;
}

/**
 * Wirft `SzenarioFehler`, wenn der Kern das Szenario nicht spielen kann; `details` nennt jede Lücke mit Grund.
 * `reihen` sind die Marktreihen der Welt (nur für HISTORISCH und GEMISCHT nötig).
 */
export function pruefeSzenario(sz: SzenarioDaten, reihen?: MakroReihen | null): void {
  const start = monatAusText(sz.start);
  if (!historisch(sz) && start !== startMonat())
    throw new SzenarioFehler(
      'START',
      `Szenario ${sz.id}: gestartet wird nur im Spielstart (${sz.start} weicht ab).`,
    );
  if (historisch(sz)) {
    const bis = replayBisMonat(sz) as MonthIndex;
    const luecken = replayLuecken(reihen, start, bis);
    if (luecken.length > 0)
      throw new SzenarioFehler(
        'DATEN',
        `Szenario ${sz.id}: Marktreihen fehlen.`,
        luecken.map((l) =>
          l.ab === null
            ? `${REIHEN_NAMEN[l.reihe]}: keine Reihe im Datenpaket`
            : `${REIHEN_NAMEN[l.reihe]}: kein Wert ab ${monatText(l.ab)}`,
        ),
      );
    if (sz.regeln.jahrgangStart !== jahrgangVon(start))
      throw new SzenarioFehler(
        'REGELSTAND',
        `Szenario ${sz.id}: Rechtsjahrgang ${sz.regeln.jahrgangStart} passt nicht zum Start ${sz.start}.`,
      );
    const fehlt = jahrgangLuecken(start, sz.regeln.ersatz ?? []);
    if (fehlt.length > 0)
      throw new SzenarioFehler(
        'REGELSTAND',
        `Szenario ${sz.id}: Rechtsstand zum Start ${sz.start} fehlt.`,
        fehlt.map((f) => `${f.text}: erst ab ${monatText(f.abgedecktAb)}`),
      );
  } else if (sz.regeln.jahrgangStart !== jahrgangAktuell())
    throw new SzenarioFehler(
      'REGELSTAND',
      `Szenario ${sz.id}: Rechtsstand ${sz.regeln.jahrgangStart} ist nicht verfügbar.`,
    );
  if (sz.ereignisse.dichte !== 'NORMAL' || sz.ereignisse.filter.length > 0)
    throw new SzenarioFehler(
      'EREIGNISSE',
      `Szenario ${sz.id}: Filter und Dichte der Ereignisse sind nicht steuerbar.`,
    );
}

/** Bankprofil eines Szenarios: AUTO nach Startjahr (`bank.profil.auto.wechselJahr`), sonst das genannte. */
export function bankProfilFuer(sz: SzenarioDaten): 'A' | 'B' {
  if (sz.bank !== 'AUTO') return sz.bank;
  if (!historisch(sz)) return 'B';
  return jahrVon(monatAusText(sz.start)) < pw('bank.profil.auto.wechselJahr') ? 'A' : 'B';
}

/** Eingabe für `neuesSpiel` aus dem Szenario (Seed: `seedFix` oder Spiel-Seed). */
export function eingabeAusSzenario(
  sz: SzenarioDaten,
  welt: Welt | undefined,
  seed: string,
): NeuesSpielEingabe {
  return {
    profilId: sz.startprofil,
    seed: sz.seedFix ?? seed,
    ...(welt ? { welt } : {}),
    ...(sz.hilfestufe ? { hilfestufe: sz.hilfestufe } : {}),
    bankProfil: bankProfilFuer(sz),
  };
}

/** Phase eines Politik-Ereignisses aus `@immo/data` (Monat als JJJJ-MM). */
export interface PolitikPhaseDaten {
  id: string;
  phase: string;
  monat: string;
}

/**
 * Spiel aus dem Szenario. `politik` sind die Phasen der Ereignisse, die das Szenario in `regeln.politik` nennt (die Web-
 * Schicht löst sie aus `@immo/data` auf); Phasen außerhalb des Szenariozeitraums fallen weg.
 */
export function spielAusSzenario(
  sz: SzenarioDaten,
  welt: Welt | undefined,
  seed: string,
  politik: readonly PolitikPhaseDaten[] = [],
): Spielstand {
  pruefeSzenario(sz, welt?.marktreihen);
  const p = makroParameter();
  const replayBis = replayBisMonat(sz);
  const reihen = welt?.marktreihen;
  const start = monatAusText(sz.start);
  const historischerStart =
    replayBis !== undefined && reihen
      ? { startMonat: start, makro: replayZustand(reihen, start, start, p) }
      : {};
  const s = neuesSpiel({ ...eingabeAusSzenario(sz, welt, seed), ...historischerStart });
  const overrides: MakroOverride[] = [
    ...sz.makro.overrides.map((o) => ({ ...o, ab: monatAusText(o.ab) })),
    ...sz.makro.schocks.flatMap((k) =>
      schockOverrides(k.typ, monatAusText(k.ab), p.regime.schock, k.staerkeBp),
    ),
  ];
  const makro = {
    ...(s.makro ?? makroStart(p)),
    ...(sz.makro.regimeStart ? { regime: sz.makro.regimeStart } : {}),
    ...(overrides.length > 0 ? { overrides: [...(s.makro?.overrides ?? []), ...overrides] } : {}),
  };
  const ende = monatAusText(sz.ende);
  const phasen = politik
    .filter((ph) => sz.regeln.politik.includes(ph.id))
    .map((ph) => ({ id: ph.id, phase: ph.phase, monat: monatAusText(ph.monat) }))
    .filter((ph) => ph.monat > s.uhr.monat && ph.monat <= ende)
    .sort((a, b) => a.monat - b.monat || (a.id < b.id ? -1 : 1));
  const marktlage: Nachricht | null =
    replayBis !== undefined && reihen
      ? {
          id: nachrichtenId('MARKTLAGE', s.uhr.monat),
          code: 'MARKTLAGE',
          monat: s.uhr.monat,
          params: marktlageParams(reihen, s.uhr.monat),
          gelesen: false,
          stoppt: false,
          status: 'INFO',
        }
      : null;
  return {
    ...s,
    makro,
    meta: {
      ...s.meta,
      szenario: {
        id: sz.id,
        hash: szenarioHash(sz),
        endeMonat: monatAusText(sz.ende),
        ...(replayBis !== undefined && reihen
          ? { replayBis, reihenHash: pruefsumme(reihenSchluessel(reihen)) }
          : {}),
        ...(phasen.length > 0 ? { politik: phasen } : {}),
      },
    },
    posteingang: marktlage ? { ...s.posteingang, [marktlage.id]: marktlage } : s.posteingang,
  };
}
