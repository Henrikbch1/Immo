/**
 * Lernziele (01 §11, 03 S-33, Z18 T3): eine Bedingung über den Zustand, den das Hauptbuch und die Befehle hinterlassen (INV-04).
 * Reine Informationsaktionen (Besichtigung, Unterlagen, Merken) erfüllen kein Lernziel; nur ein Sorgfaltsziel
 * (`PRUEFSCHRITTE`) zählt sie, und zwar nur, wenn sie vor einer Kaufentscheidung stattfanden. Der Kern liefert Codes und
 * Werte; Texte formuliert die Oberfläche.
 */
import type { Spielstand } from '../speichern/spielstand.ts';

export type LernzielBedingung =
  /** Haushaltsplan: du hast die monatliche Lebenshaltung selbst bestätigt oder geändert. */
  | { typ: 'LEBENSHALTUNG_GESETZT' }
  /** Kreditrahmen: mindestens ein Kreditantrag wurde gestellt und von der Bank beantwortet. */
  | { typ: 'KREDITANTRAG_BEANTWORTET' }
  /** Mindestens ein Objekt gehört dir (Übergabe erfolgt, Kaufpreis gebucht). */
  | { typ: 'OBJEKT_ERWORBEN'; min: number }
  /** Mindestens ein Darlehen ist ausgezahlt. */
  | { typ: 'DARLEHEN_AUSGEZAHLT' }
  /** Mindestens ein Mietvertrag läuft oder lief (nicht beendet). */
  | { typ: 'MIETVERTRAG_AKTIV' }
  /** Die Kaution eines laufenden Vertrags liegt auf dem Treuhandkonto (INV-24). */
  | { typ: 'KAUTION_HINTERLEGT' }
  /** Sorgfalt: vor dem Kaufangebot gab es Besichtigung und Unterlagenprüfung für dasselbe Angebot. */
  | { typ: 'PRUEFSCHRITTE_VOR_KAUF' }
  /** Z19: mindestens ein ausgezahltes Darlehen hat eine Zinsbindung von wenigstens `jahre` Jahren. */
  | { typ: 'ZINSBINDUNG_MIN'; jahre: number };

export interface Lernziel {
  id: string;
  bedingung: LernzielBedingung;
  /** Nur Sorgfaltsziele dürfen Prüfschritte zählen (Linter in `@immo/content`). */
  sorgfalt: boolean;
}

/** Begründung als Code und Werte (die Oberfläche formuliert den Satz). */
export interface Begruendung {
  code: string;
  werte: Record<string, number>;
}

export interface LernzielStand {
  id: string;
  erreicht: boolean;
  begruendung: Begruendung;
}

