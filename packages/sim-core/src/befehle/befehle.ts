/**
 * Spielerbefehle (02 §1.4): Befehle wirken zwischen Monatsabschlüssen. `validieren` prüft ohne Anwendung,
 * `anwenden` liefert einen neuen Spielstand und schreibt den Befehl ins Log.
 */
import { beauftrage, pruefFehler } from '../akquise/aufdeckung.ts';
import { entmerke, merke, merkFehler, setzeNotiz } from '../akquise/merkliste.ts';
import type { PruefArt } from '../akquise/typen.ts';
import { anteil, bp, cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Hilfestufe, Nachricht, Spielstand } from '../speichern/spielstand.ts';

interface BefehlBasis {
  /** Deterministisch aus Monat und Befehlsnummer: `${monat}-${befehlNr}`. */
  id: string;
  monat: MonthIndex;
}

export type Befehl =
  | (BefehlBasis & { typ: 'nachrichtLesen'; nachrichtId: string })
  | (BefehlBasis & { typ: 'ereignisEntscheiden'; nachrichtId: string; optionId: string })
  | (BefehlBasis & { typ: 'lebenshaltungAnpassen'; neuCent: number })
  /** Besichtigung eines aktiven Angebots (02 §2.4): Kosten sofort, Ergebnis nach `acq.dauer.besichtigung`. */
  | (BefehlBasis & { typ: 'besichtigungBuchen'; angebotId: string })
  /** Unterlagen anfordern (Mietverträge, Aufmaß, Nachweise, WEG-Protokolle, Grundbuch): Kosten sofort, 1 bis 2 Monate. */
  | (BefehlBasis & { typ: 'unterlagenAnfordern'; angebotId: string })
  /** Hilfestufe der Oberfläche (03 §0.5): 1 Lernmodus, 2 Standard, 3 Profi. Wirkt nur auf Hinweise, nicht auf Fachwerte. */
  | (BefehlBasis & { typ: 'hilfestufeSetzen'; stufe: Hilfestufe })
  /** Merkliste (03 S-16, Z7): Angebot mit Stern vormerken, Stern entfernen, Notiz setzen (leer löscht sie). */
  | (BefehlBasis & { typ: 'merken'; angebotId: string })
  | (BefehlBasis & { typ: 'entmerken'; angebotId: string })
  | (BefehlBasis & { typ: 'merkNotiz'; angebotId: string; text: string });

export type BefehlTyp = Befehl['typ'];

/** Befehl ohne `id` und `monat` (die setzt `befehl()`). */
export type BefehlDaten = Befehl extends infer B
  ? B extends Befehl
    ? Omit<B, 'id' | 'monat'>
    : never
  : never;

export type FehlerCode =
  | 'MONAT_FALSCH'
  | 'ID_FALSCH'
  | 'NACHRICHT_UNBEKANNT'
  | 'NICHT_OFFEN'
  | 'OPTION_UNBEKANNT'
  | 'BETRAG_UNGUELTIG'
  | 'BETRAG_ZU_HOCH'
  | 'ANGEBOT_UNBEKANNT'
  | 'ANGEBOT_NICHT_AKTIV'
  | 'PRUEFUNG_LAEUFT'
  | 'PRUEFUNG_ERLEDIGT'
  | 'GELD_FEHLT'
  | 'HILFESTUFE_UNGUELTIG'
  | 'BEREITS_GEMERKT'
  | 'NICHT_GEMERKT'
  | 'NOTIZ_ZU_LANG';

export interface Fehler {
  code: FehlerCode;
  params: Record<string, number | string>;
}

/** Prüfschritt eines Befehls. */
export const PRUEF_BEFEHL: Readonly<Record<'besichtigungBuchen' | 'unterlagenAnfordern', PruefArt>> = {
  besichtigungBuchen: 'BESICHTIGUNG',
  unterlagenAnfordern: 'UNTERLAGEN',
};

export function befehlsId(stand: Spielstand): string {
  return `${stand.uhr.monat}-${stand.uhr.befehlNr}`;
}

/** Baut einen Befehl für den aktuellen Monat mit der nächsten Befehls-ID. */
export function befehl(stand: Spielstand, daten: BefehlDaten): Befehl {
  return { ...daten, id: befehlsId(stand), monat: stand.uhr.monat } as Befehl;
}

/** Höchstwert für die Lebenshaltung bei diesem Netto: Vielfaches laut Registry (`spieler.lebenshaltung.obergrenze`). */
export function lebenshaltungObergrenzeFuerNetto(nettoMonatCent: number): number {
  return anteil(cents(nettoMonatCent), bp(pw('spieler.lebenshaltung.obergrenze')));
}

/** Höchstwert für die Lebenshaltung: Vielfaches des Nettos laut Registry. */
export function lebenshaltungObergrenzeCent(stand: Spielstand): number {
  return lebenshaltungObergrenzeFuerNetto(stand.spieler.nettoMonatCent);
}

