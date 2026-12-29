/**
 * Spielzustand der App (Z5): ein kleiner Store für `useSyncExternalStore`. Der Rechenkern bleibt rein; hier
 * entstehen Seed (Zufall des Geräts) und Speichern (IndexedDB über `@immo/storage`). Nach jeder Änderung
 * wird der Autosave-Slot geschrieben; ein Fehler beim Speichern bleibt sichtbar, bis ein Speichern gelingt.
 * Solange der gespeicherte Stand geladen wird, startet kein neues Spiel (sonst überschriebe der Autosave ihn).
 * Speichern und Löschen laufen nacheinander in einer Kette; nach dem Löschen schreibt kein älterer Stand mehr.
 */
import {
  anlassJahresbeginn,
  anlassVorBefehl,
  anwenden,
  type BefehlDaten,
  befehl,
  checkpointZurueck,
  type EigeneAngaben,
  type Fehler,
  type Hilfestufe,
  istIronman,
  type Keyframe,
  type MonthIndex,
  mitCheckpoint,
  mitKeyframe,
  neuesSpiel,
  type Rueckblick,
  rueckblickAuf,
  rueckgaengig as rueckgaengigImKern,
  type Spielstand,
  type StartprofilId,
  type Vorschau,
  validieren,
  vorschau as vorschauImKern,
  type WeiterErgebnis,
  type WeiterModus,
  weiter as weiterImKern,
} from '@immo/sim-core';
import type { LadeErgebnis, LadeGrund } from '@immo/storage';
import { waehleWelt, weltDerApp, weltFuerNeuesSpiel } from './welt.ts';
import { ANFANG } from './zustand.ts';

export type Ladezustand = 'laedt' | 'bereit' | 'fehler';
/** `konflikt`: ein anderer Tab hat dazwischen gespeichert, dieser Stand ist nur im Speicher (B-04). */
export type Speicherstatus = 'ruhe' | 'speichert' | 'gespeichert' | 'fehler' | 'konflikt';

/** Ergebnis des letzten „Weiter“ für die Meldung in der Zeitleiste. */
export interface WeiterMeldung {
  /** Fortlaufend, damit gleiche Meldungen erneut angesagt werden. */
  nr: number;
  modus: WeiterModus['typ'];
  simulierteMonate: number;
  stoppGrund?: WeiterErgebnis['stoppGrund'];
  /** Erste offene Entscheidung nach dem Lauf (Grund des Stopps oder neu eingetroffen). */
  entscheidungId?: string;
  /** Spielmonat nach dem Lauf. */
  monat: MonthIndex;
  kontostandCent: number;
}

export interface SpielZustand {
  stand: Spielstand | null;
  /** Stand zu Beginn des laufenden Monats (Grundlage für Undo, 02 §1.10); `null`, wenn unbekannt. */
  monatsanfang: Spielstand | null;
  /** Jährliche Keyframes (Start und je zwölf Monate); liegen in der Datei, nicht im Spielstand. */
  keyframes: readonly Keyframe[];
  /** Rückblicke auf verworfene Läufe (Lernmodus, „Zurück zum Entscheidungspunkt“); liegen neben dem Spielstand. */
  rueckblicke: readonly Rueckblick[];
  ladezustand: Ladezustand;
  /** Gesetzt bei `ladezustand === 'fehler'`. PROGRAMM: Der Rechenkern selbst ließ sich nicht laden, der Stand ist unberührt. */
  ladefehler: Exclude<LadeGrund, 'KEIN_SPIEL'> | 'LESEN' | 'PROGRAMM' | null;
  speicherstatus: Speicherstatus;
  /** Technische Meldung des letzten Speicherfehlers (für die Fehlerzeile). */
  speicherfehler: string | null;
  /** Technische Meldung, wenn das Löschen des Slots scheiterte; weg, sobald ein Speichern oder Löschen gelingt. */
  loeschfehler: string | null;
  meldung: WeiterMeldung | null;
  /** Im Slot liegt ein Stand aus einem anderen Tab (Spielmonat dort); offen, bis du dich entschieden hast. */
  konflikt: { monat: MonthIndex } | null;
  /** Dieser Tab hat den neueren Stand aus einem anderen Tab übernommen (Spielmonat), bis zur nächsten Aktion. */
  uebernommen: MonthIndex | null;
  /** Wann du zuletzt gespielt hast (ISO), nur nach dem Laden und bis zu deiner ersten Handlung. */
  zuletztGespielt: string | null;
  /** Das Spiel dieses Tabs wurde in einem anderen Tab gelöscht; gilt bis zum nächsten Spiel. */
  anderswoGeloescht: boolean;
}

