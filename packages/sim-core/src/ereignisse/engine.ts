/**
 * Ereignis-Engine (02 §1.5 A10, §2.15, Z11): synchronisiert Instanzen mit ihren Nachrichten, lässt Fristen ablaufen
 * (die Standardfolge ist immer definiert), verkettet Folgeereignisse und erzeugt neue Instanzen aus den Auslösern des
 * Katalogs. `ereignisse/` kennt `befehle/` nicht: die Standardfolge markiert die Instanz (`standardAusstehend`), das
 * Ausführen übernimmt `befehle/standardfolge.ts` (A11).
 */
import type { Draft } from 'immer';
import type { MonthIndex } from '../kern/kalender.ts';
import { plusMonate } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Nachricht, Spielstand } from '../speichern/spielstand.ts';
import { entscheidung } from '../vermietung/meldung.ts';
import type { Engine, SchrittKontext } from '../zeit/engine.ts';
import { feldLeser, kontextSchluessel, pruefeAusloeser } from './ausloeser.ts';
import { wertBedingung } from './bedingung.ts';
import type { KontextRefs } from './felder.ts';
import { optionVon } from './select.ts';
import type { ChronikEintrag, EreignisInstanz, EreignisKatalogEintrag } from './typen.ts';

const FERN = 1_000_000;

interface Arbeit {
  instanzen: Record<string, EreignisInstanz>;
  cooldowns: Record<string, MonthIndex>;
  chronik: ChronikEintrag[];
  nachrichten: Nachricht[];
}

/** Cooldown-Schlüssel: Eintrag und Kontext (Objekt, Schaden, Projekt, Police). */
function cooldownSchluessel(e: EreignisKatalogEintrag, refs: KontextRefs): string {
  return `${e.id}|${kontextSchluessel(refs)}`;
}

