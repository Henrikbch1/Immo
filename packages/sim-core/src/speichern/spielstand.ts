/**
 * Spielstand: bewusst kleine Teilmenge von GameState (02 §1.2). Nur Integer, Codes und Parameter;
 * Texte formuliert die UI. Der Zustand wird nie verändert, jeder Schritt liefert ein neues Objekt.
 * Schema 2 (Z6): Markt (Makro, Regionen, Angebote, Wissen) und Einstellungen. Schema 3 (Z7): Käufe (`deals`), Bank
 * (`bank`, `darlehen`), Bestand (`objekte`), Merkliste und Finanzdaten des Spielers. Schema 4 (Z8): Einheiten, Bewerber,
 * Mieter und Mietverträge, Treuhandkonto für Kautionen, Einstellungen zu Monatsbericht und Reserve, Einstiegsszenario
 * und Kauf-Review; ältere Stände über `migriere`. Schema 6 (Z10): `weg` und `abrechnungen`. Schema 7 (Z11): `gebaeude`, `projekte`, `versicherung`, `ereignisse`. Schema 8 (Z12): `steuer`, `jahresabschluss`, `spieler.steuer`. Schema 10 (Z16): `verkauf`.
 */
import type { AngebotsWissen, Deal, MerkEintrag } from '../akquise/typen.ts';
import type { Angebot } from '../angebote/typen.ts';
import type { BankProfilId, BankZustand, Darlehen } from '../bank/typen.ts';
import type { Befehl } from '../befehle/befehle.ts';
import type { Objekt } from '../bestand/typen.ts';
import type { Nebenkostenabrechnung } from '../betriebskosten/typen.ts';
import type { BuchungsArt } from '../buch/arten.ts';
import type { ChallengeLauf } from '../challenge/typen.ts';
import type { EreignisZustand } from '../ereignisse/typen.ts';
import type { Bauprojekt, Gebaeude } from '../gebaeude/typen.ts';
import type { Bp, Cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pruefsumme } from '../kern/pruefsumme.ts';
import { hashString } from '../kern/zufall.ts';
import type { KrisenZustand } from '../krise/typen.ts';
import type { MakroZustand } from '../makro/typen.ts';
import type { NetzwerkZustand } from '../netzwerk/typen.ts';
import type { RegionVerlauf, RegionZustand } from '../region/typen.ts';
import type { Leben } from '../spieler/leben.ts';
import type { Beschaeftigung, Haushalt, StartprofilId } from '../spieler/startprofile.ts';
import type { ZeitZustand } from '../spieler/zeitbudget.ts';
import type { SpielerSteuer, SteuerZustand } from '../steuer/typen.ts';
import type { Suchauftrag } from '../suchauftrag/typen.ts';
import type { VerkaufZustand } from '../verkauf/typen.ts';
import type { Bewerber, Einheit, Mieter, Mietvertrag } from '../vermietung/typen.ts';
import type { VersicherungsZustand } from '../versicherung/typen.ts';
import type { Weg } from '../weg/typen.ts';
import type { WertungZustand } from '../wertung/typen.ts';
import type { JahresabschlussZustand } from '../zeit/jahresabschlussTypen.ts';

export const SCHEMA_VERSION = 12;

/** Hilfestufe der Oberfläche (03 §0.5): 1 Lernmodus, 2 Standard, 3 Profi. Einstellung, keine Fachzahl. */
export type Hilfestufe = 1 | 2 | 3;
export const HILFESTUFE_VORGABE: Hilfestufe = 2;

export type { BuchungsArt };

/** Bank-Profil für neue Spiele (02 §2.6 „B 2026 Standard“); wirkt auf die erzeugten Banken. */
export const BANK_PROFIL_VORGABE: BankProfilId = 'B';

/** Ursache einer Buchung (02 §1.3 `ursache`): Befehl oder Pipeline-Schritt. */
export interface BuchungsUrsache {
  typ: 'BEFEHL' | 'SCHRITT';
  id: string;
}