/** `revision` (falls der Speicher eine führt): Kennung des Stands im Slot, siehe `speichereSpiel` in `@immo/storage`. */
export interface Speicher {
  laden: () => Promise<LadeErgebnis & { revision?: string | null }>;
  speichern: (
    stand: Spielstand,
    monatsanfang: Spielstand | null,
    keyframes: readonly Keyframe[],
    rueckblicke: readonly Rueckblick[],
    pruefung?: { erwartet?: string | null; bewahreAls?: string },
  ) => Promise<unknown>;
  loeschen: () => Promise<void>;
  /** Revision im Slot, ohne den Stand zu lesen. Ohne diese Funktion gleicht der Store nicht mit anderen Tabs ab. */
  revision?: () => Promise<{ vorhanden: boolean; revision: string | null }>;
  /** Legt den Stand als eigenen Spielstand ab (Konflikt zwischen Tabs). */
  sichere?: (
    name: string,
    stand: Spielstand,
    monatsanfang: Spielstand | null,
    keyframes: readonly Keyframe[],
    rueckblicke: readonly Rueckblick[],
  ) => Promise<unknown>;
}

export interface SpielStore {
  get: () => SpielZustand;
  subscribe: (fn: () => void) => () => void;
  /** Liest den Autosave-Slot. Einmal beim App-Start. */
  initialisiere: () => Promise<void>;
  /** Startet ein neues Spiel. Liefert null (und ändert nichts), solange der gespeicherte Stand noch lädt. */
  starte: (
    profilId: StartprofilId,
    eigeneAngaben?: EigeneAngaben,
    optionen?: {
      seed?: string;
      hilfestufe?: Hilfestufe;
      /** Gehalt und Lebenshaltung entwickeln sich, im Alltag passiert etwas (Z29). Standard: ja. */
      leben?: boolean;
    },
  ) => Spielstand | null;
  weiter: (modus: WeiterModus) => WeiterErgebnis | null;
  /**
   * Lernmodus: springt zum Checkpoint mit der Nummer `nr` (Index unter den Checkpoints, alt zuerst). Der Stand ist danach
   * genau der damalige; was du danach getan hast, bleibt als Rückblick erhalten. Liefert false ohne Checkpoint.
   */
  zurueckZuCheckpoint: (nr: number) => boolean;
  /** Wendet einen Spielerbefehl an. Liefert den Fehler des Kerns, wenn er ungültig ist. */
  fuehreAus: (daten: BefehlDaten) => Fehler | null;
  /** Folgen eines Befehls, ohne ihn anzuwenden. `null` ohne Spiel. */
  vorschau: (daten: BefehlDaten) => Vorschau | null;
  /** Nimmt den letzten umkehrbaren Befehl dieses Monats zurück. Liefert false, wenn nichts zurückzunehmen ist. */
  rueckgaengig: () => boolean;
  /**
   * Verwirft das Spiel sofort im Speicher und löscht danach den Slot. Liefert false, wenn das Löschen
   * scheiterte; der Fehler steht dann in `loeschfehler`, ein neues Spiel ist trotzdem möglich.
   */
  loesche: () => Promise<boolean>;
  /** Wartet, bis alle angestoßenen Speichervorgänge durch sind (Tests, Seitenwechsel). */
  gespeichert: () => Promise<void>;
  /**
   * Ersetzt das laufende Spiel durch einen geladenen oder importierten Stand (Spielstände S-03). Der Stand wird sofort
   * als Autosave gesichert; `monatsanfang` hält Undo im laufenden Monat offen. Liefert false, solange noch geladen wird.
   */
  ersetzeSpiel: (
    stand: Spielstand,
    monatsanfang: Spielstand | null,
    keyframes: readonly Keyframe[],
    rueckblicke?: readonly Rueckblick[],
  ) => boolean;
  /**
   * Gleicht mit dem Slot ab: Hat ein anderer Tab weitergespielt und dieser hier nichts Ungesichertes, übernimmt er den
   * Stand. Gedacht für die Nachricht des anderen Tabs und für die Rückkehr in diesen.
   */
  gleicheTabsAb: () => Promise<void>;
  /**
   * Entscheidung bei `konflikt`. ANDERER: dieser Stand wird unter `name` abgelegt, dann gilt der gespeicherte. DIESER: der
   * gespeicherte wird unter `name` abgelegt, dann gilt dieser. Es geht kein Stand verloren.
   */
  loeseKonflikt: (wahl: 'ANDERER' | 'DIESER', name: string) => Promise<void>;
  /** Nach einem Speicherfehler erneut versuchen. */
  speichereErneut: () => void;
  meldungSchliessen: () => void;
}