function auswerten(s: Spielstand, b: LernzielBedingung): { erreicht: boolean; begruendung: Begruendung } {
  switch (b.typ) {
    case 'LEBENSHALTUNG_GESETZT': {
      const ok = s.spieler.lebenshaltungGeschaetzt === false;
      return {
        erreicht: ok,
        begruendung: {
          code: ok ? 'LEBENSHALTUNG_BESTAETIGT' : 'LEBENSHALTUNG_OFFEN',
          werte: { lebenshaltungCent: s.spieler.lebenshaltungMonatCent },
        },
      };
    }
    case 'KREDITANTRAG_BEANTWORTET': {
      const antraege = Object.values(s.bank.antraege);
      // Beantwortet heißt: die Bank hat entschieden. Ein Antrag kann auch ohne Antwort ablaufen (Finanzierungsfrist vorbei).
      const beantwortet = antraege.filter((a) => a.entscheidung !== undefined);
      return {
        erreicht: beantwortet.length > 0,
        begruendung: {
          code: beantwortet.length > 0 ? 'ANTRAG_BEANTWORTET' : 'ANTRAG_OFFEN',
          werte: { gestellt: antraege.length, beantwortet: beantwortet.length },
        },
      };
    }
    case 'OBJEKT_ERWORBEN': {
      const n = Object.keys(s.objekte).length;
      return {
        erreicht: n >= b.min,
        begruendung: {
          code: n >= b.min ? 'OBJEKT_GEKAUFT' : 'OBJEKT_OFFEN',
          werte: { objekte: n, ziel: b.min },
        },
      };
    }
    case 'DARLEHEN_AUSGEZAHLT': {
      const n = Object.values(s.darlehen).filter((d) => d.status === 'AUSGEZAHLT').length;
      return {
        erreicht: n > 0,
        begruendung: { code: n > 0 ? 'DARLEHEN_LAEUFT' : 'DARLEHEN_OFFEN', werte: { darlehen: n } },
      };
    }
    case 'MIETVERTRAG_AKTIV': {
      const laufend = Object.values(s.mietvertraege).filter((m) => m.ende === undefined);
      return {
        erreicht: laufend.length > 0,
        begruendung: {
          code: laufend.length > 0 ? 'MIETVERTRAG_LAEUFT' : 'MIETVERTRAG_OFFEN',
          werte: { vertraege: laufend.length },
        },
      };
    }
    case 'KAUTION_HINTERLEGT': {
      const kaution = Object.entries(s.konten.treuhand).reduce(
        (a, [id, c]) => (s.mietvertraege[id]?.ende === undefined ? a + c : a),
        0,
      );
      return {
        erreicht: kaution > 0,
        begruendung: {
          code: kaution > 0 ? 'KAUTION_TREUHAND' : 'KAUTION_OFFEN',
          werte: { kautionCent: kaution },
        },
      };
    }
    case 'PRUEFSCHRITTE_VOR_KAUF': {
      const log = s.befehlslog;
      const dealAngebot = (dealId: string) => s.deals[dealId]?.angebotId;
      // Maßgeblich ist das erste Angebot für das Objekt, das du beurkundet hast; vor dem Kauf das zuletzt abgegebene.
      const angebote = log.filter((x) => x.typ === 'kaufangebot');
      const kauf =
        angebote.find((x) => s.deals[x.dealId]?.termine.beurkundet !== undefined) ?? angebote.at(-1);
      const angebotId = kauf && kauf.typ === 'kaufangebot' ? dealAngebot(kauf.dealId) : undefined;
      const vorher = kauf ? log.slice(0, log.indexOf(kauf)) : [];
      const besichtigt = vorher.some((x) => x.typ === 'besichtigungBuchen' && x.angebotId === angebotId);
      const unterlagen = vorher.some((x) => x.typ === 'unterlagenAnfordern' && x.angebotId === angebotId);
      const ok = besichtigt && unterlagen;
      return {
        erreicht: ok,
        begruendung: {
          code: ok ? 'GEPRUEFT_VOR_KAUF' : 'PRUEFUNG_OFFEN',
          werte: { besichtigt: besichtigt ? 1 : 0, unterlagen: unterlagen ? 1 : 0 },
        },
      };
    }
    case 'ZINSBINDUNG_MIN':
      return zinsbindungMin(s, b.jahre);
  }
}

function zinsbindungMin(s: Spielstand, jahre: number): { erreicht: boolean; begruendung: Begruendung } {
  const laufend = Object.values(s.darlehen).filter((d) => d.status !== 'ZUGESAGT');
  const laengste = laufend.reduce((a, d) => Math.max(a, d.bindungJahre ?? 0), 0);
  const ok = laengste >= jahre;
  return {
    erreicht: ok,
    begruendung: { code: ok ? 'ZINS_LANG_FEST' : 'ZINS_KURZ_FEST', werte: { laengste, ziel: jahre } },
  };
}

/** Stand der Lernziele; liest nur Zustand und Befehlslog, ändert nichts. */
export function lernzielStand(s: Spielstand, ziele: readonly Lernziel[]): readonly LernzielStand[] {
  return ziele.map((z) => ({ id: z.id, ...auswerten(s, z.bedingung) }));
}

/**
 * Das Kapitel ist abgeschlossen, wenn alle Lernziele erreicht sind oder das Szenario-Ende erreicht ist. Rein und damit
 * idempotent: ein erreichter Stand bleibt erreicht, solange die Bedingungen monoton sind (Objekte, Verträge und
 * Prüfschritte lassen sich nicht zurücknehmen); ein späterer Verlust ändert nichts am Debrief, den die Oberfläche beim
 * ersten Mal speichert.
 */
export function kapitelAbgeschlossen(s: Spielstand, ziele: readonly Lernziel[]): boolean {
  if (lernzielStand(s, ziele).every((z) => z.erreicht)) return true;
  const ende = s.meta.szenario?.endeMonat;
  return ende !== undefined && s.uhr.monat >= ende;
}