function sortiert(katalog: readonly EreignisKatalogEintrag[]): EreignisKatalogEintrag[] {
  return [...katalog].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

function instanzId(monat: MonthIndex, e: EreignisKatalogEintrag, refs: KontextRefs): string {
  return `EV-${monat}-${e.id}-${kontextSchluessel(refs)}`;
}

/** Erzeugt Instanz, Chronik und (außer bei externen Nachrichten) die Nachricht im Posteingang. */
function erzeuge(
  w: Arbeit,
  s: Spielstand,
  monat: MonthIndex,
  e: EreignisKatalogEintrag,
  refs: KontextRefs,
  params: Record<string, string | number>,
  vorhandeneNachricht?: Nachricht,
): void {
  const id = instanzId(monat, e, refs);
  const frist =
    vorhandeneNachricht?.frist ??
    (e.ausloeser.typ === 'EXTERN' ? (FERN as MonthIndex) : plusMonate(monat, 1 + e.frist.monate));
  const leser = feldLeser(s, refs, monat);
  const optionen = e.optionen.filter((o) => wertBedingung(o.bedingung, leser)).map((o) => o.id);
  let nachricht = vorhandeneNachricht;
  if (!nachricht) {
    nachricht = {
      ...entscheidung(
        'EREIGNIS',
        monat,
        id,
        { katalogId: e.id, instanzId: id, ...refs, ...params },
        optionen,
      ),
      stoppt: e.stoppt || e.frist.monate <= 1,
      frist,
    };
    w.nachrichten.push(nachricht);
  }
  w.instanzen[id] = {
    id,
    katalogId: e.id,
    kontextRefs: refs,
    erzeugtMonat: monat,
    fristMonat: frist,
    status: 'OFFEN',
    nachrichtId: nachricht.id,
    params,
  };
  w.cooldowns[cooldownSchluessel(e, refs)] = monat;
  w.chronik.push({
    monat,
    art: 'ERZEUGT',
    katalogId: e.id,
    instanzId: id,
    ...(refs.objektId ? { objektId: refs.objektId } : {}),
  });
}

/** Alle Instanzen, offen oder entschieden, gemeinsam mit den in diesem Lauf erzeugten. */
function alleInstanzen(s: Spielstand, w: Arbeit): EreignisInstanz[] {
  return Object.values({ ...s.ereignisse.instanzen, ...w.instanzen });
}

export function ereignisA10(ctx: SchrittKontext): void {
  const { s, monat } = ctx;
  const katalog = sortiert(ctx.welt?.ereignisse ?? []);
  if (katalog.length === 0 && Object.keys(s.ereignisse.instanzen).length === 0) return;
  const eintrag = (id: string) => katalog.find((e) => e.id === id);
  const w: Arbeit = { instanzen: {}, cooldowns: {}, chronik: [], nachrichten: [] };
  const aktuell = (i: EreignisInstanz): EreignisInstanz => w.instanzen[i.id] ?? i;
  const aendereInstanz = (i: EreignisInstanz, neu: Partial<EreignisInstanz>) => {
    w.instanzen[i.id] = { ...aktuell(i), ...neu };
  };

  // 1. Entschiedene Nachrichten übernehmen, Fristen ablaufen lassen, Ketten auslösen.
  for (const id of Object.keys(s.ereignisse.instanzen).sort()) {
    const i = s.ereignisse.instanzen[id] as EreignisInstanz;
    if (i.status !== 'OFFEN') continue;
    const e = eintrag(i.katalogId);
    const n = Object.hasOwn(s.posteingang, i.nachrichtId) ? s.posteingang[i.nachrichtId] : undefined;
    if (n && n.status === 'ENTSCHIEDEN') {
      aendereInstanz(i, {
        status: 'ENTSCHIEDEN',
        entschiedenMonat: monat,
        ...(n.gewaehlt ? { gewaehlt: n.gewaehlt } : {}),
      });
      w.chronik.push({
        monat,
        art: 'ENTSCHIEDEN',
        katalogId: i.katalogId,
        instanzId: i.id,
        ...(n.gewaehlt ? { optionId: n.gewaehlt } : {}),
        ...(i.kontextRefs.objektId ? { objektId: i.kontextRefs.objektId } : {}),
      });
      const kette = e && n.gewaehlt ? optionVon(e, n.gewaehlt)?.kette : undefined;
      const folge = kette ? eintrag(kette) : undefined;
      if (folge) erzeuge(w, s, monat, folge, i.kontextRefs, i.params);
      continue;
    }
    // Verfallene Nachricht (Automat aus Z7 bis Z10) oder Eintrag nicht mehr im Katalog: die Instanz schließen, sonst zählt
    // sie für immer gegen `events.maxOffen`.
    const verwaist = !e && katalog.length > 0;
    const externVerfallen = e?.ausloeser.typ === 'EXTERN' && (!n || n.status === 'VERFALLEN');
    if (verwaist || externVerfallen) {
      aendereInstanz(i, { status: 'VERFALLEN', entschiedenMonat: monat });
      w.chronik.push({
        monat,
        art: 'VERFALLEN',
        katalogId: i.katalogId,
        instanzId: i.id,
        ...(i.kontextRefs.objektId ? { objektId: i.kontextRefs.objektId } : {}),
      });
      if (n && n.status === 'OFFEN' && n.code === 'EREIGNIS')
        w.nachrichten.push({ ...n, status: 'VERFALLEN', stoppt: false });
      continue;
    }
    if (!e || e.ausloeser.typ === 'EXTERN' || monat < i.fristMonat) continue;
    // Fristablauf: Standardfolge (immer definiert). Die Nachricht gilt als entschieden, die Wirkung folgt in A11.
    const standard = optionVon(e, e.frist.standardOption);
    aendereInstanz(i, {
      status: 'STANDARD',
      gewaehlt: e.frist.standardOption,
      entschiedenMonat: monat,
      standardAusstehend: standard !== undefined && standard.befehl.typ !== 'keine',
    });
    w.chronik.push({
      monat,
      art: 'STANDARD',
      katalogId: i.katalogId,
      instanzId: i.id,
      optionId: e.frist.standardOption,
      ...(i.kontextRefs.objektId ? { objektId: i.kontextRefs.objektId } : {}),
    });
    if (n)
      w.nachrichten.push({
        ...n,
        gelesen: true,
        gewaehlt: e.frist.standardOption,
        status: 'ENTSCHIEDEN',
        stoppt: false,
      });
    const kette = standard?.kette;
    const folge = kette ? eintrag(kette) : undefined;
    if (folge) erzeuge(w, s, monat, folge, i.kontextRefs, i.params);
  }

  // 2. Externe Nachrichten (Automaten aus Z7 bis Z10) an den Katalog binden: Text, Optionen und Befehle kommen aus ihm.
  const verbunden = new Set(alleInstanzen(s, w).map((i) => i.nachrichtId));
  for (const nid of Object.keys(s.posteingang).sort()) {
    const n = s.posteingang[nid] as Nachricht;
    if (n.status !== 'OFFEN' || verbunden.has(n.id)) continue;
    const e = katalog.find((x) => x.ausloeser.typ === 'EXTERN' && x.ausloeser.codes?.includes(n.code));
    if (!e) continue;
    const refs: Record<string, string> = {};
    const params: Record<string, string | number> = {};
    for (const [k, v] of Object.entries(n.params)) {
      if (typeof v === 'string' && k.endsWith('Id')) refs[k] = v;
      else params[k] = v;
    }
    erzeuge(w, s, monat, e, refs, params, n);
  }

  // 3. Auslöser des Katalogs.
  // Nur offene Instanzen zählen. `frei` läuft je Eintrag und Kontext, die erledigten sammeln sich über Jahrzehnte an:
  // deshalb die Liste einmal bilden und nur nach einer Erzeugung erneuern.
  let offene: EreignisInstanz[] | null = null;
  const offeneInstanzen = (): EreignisInstanz[] => {
    offene ??= alleInstanzen(s, w).filter((i) => i.status === 'OFFEN');
    return offene;
  };
  const offenJeObjekt = (objektId: string | undefined): number =>
    offeneInstanzen().filter((i) => i.kontextRefs.objektId === objektId).length;
  const frei = (e: EreignisKatalogEintrag, refs: KontextRefs): boolean => {
    const letzte =
      w.cooldowns[cooldownSchluessel(e, refs)] ?? s.ereignisse.cooldowns[cooldownSchluessel(e, refs)];
    if (letzte !== undefined) {
      if (e.ausloeser.einmalig) return false;
      if (monat < plusMonate(letzte, e.ausloeser.cooldownMonate ?? pw('events.cooldown'))) return false;
    }
    const gleiche = offeneInstanzen().filter(
      (i) => i.katalogId === e.id && kontextSchluessel(i.kontextRefs) === kontextSchluessel(refs),
    ).length;
    if (gleiche >= (e.maxOffen ?? 1)) return false;
    return offenJeObjekt(refs.objektId) < pw('events.maxOffen');
  };
  const treffer = pruefeAusloeser(
    s,
    katalog,
    monat,
    (katalogId, schluessel) => ctx.rng('EVENTS', monat, katalogId, schluessel),
    pw('events.dichte.NORMAL'),
    frei,
  );
  for (const t of treffer) {
    // `frei` wurde vor der Erzeugung geprüft; die Reihenfolge der Treffer ist fest, daher prüft jede Erzeugung erneut.
    if (!frei(t.eintrag, t.refs)) continue;
    erzeuge(w, s, monat, t.eintrag, t.refs, {});
    offene = null;
  }

  if (Object.keys(w.instanzen).length === 0 && w.chronik.length === 0) return;
  ctx.aendere((d: Draft<Spielstand>) => {
    for (const [id, i] of Object.entries(w.instanzen))
      d.ereignisse.instanzen[id] = i as Draft<EreignisInstanz>;
    for (const [k, m] of Object.entries(w.cooldowns)) d.ereignisse.cooldowns[k] = m;
    d.ereignisse.chronik.push(...(w.chronik as Draft<ChronikEintrag>[]));
  });
  for (const n of w.nachrichten) ctx.melde(n);
}

export const ereignisEngine: Engine = {
  id: 'ereignisse',
  schritte: [{ id: 'A10', lauf: ereignisA10 }],
};