/** 128 Bit aus dem Zufallsgenerator des Geräts als 32 Hex-Zeichen. */
export function neuerSeed(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
}

function text(e: unknown): string {
  return e instanceof Error ? e.message : String(e);
}

export function erzeugeSpielStore(speicher: Speicher, seed: () => string = neuerSeed): SpielStore {
  let zustand: SpielZustand = ANFANG;
  const hoerer = new Set<() => void>();
  let kette: Promise<void> = Promise.resolve();
  let meldungNr = 0;
  /** Zählt Löschvorgänge: Autosaves und Ladeergebnisse aus einer früheren Generation verfallen. */
  let generation = 0;
  /** Revision des Slots, auf der dieser Tab aufbaut; `undefined`: unbekannt, dann wird nicht geprüft. */
  let revision: string | null | undefined;
  let abgleichLaeuft = false;
  /** Zählt angestoßene Autosaves: Wartet schon ein neuerer, wird der ältere übersprungen (P-01). */
  let autosaveNr = 0;

  function setze(teil: Partial<SpielZustand>) {
    // Vor den Zuhörern: Sie rechnen mit `weltDerApp()` schon auf dem neuen Stand.
    if (teil.stand !== undefined) waehleWelt(teil.stand);
    zustand = { ...zustand, ...teil };
    for (const h of hoerer) h();
  }

  /** Speichern in Reihe: der zuletzt angestoßene Stand landet zuletzt in der Datenbank. */
  function autosave(
    stand: Spielstand,
    monatsanfang: Spielstand | null,
    keyframes: readonly Keyframe[],
    rueckblicke: readonly Rueckblick[],
  ) {
    const gen = generation;
    autosaveNr += 1;
    const nr = autosaveNr;
    setze({ speicherstatus: 'speichert' });
    kette = kette.then(async () => {
      // Seit dem Anstoßen gelöscht: dieser Stand darf nicht mehr in den Slot.
      if (gen !== generation) return;
      // Der neuere Stand enthält diesen und folgt sofort; ihn zuerst zu schreiben, hielte nur auf.
      if (nr !== autosaveNr) return;
      try {
        const neu = await speicher.speichern(
          stand,
          monatsanfang,
          keyframes,
          rueckblicke,
          revision === undefined ? undefined : { erwartet: revision },
        );
        if (typeof neu === 'string') revision = neu;
        if (zustand.stand === stand)
          setze({ speicherstatus: 'gespeichert', speicherfehler: null, loeschfehler: null });
      } catch (e) {
        if (e instanceof Error && e.name === 'KonfliktFehler')
          setze({
            speicherstatus: 'konflikt',
            konflikt: { monat: (e as Error & { gespeichertMonat: MonthIndex }).gespeichertMonat },
          });
        else setze({ speicherstatus: 'fehler', speicherfehler: text(e) });
      }
    });
  }

  /** Kein Spiel mehr in diesem Tab. Früher angestoßene Speichervorgänge schreiben danach nicht mehr. */
  function leere(teil: Partial<SpielZustand> = {}) {
    generation += 1;
    setze({
      stand: null,
      monatsanfang: null,
      keyframes: [],
      rueckblicke: [],
      ladezustand: 'bereit',
      ladefehler: null,
      meldung: null,
      speicherstatus: 'ruhe',
      speicherfehler: null,
      loeschfehler: null,
      konflikt: null,
      uebernommen: null,
      zuletztGespielt: null,
      anderswoGeloescht: false,
      ...teil,
    });
  }

  /** Setzt einen geladenen Stand als laufendes Spiel. */
  function zeigeGeladenen(geladen: Extract<LadeErgebnis, { ok: true }>, teil: Partial<SpielZustand> = {}) {
    // Ohne gespeicherten Monatsanfang gibt es Undo nur, wenn in diesem Monat noch kein Befehl lief.
    const hatBefehle = geladen.stand.befehlslog.at(-1)?.monat === geladen.stand.uhr.monat;
    setze({
      stand: geladen.stand,
      monatsanfang: geladen.monatsanfang ?? (hatBefehle ? null : geladen.stand),
      keyframes: geladen.keyframes ?? [],
      rueckblicke: geladen.rueckblicke ?? [],
      ladezustand: 'bereit',
      ladefehler: null,
      zuletztGespielt: null,
      anderswoGeloescht: false,
      ...teil,
    });
  }

  function neuerStand(stand: Spielstand, monatsanfang: Spielstand | null, teil: Partial<SpielZustand> = {}) {
    const keyframes = mitKeyframe(teil.keyframes ?? zustand.keyframes, stand);
    setze({
      uebernommen: null,
      zuletztGespielt: null,
      anderswoGeloescht: false,
      ...teil,
      stand,
      monatsanfang,
      keyframes,
      ladezustand: 'bereit',
      ladefehler: null,
    });
    autosave(stand, monatsanfang, keyframes, teil.rueckblicke ?? zustand.rueckblicke);
  }

  return {
    get: () => zustand,
    subscribe(fn) {
      hoerer.add(fn);
      return () => hoerer.delete(fn);
    },
    async initialisiere() {
      const gen = generation;
      setze({ ladezustand: 'laedt' });
      let ergebnis: Awaited<ReturnType<Speicher['laden']>>;
      try {
        ergebnis = await speicher.laden();
      } catch {
        // Hat ein anderer Ladevorgang schon ein Spiel geliefert (oder wurde gelöscht), bleibt es dabei.
        if (zustand.stand || gen !== generation) return;
        setze({ ladezustand: 'fehler', ladefehler: 'LESEN' });
        return;
      }
      // Liegt schon ein Spiel vor oder wurde inzwischen gelöscht, bleibt es dabei.
      if (zustand.stand || gen !== generation) return;
      revision = ergebnis.revision;
      if (ergebnis.ok) zeigeGeladenen(ergebnis, { zuletztGespielt: ergebnis.gespeichertAm ?? null });
      else if (ergebnis.grund === 'KEIN_SPIEL')
        setze({
          stand: null,
          monatsanfang: null,
          keyframes: [],
          rueckblicke: [],
          ladezustand: 'bereit',
          ladefehler: null,
        });
      else
        setze({
          stand: null,
          monatsanfang: null,
          keyframes: [],
          rueckblicke: [],
          ladezustand: 'fehler',
          ladefehler: ergebnis.grund,
        });
    },
    starte(profilId, eigeneAngaben, optionen) {
      if (zustand.ladezustand === 'laedt') return null;
      const stand = neuesSpiel({
        profilId,
        seed: optionen?.seed ?? seed(),
        welt: weltFuerNeuesSpiel(),
        ...(optionen?.hilfestufe ? { hilfestufe: optionen.hilfestufe } : {}),
        ...(eigeneAngaben ? { eigeneAngaben } : {}),
        leben: optionen?.leben ?? true,
      });
      neuerStand(stand, stand, { meldung: null, keyframes: [], rueckblicke: [] });
      return stand;
    },
    weiter(modus) {
      const alt = zustand.stand;
      if (!alt) return null;
      // Jeder Monatsschritt kann einen jährlichen Keyframe fällig machen, nicht nur der letzte (A15).
      let keyframes = zustand.keyframes;
      const ergebnis = weiterImKern(alt, modus, weltDerApp(), (s) => {
        keyframes = mitKeyframe(keyframes, s);
        // Lernmodus: zu Jahresbeginn ein Checkpoint (O-08).
        const jahr = anlassJahresbeginn(s, keyframes);
        if (jahr) keyframes = mitCheckpoint(keyframes, s, jahr);
      });
      const offen = Object.values(ergebnis.stand.posteingang)
        .filter((n) => n.stoppt && n.status === 'OFFEN')
        .sort((a, b) => a.monat - b.monat || (a.id < b.id ? -1 : 1));
      meldungNr += 1;
      const meldung: WeiterMeldung = {
        nr: meldungNr,
        modus: modus.typ,
        simulierteMonate: ergebnis.simulierteMonate,
        monat: ergebnis.stand.uhr.monat,
        kontostandCent: ergebnis.stand.konten.giroCent,
        ...(ergebnis.stoppGrund ? { stoppGrund: ergebnis.stoppGrund } : {}),
        ...(offen[0] ? { entscheidungId: offen[0].id } : {}),
      };
      if (ergebnis.stand === alt) setze({ meldung });
      else neuerStand(ergebnis.stand, ergebnis.stand, { meldung, keyframes });
      return ergebnis;
    },
    fuehreAus(daten) {
      const alt = zustand.stand;
      if (!alt) return { code: 'NACHRICHT_UNBEKANNT', params: {} };
      const b = befehl(alt, daten);
      const welt = weltDerApp();
      const fehler = validieren(alt, b, welt);
      if (fehler) return fehler;
      // Lernmodus: vor jeder unumkehrbaren Entscheidung ein Checkpoint auf dem Stand davor (O-05, O-08).
      const anlass = anlassVorBefehl(alt, b);
      neuerStand(anwenden(alt, b, welt), zustand.monatsanfang, {
        ...(anlass ? { keyframes: mitCheckpoint(zustand.keyframes, alt, anlass) } : {}),
      });
      return null;
    },
    vorschau(daten) {
      const s = zustand.stand;
      return s ? vorschauImKern(s, daten, weltDerApp()) : null;
    },
    rueckgaengig() {
      const { stand, monatsanfang } = zustand;
      if (!stand || !monatsanfang) return false;
      const neu = rueckgaengigImKern(monatsanfang, stand, weltDerApp());
      if ('fehler' in neu) return false;
      neuerStand(neu, monatsanfang);
      return true;
    },
    zurueckZuCheckpoint(nr) {
      const alt = zustand.stand;
      // Ironman (Z21): keine Rückkehr zu Checkpoints, auch nicht über einen alten Link.
      if (!alt || istIronman(alt)) return false;
      const z = checkpointZurueck(zustand.keyframes, nr);
      if (!z) return false;
      // Der Stand ist exakt der damalige (gleicher Hash); der verworfene Lauf bleibt als Rückblick (Tagebuch und Analyse).
      neuerStand(z.stand, z.stand, {
        keyframes: z.keyframes,
        rueckblicke: [...zustand.rueckblicke, rueckblickAuf(alt, z.ziel)],
        meldung: null,
      });
      return true;
    },
    async loesche() {
      // Erst im Speicher verwerfen (vor jedem await), damit kein Weiter mehr auf dem alten Stand läuft.
      leere();
      // Löschen als Glied der Kette: nach allen früher angestoßenen Speichervorgängen.
      const loeschen = kette.then(async () => {
        await speicher.loeschen();
        if (revision !== undefined) revision = null;
      });
      kette = loeschen.then(
        () => {},
        () => {},
      );
      try {
        await loeschen;
        return true;
      } catch (e) {
        setze({ loeschfehler: text(e) });
        return false;
      }
    },
    gespeichert: () => kette,
    ersetzeSpiel(stand, monatsanfang, keyframes, rueckblicke = []) {
      if (zustand.ladezustand === 'laedt') return false;
      neuerStand(stand, monatsanfang, { meldung: null, keyframes, rueckblicke });
      return true;
    },
    gleicheTabsAb() {
      if (!speicher.revision || abgleichLaeuft) return kette;
      abgleichLaeuft = true;
      kette = kette.then(async () => {
        try {
          const { stand: vorher, ladezustand, speicherstatus } = zustand;
          const gen = generation;
          // Ungesichertes in diesem Tab bleibt; ein noch wartendes Speichern meldet den Konflikt selbst.
          const gesichert = speicherstatus === 'ruhe' || speicherstatus === 'gespeichert';
          if (ladezustand !== 'bereit' || !gesichert) return;
          const ist = await speicher.revision?.();
          if (!ist || (ist.vorhanden && ist.revision === revision)) return;
          if (!ist.vorhanden) {
            // Im anderen Tab gelöscht. Bliebe der Stand hier stehen, legte der nächste Zug das Spiel wieder an.
            if (typeof revision !== 'string' || !vorher || zustand.stand !== vorher) return;
            leere({ anderswoGeloescht: true });
            revision = null;
            return;
          }
          const r = await speicher.laden();
          // Inzwischen gehandelt: dieses Speichern baut auf der alten Revision auf und meldet den Konflikt selbst.
          if (!r.ok || zustand.stand !== vorher || gen !== generation) return;
          revision = r.revision;
          zeigeGeladenen(r, {
            meldung: null,
            speicherstatus: 'ruhe',
            uebernommen: vorher ? r.stand.uhr.monat : null,
          });
        } catch {
          // Der Abgleich ist nur Komfort: Beim nächsten Speichern prüft die Revision ohnehin.
        } finally {
          abgleichLaeuft = false;
        }
      });
      return kette;
    },
    loeseKonflikt(wahl, name) {
      const beiWahl = zustand.stand;
      kette = kette.then(async () => {
        const { stand, monatsanfang, keyframes, rueckblicke, konflikt } = zustand;
        if (!stand || !konflikt) return;
        // Seit der Wahl gehandelt: Der neue Zug steht schon zum Speichern an. Mit der Revision des anderen Tabs überschriebe
        // er dessen Stand; so meldet er den Konflikt erneut, und du entscheidest mit dem neuen Stand.
        const gehandelt = () => zustand.stand !== beiWahl;
        if (wahl === 'ANDERER' && gehandelt()) return;
        try {
          if (wahl === 'DIESER') {
            const neu = await speicher.speichern(stand, monatsanfang, keyframes, rueckblicke, {
              erwartet: revision ?? null,
              bewahreAls: name,
            });
            if (typeof neu === 'string') revision = neu;
            setze({ konflikt: null, speicherstatus: 'gespeichert', speicherfehler: null });
            return;
          }
          await speicher.sichere?.(name, stand, monatsanfang, keyframes, rueckblicke);
          const r = await speicher.laden();
          if (!r.ok) throw new Error(`Der gespeicherte Stand ließ sich nicht laden (${r.grund}).`);
          if (gehandelt()) return;
          revision = r.revision;
          zeigeGeladenen(r, {
            meldung: null,
            konflikt: null,
            speicherstatus: 'ruhe',
            speicherfehler: null,
          });
        } catch (e) {
          setze({ speicherfehler: text(e) });
        }
      });
      return kette;
    },
    speichereErneut() {
      if (zustand.stand)
        autosave(zustand.stand, zustand.monatsanfang, zustand.keyframes, zustand.rueckblicke);
    },
    meldungSchliessen() {
      setze({ meldung: null });
    },
  };
}
