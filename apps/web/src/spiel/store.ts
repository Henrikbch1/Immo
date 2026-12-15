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
import { weltDerApp } from './welt.ts';

export type Ladezustand = 'laedt' | 'bereit' | 'fehler';
export type Speicherstatus = 'ruhe' | 'speichert' | 'gespeichert' | 'fehler';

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
  /** Gesetzt bei `ladezustand === 'fehler'`. */
  ladefehler: Exclude<LadeGrund, 'KEIN_SPIEL'> | 'LESEN' | null;
  speicherstatus: Speicherstatus;
  /** Technische Meldung des letzten Speicherfehlers (für die Fehlerzeile). */
  speicherfehler: string | null;
  /** Technische Meldung, wenn das Löschen des Slots scheiterte; weg, sobald ein Speichern oder Löschen gelingt. */
  loeschfehler: string | null;
  meldung: WeiterMeldung | null;
}

export interface Speicher {
  laden: () => Promise<LadeErgebnis>;
  speichern: (
    stand: Spielstand,
    monatsanfang: Spielstand | null,
    keyframes: readonly Keyframe[],
    rueckblicke: readonly Rueckblick[],
  ) => Promise<void>;
  loeschen: () => Promise<void>;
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
    optionen?: { seed?: string; hilfestufe?: Hilfestufe },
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

const ANFANG: SpielZustand = {
  stand: null,
  monatsanfang: null,
  keyframes: [],
  rueckblicke: [],
  ladezustand: 'laedt',
  ladefehler: null,
  speicherstatus: 'ruhe',
  speicherfehler: null,
  loeschfehler: null,
  meldung: null,
};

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

  function setze(teil: Partial<SpielZustand>) {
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
    setze({ speicherstatus: 'speichert' });
    kette = kette.then(async () => {
      // Seit dem Anstoßen gelöscht: dieser Stand darf nicht mehr in den Slot.
      if (gen !== generation) return;
      try {
        await speicher.speichern(stand, monatsanfang, keyframes, rueckblicke);
        if (zustand.stand === stand)
          setze({ speicherstatus: 'gespeichert', speicherfehler: null, loeschfehler: null });
      } catch (e) {
        setze({ speicherstatus: 'fehler', speicherfehler: text(e) });
      }
    });
  }

  function neuerStand(stand: Spielstand, monatsanfang: Spielstand | null, teil: Partial<SpielZustand> = {}) {
    const keyframes = mitKeyframe(teil.keyframes ?? zustand.keyframes, stand);
    setze({ ...teil, stand, monatsanfang, keyframes, ladezustand: 'bereit', ladefehler: null });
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
      let ergebnis: LadeErgebnis;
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
      if (ergebnis.ok) {
        // Ohne gespeicherten Monatsanfang gibt es Undo nur, wenn in diesem Monat noch kein Befehl lief.
        const hatBefehle = ergebnis.stand.befehlslog.at(-1)?.monat === ergebnis.stand.uhr.monat;
        setze({
          stand: ergebnis.stand,
          monatsanfang: ergebnis.monatsanfang ?? (hatBefehle ? null : ergebnis.stand),
          keyframes: ergebnis.keyframes ?? [],
          rueckblicke: ergebnis.rueckblicke ?? [],
          ladezustand: 'bereit',
          ladefehler: null,
        });
      } else if (ergebnis.grund === 'KEIN_SPIEL')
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
        welt: weltDerApp(),
        ...(optionen?.hilfestufe ? { hilfestufe: optionen.hilfestufe } : {}),
        ...(eigeneAngaben ? { eigeneAngaben } : {}),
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
      });
      // Löschen als Glied der Kette: nach allen früher angestoßenen Speichervorgängen.
      const loeschen = kette.then(() => speicher.loeschen());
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
    speichereErneut() {
      if (zustand.stand)
        autosave(zustand.stand, zustand.monatsanfang, zustand.keyframes, zustand.rueckblicke);
    },
    meldungSchliessen() {
      setze({ meldung: null });
    },
  };
}