export interface Buchung {
  monat: MonthIndex;
  art: BuchungsArt;
  /** Vorzeichenbehaftet: + Zufluss, − Abfluss. */
  betragCent: number;
  saldoNachCent: number;
  /** Nur LEBENSHALTUNG: Betrag kam aus dem GESCHÄTZT-Parameter des Profils (LR-51). Sonst weggelassen. */
  geschaetzt?: true;
  /** Z7: Bezug zu Objekt, Darlehen, Kauf und Ursache (nur gesetzt, wenn vorhanden). */
  objektId?: string;
  einheitId?: string;
  darlehenId?: string;
  dealId?: string;
  ursache?: BuchungsUrsache;
  /** Z10: Nummer des § 2 BetrKV bei umlagefähigen Kosten (Grundlage der Nebenkostenabrechnung, INV-04). */
  betrkvNr?: number;
}

export type NachrichtCode =
  | 'WILLKOMMEN'
  /** Bis 22.12.2026: S5 ohne Wohnung im Bestand; alte Spielstände tragen die Nachricht noch. */
  | 'ERBE_ETW_FOLGT'
  | 'ERBE_ETW'
  /** Z19: Marktlage im historischen Szenario (Werte des Monats aus den Reihen mit Quelle). */
  | 'MARKTLAGE'
  /** Z19: Politik-Ereignis in einer Phase (`params.id`, `params.phase`; Text aus `@immo/data`). */
  | 'POLITIK'
  | 'MONATSABSCHLUSS'
  | 'NEUES_JAHR'
  | 'KONTO_NEGATIV'
  /** Ergebnis eines Prüfschritts (Parameter siehe `akquise/aufdeckung.ts` `ergebnisParams`). */
  | 'BESICHTIGUNG_ERGEBNIS'
  /** ZR: Der Besichtigungstermin ist diesen Monat, der Rundgang ist offen. */
  | 'BESICHTIGUNG_TERMIN'
  /** Z25: Der Stapel Unterlagen liegt bereit. `UNTERLAGEN_ERGEBNIS` meldet, was deine Checkliste gefunden hat. */
  | 'UNTERLAGEN_DA'
  | 'UNTERLAGEN_ERGEBNIS'
  /** ZP: Ein Suchauftrag hat etwas gefunden (Kriterien, `neu`, `gesenkt`, `angebotIds` mit Komma). */
  | 'SUCHAUFTRAG_TREFFER'
  /** ZF: Bericht des Gutachters vor dem Kauf (Parameter wie bei den anderen Prüfschritten). */
  | 'GUTACHTER_ERGEBNIS'
  /** ZF: Ein Mangel am eigenen Objekt kam heraus (`maengel/logik.ts` `fundNachricht`), Feuchte ist saniert. */
  | 'MANGEL_ENTDECKT'
  | 'MANGEL_BEHOBEN'
  /** Angebot während laufender Prüfung weggekauft oder zurückgezogen; Kosten bleiben. */
  | 'ANGEBOT_NICHT_VERFUEGBAR'
  /** Z7: Bank, Verkäufer, Notar, Kaufpreis, Übergabe (Parameter je Code in `bank/engine.ts` und `akquise/kaufprozess.ts`). */
  | 'BANK_ANTWORT'
  | 'BANK_RUECKFRAGE'
  | 'ZUSAGE_LAEUFT_AB'
  /** Z15: Zinsbindung endet bald (Stopp-Regel 12, 6, 3 Monate), Standardfolge greift, Anschluss wirkt. */
  | 'ANSCHLUSS_FENSTER'
  | 'ANSCHLUSS_STANDARDFOLGE'
  | 'ANSCHLUSS_WIRKT'
  | 'VERKAEUFER_ANTWORT'
  | 'NOTARENTWURF'
  | 'KAUFPREIS_FAELLIG'
  | 'UEBERGABE'
  | 'DEAL_VERLOREN'
  /** Z8: Vermietung (Parameter je Code in `vermietung/engine.ts`). */
  | 'BEWERBER_EINGANG'
  | 'BEWERBER_PRUEFUNG_ERGEBNIS'
  | 'MIETVERTRAG_BEGINNT'
  | 'MIETE_FEHLT'
  /** Z9: Störungen und Lebenszyklus des Mieters (Entscheidungen E-01, E-02; Info E-07). */
  | 'MIETER_VERZUG'
  | 'MIETER_AUSFALL'
  | 'MIETER_ZAHLT_NACH'
  /** Z13: Dein Verwalter hat nach dem ersten Zahlungsverzug ohne Rückfrage gemahnt. */
  | 'VERWALTER_MAHNUNG'
  | 'MIETER_KUENDIGT'
  | 'MIETER_AUSZUG'
  /** Z9: Mieterhöhung wirkt (Zustimmung, Staffel, Urteil) oder wurde abgelehnt (Entscheidung Klage oder Verzicht). */
  | 'MIETERHOEHUNG_ABGELEHNT'
  | 'MIETERHOEHUNG_WIRKT'
  /** Z10: Nebenkostenabrechnung (Aufgabe, Frist, Zugang, Widerspruch, Fristablauf) und Anpassung der Vorauszahlung. */
  /** Z11: Ereignis aus dem Katalog (Text, Optionen und Befehle stehen im Katalog, `params.katalogId`). */
  | 'EREIGNIS'
  | 'NKA_ERSTELLEN'
  | 'NKA_FRIST_DROHT'
  | 'NKA_ZUGEGANGEN'
  | 'NKA_WIDERSPRUCH'
  | 'NKA_FRIST_VERSTRICHEN'
  | 'VORAUSZAHLUNG_ANGEPASST'
  /** Z10: Eigentümerversammlung (Einladung mit Abstimmung, Ergebnis) und fällige Sonderumlage. */
  | 'WEG_EINLADUNG'
  | 'WEG_BESCHLUSS'
  | 'SONDERUMLAGE_FAELLIG'
  /** Z12: Steuererklärung fällig, Schätzung bei Fristablauf, Bescheid (Erst-, Schätz-, Änderung) und angekündigte Neuberechnung. */
  | 'STEUERERKLAERUNG_FAELLIG'
  | 'STEUERSCHAETZUNG'
  | 'STEUERBESCHEID'
  | 'STEUERAENDERUNG'
  /** Z12: Jahresabschluss (O-09): Vorankündigung im November, bereit im Januar. */
  | 'JAHRESABSCHLUSS_VORAUS'
  | 'JAHRESABSCHLUSS_BEREIT'
  /** Z16: Gutachten liegt vor; Verkauf: Interessent, Gebot, Käufer springt ab, Finanzierung des Käufers scheitert, Vollzug. */
  | 'GUTACHTEN_FERTIG'
  | 'VERKAUF_GEBOT'
  | 'VERKAUF_ABSPRUNG'
  | 'VERKAUF_FINANZIERUNG_GESCHEITERT'
  | 'VERKAUF_VOLLZOGEN'
  /** Z17: Krise: Stufenwechsel, Schritte der Bank (Mahnung, Kündigung, Verwertung) und das Lauf-Ende (O-08). */
  | 'KRISE_STUFE'
  | 'KRISE_BANK'
  | 'KRISE_ENDE'
  /** Netzwerk (02 §2.7): ein Kontakt nennt dir ein Angebot ohne Inserat. */
  | 'NETZWERK_HINWEIS'
  /** Z17: Phasenwechsel der Heimatregion, mit Verzug als Zeitungsmeldung (02 §2.2). */
  | 'REGION_KIPPT'
  /** Z8: Rückblick auf einen Kauf, 12 Monate nach der Übergabe (S-42). */
  | 'KAUF_REVIEW';

