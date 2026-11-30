/**
 * Spielzustand der App (Z5): ein kleiner Store für `useSyncExternalStore`. Der Rechenkern bleibt rein; hier
 * entstehen Seed (Zufall des Geräts) und Speichern (IndexedDB über `@immo/storage`). Nach jeder Änderung
 * wird der Autosave-Slot geschrieben; ein Fehler beim Speichern bleibt sichtbar, bis ein Speichern gelingt.
 */
import {
  anwenden,
  type BefehlDaten,
  befehl,
  type EigeneAngaben,
  type Fehler,
  type MonthIndex,
  neuesSpiel,
  type Spielstand,
  type StartprofilId,
  validieren,
  type WeiterErgebnis,
  type WeiterModus,
  weiter as weiterImKern,
} from '@immo/sim-core';
import type { LadeErgebnis, LadeGrund } from '@immo/storage';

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
  ladezustand: Ladezustand;
  /** Gesetzt bei `ladezustand === 'fehler'`. */
  ladefehler: Exclude<LadeGrund, 'KEIN_SPIEL'> | 'LESEN' | null;
  speicherstatus: Speicherstatus;
  /** Technische Meldung des letzten Speicherfehlers (für die Fehlerzeile). */
  speicherfehler: string | null;
  meldung: WeiterMeldung | null;
}

export interface Speicher {
  laden: () => Promise<LadeErgebnis>;
  speichern: (stand: Spielstand) => Promise<void>;
  loeschen: () => Promise<void>;
}

export interface SpielStore {
  get: () => SpielZustand;
  subscribe: (fn: () => void) => () => void;
  /** Liest den Autosave-Slot. Einmal beim App-Start. */
  initialisiere: () => Promise<void>;
  starte: (profilId: StartprofilId, eigeneAngaben?: EigeneAngaben) => Spielstand;
  weiter: (modus: WeiterModus) => WeiterErgebnis | null;
  /** Wendet einen Spielerbefehl an. Liefert den Fehler des Kerns, wenn er ungültig ist. */
  fuehreAus: (daten: BefehlDaten) => Fehler | null;
  loesche: () => Promise<void>;
  /** Wartet, bis alle angestoßenen Speichervorgänge durch sind (Tests, Seitenwechsel). */
  gespeichert: () => Promise<void>;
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
  ladezustand: 'laedt',
  ladefehler: null,
  speicherstatus: 'ruhe',
  speicherfehler: null,
  meldung: null,
};

export function erzeugeSpielStore(speicher: Speicher, seed: () => string = neuerSeed): SpielStore {
  let zustand: SpielZustand = ANFANG;
  const hoerer = new Set<() => void>();
  let kette: Promise<void> = Promise.resolve();
  let meldungNr = 0;

  function setze(teil: Partial<SpielZustand>) {
    zustand = { ...zustand, ...teil };
    for (const h of hoerer) h();
  }

  /** Speichern in Reihe: der zuletzt angestoßene Stand landet zuletzt in der Datenbank. */
  function autosave(stand: Spielstand) {
    setze({ speicherstatus: 'speichert' });
    kette = kette.then(async () => {
      try {
        await speicher.speichern(stand);
        if (zustand.stand === stand) setze({ speicherstatus: 'gespeichert', speicherfehler: null });
      } catch (e) {
        setze({ speicherstatus: 'fehler', speicherfehler: e instanceof Error ? e.message : String(e) });
      }
    });
  }

  function neuerStand(stand: Spielstand, teil: Partial<SpielZustand> = {}) {
    setze({ ...teil, stand, ladezustand: 'bereit', ladefehler: null });
    autosave(stand);
  }

  return {
    get: () => zustand,
    subscribe(fn) {
      hoerer.add(fn);
      return () => hoerer.delete(fn);
    },
    async initialisiere() {
      setze({ ladezustand: 'laedt' });
      let ergebnis: LadeErgebnis;
      try {
        ergebnis = await speicher.laden();
      } catch {
        setze({ ladezustand: 'fehler', ladefehler: 'LESEN' });
        return;
      }
      // Wurde in der Zwischenzeit schon ein Spiel gestartet, bleibt es.
      if (zustand.stand) return;
      if (ergebnis.ok) setze({ stand: ergebnis.stand, ladezustand: 'bereit', ladefehler: null });
      else if (ergebnis.grund === 'KEIN_SPIEL')
        setze({ stand: null, ladezustand: 'bereit', ladefehler: null });
      else setze({ stand: null, ladezustand: 'fehler', ladefehler: ergebnis.grund });
    },
    starte(profilId, eigeneAngaben) {
      const stand = neuesSpiel({
        profilId,
        seed: seed(),
        ...(eigeneAngaben ? { eigeneAngaben } : {}),
      });
      neuerStand(stand, { meldung: null });
      return stand;
    },
    weiter(modus) {
      const alt = zustand.stand;
      if (!alt) return null;
      const ergebnis = weiterImKern(alt, modus);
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
      else neuerStand(ergebnis.stand, { meldung });
      return ergebnis;
    },
    fuehreAus(daten) {
      const alt = zustand.stand;
      if (!alt) return { code: 'NACHRICHT_UNBEKANNT', params: {} };
      const b = befehl(alt, daten);
      const fehler = validieren(alt, b);
      if (fehler) return fehler;
      neuerStand(anwenden(alt, b));
      return null;
    },
    async loesche() {
      await kette;
      await speicher.loeschen();
      setze({
        stand: null,
        ladezustand: 'bereit',
        ladefehler: null,
        meldung: null,
        speicherstatus: 'ruhe',
        speicherfehler: null,
      });
    },
    gespeichert: () => kette,
    speichereErneut() {
      if (zustand.stand) autosave(zustand.stand);
    },
    meldungSchliessen() {
      setze({ meldung: null });
    },
  };
}
