/**
 * Start aus einem Szenario (02 §2.1, Z18 T1): `spielAusSzenario` macht aus einem geprüften Szenario ein normales Spiel.
 * Das freie Spiel ist der Spezialfall ohne Szenario (Startmonat Nov. 2026, keine Overrides) und bleibt hash-gleich.
 * Modus `MODELL` ist vollständig; `HISTORISCH` und `GEMISCHT` brauchen den Replay der Zeitreihen (ab Z19).
 */
import { type NeuesSpielEingabe, neuesSpiel, startMonat } from '../befehle/neuesSpiel.ts';
import { type MonthIndex, monthIndex } from '../kern/kalender.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { makroStart } from '../makro/logik.ts';
import { makroParameter } from '../makro/parameter.ts';
import { schockOverrides } from '../makro/schocks.ts';
import type { MakroOverride } from '../makro/typen.ts';
import { RULES_VERSION } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import type { Welt } from '../welt/typen.ts';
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

/** Wirft `SzenarioFehler`, wenn der Kern das Szenario noch nicht spielen kann. */
export function pruefeSzenario(sz: SzenarioDaten): void {
  if (sz.modus !== 'MODELL')
    throw new SzenarioFehler(
      'AB_Z19',
      `Szenario ${sz.id}: Modus ${sz.modus} (historischer Replay) kommt mit Z19.`,
    );
  if (monatAusText(sz.start) !== startMonat())
    throw new SzenarioFehler(
      'START',
      `Szenario ${sz.id}: gestartet wird nur im Spielstart (${sz.start} weicht ab).`,
    );
  if (sz.regeln.jahrgangStart !== jahrgangAktuell())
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
    bankProfil: sz.bank === 'AUTO' ? 'B' : sz.bank,
  };
}

export function spielAusSzenario(sz: SzenarioDaten, welt: Welt | undefined, seed: string): Spielstand {
  pruefeSzenario(sz);
  const s = neuesSpiel(eingabeAusSzenario(sz, welt, seed));
  const p = makroParameter();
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
  return {
    ...s,
    makro,
    meta: { ...s.meta, szenario: { id: sz.id, hash: szenarioHash(sz), endeMonat: monatAusText(sz.ende) } },
  };
}