function nachricht(stand: Spielstand, id: string): Nachricht | undefined {
  return Object.hasOwn(stand.posteingang, id) ? stand.posteingang[id] : undefined;
}

export function validieren(stand: Spielstand, b: Befehl): Fehler | null {
  if (b.monat !== stand.uhr.monat) {
    return { code: 'MONAT_FALSCH', params: { erwartet: stand.uhr.monat, erhalten: b.monat } };
  }
  if (b.id !== befehlsId(stand)) {
    return { code: 'ID_FALSCH', params: { erwartet: befehlsId(stand), erhalten: b.id } };
  }
  switch (b.typ) {
    case 'nachrichtLesen': {
      if (!nachricht(stand, b.nachrichtId))
        return { code: 'NACHRICHT_UNBEKANNT', params: { nachrichtId: b.nachrichtId } };
      return null;
    }
    case 'ereignisEntscheiden': {
      const n = nachricht(stand, b.nachrichtId);
      if (!n) return { code: 'NACHRICHT_UNBEKANNT', params: { nachrichtId: b.nachrichtId } };
      if (n.status !== 'OFFEN')
        return { code: 'NICHT_OFFEN', params: { nachrichtId: n.id, status: n.status } };
      if (!(n.optionen ?? []).includes(b.optionId)) {
        return { code: 'OPTION_UNBEKANNT', params: { nachrichtId: n.id, optionId: b.optionId } };
      }
      return null;
    }
    case 'lebenshaltungAnpassen': {
      if (!Number.isSafeInteger(b.neuCent) || b.neuCent <= 0) {
        return { code: 'BETRAG_UNGUELTIG', params: { neuCent: b.neuCent } };
      }
      const max = lebenshaltungObergrenzeCent(stand);
      if (b.neuCent > max) return { code: 'BETRAG_ZU_HOCH', params: { neuCent: b.neuCent, maxCent: max } };
      return null;
    }
    case 'hilfestufeSetzen': {
      if (b.stufe !== 1 && b.stufe !== 2 && b.stufe !== 3) {
        return { code: 'HILFESTUFE_UNGUELTIG', params: { stufe: String(b.stufe) } };
      }
      return null;
    }
    case 'merken':
    case 'entmerken':
      return merkFehler(stand, b.typ, b.angebotId);
    case 'merkNotiz':
      return merkFehler(stand, b.typ, b.angebotId, b.text);
    case 'besichtigungBuchen':
    case 'unterlagenAnfordern':
      return pruefFehler(stand, b.angebotId, PRUEF_BEFEHL[b.typ]);
  }
}

export class BefehlFehler extends Error {
  readonly fehler: Fehler;
  constructor(fehler: Fehler) {
    super(`Befehl ungültig: ${fehler.code}`);
    this.name = 'BefehlFehler';
    this.fehler = fehler;
  }
}

function mitNachricht(stand: Spielstand, n: Nachricht): Spielstand {
  return { ...stand, posteingang: { ...stand.posteingang, [n.id]: n } };
}

/** Validiert und wendet an; wirft `BefehlFehler`, wenn `validieren` einen Fehler meldet. */
export function anwenden(stand: Spielstand, b: Befehl): Spielstand {
  const fehler = validieren(stand, b);
  if (fehler) throw new BefehlFehler(fehler);
  let neu: Spielstand;
  switch (b.typ) {
    case 'nachrichtLesen': {
      const n = stand.posteingang[b.nachrichtId] as Nachricht;
      neu = mitNachricht(stand, { ...n, gelesen: true });
      break;
    }
    case 'ereignisEntscheiden': {
      const n = stand.posteingang[b.nachrichtId] as Nachricht;
      neu = mitNachricht(stand, {
        ...n,
        gelesen: true,
        gewaehlt: b.optionId,
        status: 'ENTSCHIEDEN',
        stoppt: false,
      });
      break;
    }
    case 'lebenshaltungAnpassen': {
      neu = {
        ...stand,
        spieler: { ...stand.spieler, lebenshaltungMonatCent: b.neuCent, lebenshaltungGeschaetzt: false },
      };
      break;
    }
    case 'hilfestufeSetzen': {
      neu = { ...stand, einstellungen: { ...stand.einstellungen, hilfestufe: b.stufe } };
      break;
    }
    case 'merken': {
      neu = merke(stand, b.angebotId);
      break;
    }
    case 'entmerken': {
      neu = entmerke(stand, b.angebotId);
      break;
    }
    case 'merkNotiz': {
      neu = setzeNotiz(stand, b.angebotId, b.text);
      break;
    }
    case 'besichtigungBuchen':
    case 'unterlagenAnfordern': {
      neu = beauftrage(stand, b.angebotId, PRUEF_BEFEHL[b.typ]);
      break;
    }
  }
  return {
    ...neu,
    uhr: { ...neu.uhr, befehlNr: neu.uhr.befehlNr + 1 },
    befehlslog: [...neu.befehlslog, b],
  };
}