export type NachrichtStatus = 'INFO' | 'OFFEN' | 'ENTSCHIEDEN' | 'VERFALLEN';

export interface Nachricht {
  id: string;
  code: NachrichtCode;
  monat: MonthIndex;
  params: Record<string, number | string>;
  gelesen: boolean;
  /** Offene Nachricht mit `stoppt` hält „Weiter“ an, bis sie entschieden ist. */
  stoppt: boolean;
  frist?: MonthIndex;
  optionen?: string[];
  gewaehlt?: string;
  status: NachrichtStatus;
}

export interface MonatsAbschluss {
  monat: MonthIndex;
  einnahmenCent: number;
  /** Positiv angegeben. */
  ausgabenCent: number;
  /** Monatsergebnis: Einnahmen − Ausgaben. */
  saldoCent: number;
  /** Girokonto am Monatsende. */
  kontostandCent: number;
}

export interface Spieler {
  profilId: StartprofilId;
  haushalt: Haushalt;
  erwachsene: number;
  beschaeftigung: Beschaeftigung;
  /** Netto je Monat; bei schwankendem Einkommen der Durchschnitt. */
  nettoMonatCent: number;
  /** ± Schwankungsbreite des Nettos (0 = fest), eingefroren beim Spielstart. */
  nettoSchwankungBp: number;
  lebenshaltungMonatCent: number;
  /** Lebenshaltung stammt noch aus dem GESCHÄTZT-Parameter des Profils (nicht selbst angepasst). */
  lebenshaltungGeschaetzt: boolean;
  /** Referenzregion (`@immo/data` `referenzregionen`, z. B. 'R01'). Maßgeblich, auch bei Regionen mit mehreren Gebieten. */
  regionId: string;
  /**
   * ARS auf der Ebene, auf der die Referenzregion ihr (erstes) Gebiet definiert: 5 Stellen für kreisfreie
   * Städte und ganze Kreise (z. B. Bremen '04011'), 12 Stellen für kreisangehörige Gemeinden (z. B.
   * Hannover '032410001001'). `referenzregionFuer(regionArs)` führt damit immer auf `regionId`.
   */
  regionArs: string;
  regionName: string;
  alter: number;
  /** Finanzdaten für die Bankprüfung (Z7, Startwerte aus `spieler.<S>.*`, LR-51). */
  finanzen: Finanzen;
  /** Steuerliche Annahmen (Z12): Variante, Grenzsteuersatz und übriges Einkommen. */
  steuer: SpielerSteuer;
  /** Z29: Gehaltsentwicklung und Lebensereignisse. Fehlt in älteren Spielen, Szenarien und Challenges und wenn du es abschaltest. */
  leben?: Leben;
}

