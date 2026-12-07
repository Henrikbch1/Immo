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

export interface EreignisKatalogOption {
  id: string;
  bedingung?: Bedingung;
  kosten: { ap: number; geldParam?: string };
  /** `typ: "keine"` entscheidet die Nachricht ohne weitere Wirkung. Argumente: `$name` aus Kontext und Parametern oder Literale. */
  befehl: { typ: string; args: string[] };
  folgenvorschau: { erwartung: string[]; spanne: boolean };
  /** Katalog-ID eines Folgeereignisses, das diese Option auslöst (Kette). */
  kette?: string;
}

/** Spiegel von `@immo/data` `Ereignis` (der Kern importiert `data` nicht, 04 §3). */
export interface EreignisKatalogEintrag {
  id: string;
  kategorie: KatalogKategorie;
  schema: 1;
  ausloeser: {
    typ: AusloeserTyp;
    bedingung?: Bedingung;
    /** Rate je Monat in Basispunkten aus einem Parameter (`HAZARD`); `faktoren` skalieren sie (bp, 10.000 = neutral). */
    rate?: { param: string; spanne?: { von: number; bis: number }; faktoren?: string[] };
    cooldownMonate?: number;
    einmalig?: boolean;
    /** `KETTE`: Id des Ereignisses, dessen Option dieses auslöst. */
    nach?: string;
    /** `EXTERN`: Codes der Nachrichten, die ein anderer Automat meldet. */
    codes?: string[];
    /** `TIMER`: Monat im Jahr (1 bis 12). */
    monatImJahr?: number;
  };
  /** Kontext des Eintrags: `objekt`, `einheit`, `mv`, `weg`, `police`, `schaden`, `projekt`, `markt`. */
  kontext: string[];
  /** Zusätzliche Parameter, die der Auslöser mitgibt (`stundungMonate`). */
  params?: string[];
  stoppt: boolean;
  text: { titel: string; koerper: string; lerntext?: string; wikilinks?: string[] };
  optionen: EreignisKatalogOption[];
  frist: { monate: number; standardOption: string };
  status: 'BELEGT' | 'ABGELEITET' | 'GESCHAETZT' | 'DESIGN';
  quelle?: string;
  luecke?: string;
  maxOffen?: number;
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
  /** Nachricht im Posteingang, über die du entscheidest. */
  nachrichtId: string;
  /** Werte, die der Auslöser mitgibt (`stundungMonate`, Beträge); Platzhalter `$name` lesen sie. */
  params: Record<string, string | number>;
  /** Die Frist ist abgelaufen und die Standardfolge muss noch ausgeführt werden (A11). */
  standardAusstehend?: boolean;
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
