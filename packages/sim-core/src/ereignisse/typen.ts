/**
 * Ereigniskatalog und Instanzen (02 §2.15, Z11). Der Katalog sind Daten (`@immo/data`, JSON mit zod-Schema und Linter);
 * die Welt reicht ihn in den Kern. Bedingungen sind strukturierte Ausdrücke, kein Code. Optionen liefern Befehlsdaten,
 * die `befehle/` ausführt; `ereignisse/` importiert `befehle/` nicht (Schichtregel, Test `schichten.test.ts`).
 */
import type { MonthIndex } from '../kern/kalender.ts';

export type Feldwert = string | number | boolean;

export type Bedingung =
  | { op: 'gleich'; feld: string; wert: Feldwert }
  | { op: 'mindestens'; feld: string; wert: number }
  | { op: 'hoechstens'; feld: string; wert: number }
  | { op: 'und' | 'oder'; teile: Bedingung[] }
  | { op: 'nicht'; teil: Bedingung };

export type KatalogKategorie =
  | 'VERMIETUNG'
  | 'GEBAEUDE'
  | 'WEG'
  | 'VERSICHERUNG'
  | 'BETRIEB'
  | 'MARKT'
  | 'PERSON'
  | 'STEUER'
  | 'POLITIK';

export type AusloeserTyp = 'HAZARD' | 'ZUSTAND' | 'TIMER' | 'KETTE' | 'EXTERN' | 'POLITIK';

export interface KatalogOption {
  id: string;
  bedingung?: Bedingung;
  kosten: { ap: number; geldParam?: string };
  /** `typ: "keine"` entscheidet die Nachricht ohne weitere Wirkung. Argumente: `$name` aus den Parametern oder Literale. */
  befehl: { typ: string; args: string[] };
  folgenvorschau: { erwartung: string[]; spanne: boolean };
}

export interface KatalogEintrag {
  id: string;
  kategorie: KatalogKategorie;
  schema: 1;
  ausloeser: {
    typ: AusloeserTyp;
    bedingung?: Bedingung;
    /** Rate je Monat in Basispunkten aus einem Parameter (`HAZARD`); die Spanne gehört zur Folgenvorschau der Rate. */
    rate?: { param: string; spanne: boolean };
    cooldownMonate?: number;
    einmalig?: boolean;
    /** `KETTE`: Id des Ereignisses, dessen Option dieses auslöst. */
    nach?: string;
    /** `EXTERN`: Code der Nachricht, die ein anderer Automat meldet. */
    nachrichtCode?: string;
  };
  /** Kontext des Eintrags: `objekt`, `einheit`, `mv`, `weg`, `police`, `schaden`, `markt`. */
  kontext: string[];
  stoppt: boolean;
  text: { titel: string; koerper: string; lerntext?: string; wikilinks?: string[] };
  optionen: KatalogOption[];
  frist: { monate: number; standardOption: string };
  status: 'GES' | 'DES' | 'BEL';
  quelle?: string;
  luecke?: string;
  phase: string;
}

export type InstanzStatus = 'OFFEN' | 'ENTSCHIEDEN' | 'STANDARD' | 'VERFALLEN';

export interface EreignisInstanz {
  id: string;
  katalogId: string;
  /** Verweise auf den Kontext: `objektId`, `mvId`, `wegId`, `schadenId`, `policeId` … */
  kontextRefs: Record<string, string>;
  erzeugtMonat: MonthIndex;
  fristMonat: MonthIndex;
  status: InstanzStatus;
  gewaehlt?: string;
  /** Monat der Entscheidung oder des Fristablaufs. */
  entschiedenMonat?: MonthIndex;
}

export interface ChronikEintrag {
  monat: MonthIndex;
  art: 'ERZEUGT' | 'ENTSCHIEDEN' | 'STANDARD' | 'VERFALLEN';
  katalogId: string;
  instanzId: string;
  optionId?: string;
  objektId?: string;
}

export interface EreignisZustand {
  instanzen: Record<string, EreignisInstanz>;
  /** Letzter Auslösemonat je Katalogeintrag und Kontext (Cooldown, `einmalig`). */
  cooldowns: Record<string, MonthIndex>;
  chronik: ChronikEintrag[];
}