export interface Finanzen {
  wohnkostenMonatCent: number;
  dispoRahmenCent: number;
  kartenRahmenCent: number;
  ratenMonatCent: number;
  schufaNegativ: boolean;
  /** Z24: Monat, in dem du Dispo und Kartenrahmen gekündigt hast. Fehlt, solange es sie gibt. */
  rahmenGekuendigt?: MonthIndex;
  /** Nur Selbständige. */
  jahreSelbststaendig?: number;
}

export interface Spielstand {
  meta: {
    schemaVersion: typeof SCHEMA_VERSION;
    rulesVersion: string;
    /** Hex-String, kommt von außen (kein Zufall im Kern). */
    seed: string;
    profilId: StartprofilId;
    modus: 'FREI';
    startMonat: MonthIndex;
    /**
     * `Welt.hash` der statischen Regionaldaten, mit denen das Spiel läuft. `null`: noch an keine Welt gebunden
     * (aus Schema 1 migriert oder ohne Welt gestartet); die erste Markt-Engine bindet es.
     */
    weltHash: string | null;
    /** ZL: Fassung der Marktwerte, mit denen das Spiel begann (`Welt.fassung`). Fehlt bei Spielen von vor ZL. */
    weltFassung?: number;
    /**
     * Z18: Das Spiel startete aus einem Szenario (Kapitel des Lernpfads). `hash` ist die Prüfsumme der Szenario-Datei,
     * `endeMonat` das Szenario-Ende. Freie Spiele haben kein Feld, ihr Hash bleibt unverändert (INV-23).
     */
    szenario?: {
      id: string;
      hash: string;
      endeMonat: MonthIndex;
      /** Z19: letzter Monat aus den historischen Reihen (HISTORISCH: Ende, GEMISCHT: `replayBis`); danach Modell. */
      replayBis?: MonthIndex;
      /** Z19: Prüfsumme der Reihen, mit denen der Replay läuft (Reproduzierbarkeit, INV-23). */
      reihenHash?: string;
      /** Z19: Phasen der Politik-Ereignisse des Szenarios (Abfolge aus den Daten); Nachricht im jeweiligen Monat. */
      politik?: { id: string; phase: string; monat: MonthIndex }[];
    };
    /** Z21: laufende Challenge (01 §4) mit Frist und Ironman-Wahl; fehlt außerhalb einer Challenge. */
    challenge?: ChallengeLauf;
  };
  uhr: { monat: MonthIndex; befehlNr: number };
  spieler: Spieler;
  /**
   * `giroCent`: Girokonto (= Summe des Journals). `treuhand`: Kautionen je Mietvertrag; zählt nie zur Liquidität oder zum
   * Vermögen (INV-24) und steht nicht im Journal.
   */
  konten: { giroCent: number; treuhand: Record<string, number> };
  journal: Buchung[];
  posteingang: Record<string, Nachricht>;
  historie: MonatsAbschluss[];
  befehlslog: Befehl[];
  /** Makro-Zustand (02 §2.1). `null`: Markt noch nicht gestartet (Schema 1 oder vor der Makro-Engine, Z6 T2). */
  makro: MakroZustand | null;
  /** Dynamischer Zustand je Referenzregion (Schlüssel `RegionStatisch.id`); leer = Markt noch nicht gestartet. */
  regionen: Record<string, RegionZustand>;
  /** Angebote nach `Angebot.id`, inklusive verdeckter Wahrheit. */
  angebote: Record<string, Angebot>;
  /** Spielerwissen je Angebot (Schlüssel `Angebot.id`). */
  wissen: Record<string, AngebotsWissen>;
  /** Käufe nach `Deal.id` (D1, D2, …). Enthält `deal.verdeckt`; die Projektion (`dealSicht`) gibt es nie heraus. */
  deals: Record<string, Deal>;
  /** Banken (einmal je Spiel aus dem Seed erzeugt) und Kreditanträge. */
  bank: BankZustand;
  darlehen: Record<string, Darlehen>;
  /** Gekaufte Objekte nach `Objekt.id` (O1, O2, …). */
  objekte: Record<string, Objekt>;
  /** Vermietbare Einheiten nach `Einheit.id` (Z8: eine je Objekt, `E1` zu `O1`). */
  einheiten: Record<string, Einheit>;
  /** Bewerber nach `Bewerber.id`, inklusive verdecktem `latent`; die Projektion `bewerberSicht` gibt es nie heraus. */
  bewerber: Record<string, Bewerber>;
  mieter: Record<string, Mieter>;
  mietvertraege: Record<string, Mietvertrag>;
  /** Z10: WEG je Objekt (`W-O1`), Nebenkostenabrechnungen (`NKA-<mvId>-<jahr>`). */
  weg: Record<string, Weg>;
  abrechnungen: Record<string, Nebenkostenabrechnung>;
  /** Z11: Gebäude je Objekt (entsteht beim ersten Monat nach dem Nutzen-Lasten-Wechsel), Bauprojekte, Policen und Schäden, Ereignisse. */
  gebaeude: Record<string, Gebaeude>;
  projekte: Record<string, Bauprojekt>;
  versicherung: VersicherungsZustand;
  ereignisse: EreignisZustand;
  /** Z12: Steuerjahre, Bescheide und vertragliche Kaufpreisaufteilung je Objekt; Jahresabschluss und Debrief je Jahr (Schlüssel: Jahr als Text). */
  steuer: SteuerZustand;
  /** Z13: Zeitbudget (freie Aktionspunkte) und beauftragte Dienstleister je Objekt. */
  zeit: ZeitZustand;
  jahresabschluss: Record<string, JahresabschlussZustand>;
  /** Z17: Krisenautomat (02 §2.17). Fehlt in Ständen, in denen noch nie ein Krisenschritt lief: gilt als GRÜN. */
  krise?: KrisenZustand;
  /** Z16: Gutachten, Verkaufsvorgänge und die Abschlüsse vollzogener Verkäufe. */
  verkauf: VerkaufZustand;
  /** Merkliste nach `Angebot.id`. */
  merkliste: Record<string, MerkEintrag>;
  /** Preis- und Mietverlauf je Region (`region/verlauf.ts`); fehlt in Ständen, in denen seither kein Monat lief. */
  marktverlauf?: Record<string, RegionVerlauf>;
  /** ZP: Suchaufträge nach Id; fehlt, solange es keinen gibt. */
  suchauftraege?: Record<string, Suchauftrag>;
  einstellungen: {
    hilfestufe: Hilfestufe;
    bankProfil: BankProfilId;
    /** Wann „Weiter“ den Monatsbericht öffnet (03 S-07). */
    monatsbericht: MonatsberichtModus;
    /** Warnschwelle für das Girokonto (Reserve), Cent. */
    reserveSchwelleCent: number;
    /** Z20: eigene Annahmen für den Kalkulator; fehlt, solange keine übernommen wurden. */
    annahmen?: Annahmen;
  };
  /** Einstiegsszenario K2 (03 §K2): Schritt, gezeigte Hinweise und Suchvorschlag. Fehlt im freien Spiel. */
  szenario?: SzenarioZustand;
  /** Kauf-Review je Objekt (03 S-42): fällig 12 Monate nach Übergabe. */
  review: Record<string, { faellig: MonthIndex; gesehen: boolean; notiz?: string }>;
  /** Z20: Tagebuch (03 S-36 Archiv, S-42): Notizen mit Spielmonat, optional zu einem Objekt. Fehlt in älteren Ständen. */
  tagebuch?: TagebuchEintrag[];
  /** Z21: Meilensteine (A16) und Ziele mit Verlauf (02 §2.18). Fehlt, solange nichts erreicht oder gesetzt ist. */
  wertung?: WertungZustand;
  /** Kontakte (02 §2.7). Fehlt bis zum ersten Treffen, damit Spiele ohne Netzwerk ihren Hash behalten. */
  netzwerk?: NetzwerkZustand;
}

export interface TagebuchEintrag {
  monat: MonthIndex;
  text: string;
  objektId?: string;
}

/** Z20: eigene Annahmen für künftige Kalkulationen, übernommen aus dem Kauf-Review (03 S-42). */
export interface Annahmen {
  /** Mietausfall als Anteil der Jahresmiete. */
  mietausfallBp?: Bp;
  /** Nicht umlagefähige Kosten je m² Wohnfläche und Monat. */
  nichtUmlagefJeM2Cent?: Cents;
}

export type MonatsberichtModus = 'IMMER' | 'AUFFAELLIG' | 'NIE';
export const MONATSBERICHT_VORGABE: MonatsberichtModus = 'AUFFAELLIG';

export interface SzenarioZustand {
  id: 'K2';
  schritt: number;
  coachmarks: Record<string, true>;
  suchvorschlag?: { regionId: string; preisMaxCent: number };
}

/** Gesamt-Hash des Spielstands (kanonische Serialisierung + SHA-256, 02 §1.10 `hash`). */
export function spielstandHash(stand: Spielstand): string {
  return pruefsumme(stand);
}

export { offeneEntscheidungen } from './entscheidungen.ts';

/** Seed eines Spiels: nur Hexziffern. */
const SPIEL_SEED = /^[0-9a-f]+$/i;
/** Abgeleiteter Seed einer Projektion (`<seed>~stress3`, `<seed>~ziel0`); steht nie in einem gespeicherten Spiel. */
const ABGELEITETER_SEED = /^[0-9a-f]+~[a-z]+[0-9]+$/i;

/** Prüft den Seed eines neuen Spiels. Abgeleitete Seeds sind hier nicht erlaubt. */
export function pruefeSpielSeed(seed: string): void {
  if (!SPIEL_SEED.test(seed)) throw new RangeError(`Seed muss hexadezimal sein: ${seed}`);
}

/** Seed als 32-Bit-Zahl für `zufall.ts`; Projektionen rechnen mit einem abgeleiteten Seed (Stresstest, Ziele). */
export function seedZahl(seed: string): number {
  if (!ABGELEITETER_SEED.test(seed)) pruefeSpielSeed(seed);
  return hashString(seed.toLowerCase());
}
