/**
 * Spielerbefehle (02 §1.4): Befehle wirken zwischen Monatsabschlüssen. `validieren` prüft ohne Anwendung,
 * `anwenden` liefert einen neuen Spielstand und schreibt den Befehl ins Log.
 */
import { beauftrage, pruefFehler } from '../akquise/aufdeckung.ts';
import { dealFehler, wendeDealBefehlAn } from '../akquise/kaufprozess.ts';
import { entmerke, merke, merkFehler, setzeNotiz } from '../akquise/merkliste.ts';
import type { PruefArt } from '../akquise/typen.ts';
import { bankFehler, wendeBankBefehlAn } from '../bank/antrag.ts';
import { gespraechFehler, wendeGespraechBefehlAn } from '../bank/bestaetigung.ts';
import { darlehenFehler, wendeDarlehenBefehlAn } from '../bank/darlehenBefehle.ts';
import type { UnterlagenId, Wunsch } from '../bank/typen.ts';
import { abrechnungsFehler, wendeAbrechnungsBefehlAn } from '../betriebskosten/befehle.ts';
import type { NkaModus } from '../betriebskosten/typen.ts';
import { gutachtenFehler, wendeGutachtenBefehlAn } from '../bewertung/gutachten.ts';
import { delegationsFehler, wendeDelegationsBefehlAn } from '../dienstleister/befehle.ts';
import { type DokumentBefehlDaten, dokumentFehler, wendeDokumentAn } from '../dokumente/befehle.ts';
import { gebaeudeFehler, wendeGebaeudeBefehlAn } from '../gebaeude/befehle.ts';
import type { BauteilTyp, MassnahmeUmfang } from '../gebaeude/typen.ts';
import type { UmlageVerfahren } from '../gebaeude/umlage559.ts';
import { anteil, bp, cents } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { krisenFehler, wendeKrisenBefehlAn } from '../krise/befehle.ts';
import type { Glaeubiger, OptionId } from '../krise/typen.ts';
import { mangelFehler, wendeMangelBefehlAn } from '../maengel/befehle.ts';
import { netzwerkFehler, wendeNetzwerkBefehlAn } from '../netzwerk/befehle.ts';
import { pw } from '../parameter/parameter.ts';
import { type RundgangBefehlDaten, rundgangFehler, wendeRundgangAn } from '../rundgang/befehle.ts';
import type {
  Annahmen,
  Hilfestufe,
  MonatsberichtModus,
  Nachricht,
  Spielstand,
} from '../speichern/spielstand.ts';
import type { Rolle } from '../spieler/delegation.ts';
import { type LebensBefehlDaten, lebensFehler, wendeLebensBefehlAn } from '../spieler/leben.ts';
import { apKosten, apPruefen } from '../spieler/zeitbudget.ts';
import { steuerFehler, wendeSteuerBefehlAn } from '../steuer/befehle.ts';
import type { Variante } from '../steuer/typen.ts';
import { suchauftragFehler, wendeSuchbefehlAn } from '../suchauftrag/logik.ts';
import type { Suchkriterien } from '../suchauftrag/typen.ts';
import { type TelefonBefehlDaten, telefonFehler, wendeTelefonAn } from '../telefon/befehle.ts';
import { verkaufsFehler, wendeVerkaufsBefehlAn } from '../verkauf/befehle.ts';
import type { Kanal } from '../verkauf/typen.ts';
import { eskalationFehler, wendeEskalationBefehlAn } from '../vermietung/eskalation.ts';
import { erhoehungFehler, wendeErhoehungBefehlAn } from '../vermietung/mieterhoehung.ts';
import type {
  BewerberPruefung,
  ErhoehungsGrundlage,
  MietartWahl,
  Vermarktungskanal,
} from '../vermietung/typen.ts';
import { vermietungFehler, wendeVermietungBefehlAn } from '../vermietung/vertrag.ts';
import { versicherungsFehler, wendeVersicherungsBefehlAn } from '../versicherung/befehle.ts';
import type { PoliceArt } from '../versicherung/typen.ts';
import { wegFehler, wendeWegBefehlAn } from '../weg/beschluss.ts';
import type { Stimme } from '../weg/typen.ts';
import type { Welt } from '../welt/typen.ts';
import type { ZielArt } from '../wertung/typen.ts';
import { wendeZielBefehlAn, zielFehler } from '../wertung/ziele.ts';
import { type WohnBefehlDaten, wendeWohnBefehlAn, wohnFehler } from '../wohnen/befehle.ts';
import { debriefFehler, wendeDebriefBefehlAn } from '../zeit/debrief.ts';
import { katalogBefehl } from './ereignisBefehl.ts';

export interface BefehlBasis {
  /** Deterministisch aus Monat und Befehlsnummer: `${monat}-${befehlNr}`. */
  id: string;
  monat: MonthIndex;
}

export type Befehl =
  | (BefehlBasis & { typ: 'nachrichtLesen'; nachrichtId: string })
  | (BefehlBasis & { typ: 'ereignisEntscheiden'; nachrichtId: string; optionId: string })
  | (BefehlBasis & { typ: 'lebenshaltungAnpassen'; neuCent: number })
  /** Besichtigung eines aktiven Angebots (02 §2.4): Kosten sofort, der Termin ist nach `acq.dauer.besichtigung`. */
  | (BefehlBasis & { typ: 'besichtigungBuchen'; angebotId: string })
  | (BefehlBasis & RundgangBefehlDaten)
  | (BefehlBasis & DokumentBefehlDaten)
  | (BefehlBasis & TelefonBefehlDaten)
  | (BefehlBasis & WohnBefehlDaten)
  | (BefehlBasis & LebensBefehlDaten)
  /** Unterlagen anfordern (Mietverträge, Aufmaß, Nachweise, WEG-Protokolle, Grundbuch): Kosten sofort, 1 bis 2 Monate. */
  | (BefehlBasis & { typ: 'unterlagenAnfordern'; angebotId: string })
  /** ZF: Bausachverständiger vor dem Kauf. Belegt Sanierungsbedarf und Feuchte mit Kosten, Honorar sofort. */
  | (BefehlBasis & { typ: 'gutachterBestellen'; angebotId: string })
  /** ZF: bekannte Feuchte im Bestand sanieren lassen, Kosten sofort. */
  | (BefehlBasis & { typ: 'mangelBeheben'; objektId: string })
  /** Hilfestufe der Oberfläche (03 §0.5): 1 Lernmodus, 2 Standard, 3 Profi. Wirkt nur auf Hinweise, nicht auf Fachwerte. */
  | (BefehlBasis & { typ: 'hilfestufeSetzen'; stufe: Hilfestufe })
  /** Einstellungen (Z8): wann „Weiter“ den Monatsbericht öffnet (03 S-07) und ab welchem Kontostand die Reserve warnt. */
  | (BefehlBasis & { typ: 'monatsberichtSetzen'; modus: MonatsberichtModus })
  | (BefehlBasis & { typ: 'reserveSchwelleSetzen'; betragCent: number })
  | (BefehlBasis & { typ: 'kaufReviewAbschliessen'; objektId: string; notiz?: string })
  /** Z20: Notiz ins Tagebuch (03 S-42, S-36), optional zu einem Objekt. Wirkt nicht auf Zahlen. */
  | (BefehlBasis & { typ: 'tagebuchNotiz'; text: string; objektId?: string })
  /** Z20: eigene Annahmen für künftige Kalkulationen (03 S-42). Wirkt nur auf Vorbelegungen, nie auf den Kern. */
  | (BefehlBasis & { typ: 'annahmenUebernehmen'; annahmen: Annahmen })
  /** Z21: Ziel aus einer Vorlage setzen oder ändern (Wert, Datum, aufgeben); jede Änderung bleibt im Verlauf (03 S-37). */
  | (BefehlBasis & { typ: 'zielSetzen'; art: ZielArt; wert: number; bis?: MonthIndex })
  | (BefehlBasis & {
      typ: 'zielAendern';
      zielId: string;
      wert?: number;
      bis?: MonthIndex;
      aufgeben?: boolean;
    })
  /** Merkliste (03 S-16, Z7): Angebot mit Stern vormerken, Stern entfernen, Notiz setzen (leer löscht sie). */
  | (BefehlBasis & { typ: 'merken'; angebotId: string })
  | (BefehlBasis & { typ: 'entmerken'; angebotId: string })
  | (BefehlBasis & { typ: 'merkNotiz'; angebotId: string; text: string })
  /** Suchaufträge (03 S-12, ZP): anlegen aus Kriterien, pausieren oder „Weiter“ anhalten lassen, löschen. */
  | (BefehlBasis & { typ: 'suchauftragAnlegen'; kriterien: Suchkriterien })
  | (BefehlBasis & { typ: 'suchauftragAendern'; auftragId: string; pausiert?: boolean; haeltAn?: boolean })
  | (BefehlBasis & { typ: 'suchauftragLoeschen'; auftragId: string })
  /**
   * Kaufprozess (02 §2.4, Z7): Kauf zu einem aktiven Angebot beginnen, Kaufangebot abgeben, Gegenangebot des
   * Verkäufers annehmen, beim Notar beurkunden (Kaufnebenkosten werden fällig), vor der Beurkundung abbrechen.
   */
  | (BefehlBasis & { typ: 'dealStarten'; angebotId: string })
  | (BefehlBasis & { typ: 'kaufangebot'; dealId: string; preisCent: number })
  | (BefehlBasis & { typ: 'gegenangebotAnnehmen'; dealId: string })
  | (BefehlBasis & { typ: 'beurkunden'; dealId: string; erwartungText?: string })
  | (BefehlBasis & { typ: 'dealAbbrechen'; dealId: string })
  /**
   * Bank (02 §2.6, Z7): Kreditanfrage an eine oder mehrere Banken (der Antrag friert deine Zahlen und den Basiszins ein),
   * fehlende Unterlagen nachreichen, Angebot annehmen oder ablehnen. Die Antwort kommt nach der Bearbeitungsdauer.
   * `viaVermittler` (Z24): Der Vermittler fragt zusätzlich seine Banken an, `bankIds` darf dann leer sein.
   */
  | (BefehlBasis & {
      typ: 'kreditanfrage';
      dealId: string;
      bankIds: string[];
      wunsch: Wunsch;
      unterlagen: UnterlagenId[];
      viaVermittler?: true;
    })
  /** Z24: Finanzierungsbestätigung vor dem Kauf (kein Objekt, keine Zusage) und Dispo samt Kartenrahmen kündigen. */
  | (BefehlBasis & { typ: 'bestaetigungAnfragen'; bankId: string; ekEinsatzCent: number })
  | (BefehlBasis & { typ: 'rahmenKuendigen' })
  | (BefehlBasis & { typ: 'unterlagenNachreichen'; antragId: string; unterlagen: UnterlagenId[] })
  | (BefehlBasis & { typ: 'kreditangebotAnnehmen'; antragId: string })
  | (BefehlBasis & { typ: 'kreditangebotAblehnen'; antragId: string })
  /** Z15: Sondertilgung (Jahresrecht kostenlos, darüber mit Vorfälligkeitsentschädigung) und Wahl des Anschlusses am Bindungsende. */
  | (BefehlBasis & { typ: 'sondertilgungVormerken'; darlehenId: string; betragCent: number })
  | (BefehlBasis & {
      typ: 'anschlussWaehlen';
      darlehenId: string;
      option: 'PROLONGATION' | 'UMSCHULDUNG' | 'FORWARD' | 'ABLOESUNG';
      bindungJahre?: number;
    })
  /**
   * Vermietung (02 §2.8, Z8): Einheit inserieren (Miete gegen die Mietpreisbremse geprüft), Bewerber prüfen (deckt
   * Merkmale auf, kostet Zeit), Mietvertrag mit einem Bewerber schließen.
   */
  | (BefehlBasis & {
      typ: 'inserieren';
      einheitId: string;
      kaltmieteCent: number;
      kanal: Vermarktungskanal;
      /** Staffel oder Index (Z29). Ohne Angabe ein Standardvertrag. */
      mietart?: MietartWahl;
    })
  | (BefehlBasis & { typ: 'bewerberPruefen'; bewerberId: string; pruefungen: BewerberPruefung[] })
  /**
   * Mahnwesen (02 §2.8, Z9): Mahnung, Abmahnung, Stundung als Ratenplan, Kündigung wegen Verzug, Räumungsklage. Eine
   * eigenmächtige Räumung gibt es nicht.
   */
  | (BefehlBasis & { typ: 'mahnen'; mvId: string })
  | (BefehlBasis & { typ: 'abmahnen'; mvId: string })
  | (BefehlBasis & { typ: 'stunden'; mvId: string; monate: number })
  | (BefehlBasis & { typ: 'kuendigenWegenVerzug'; mvId: string })
  | (BefehlBasis & { typ: 'raeumungsklage'; mvId: string })
  /**
   * Mieterhöhung (02 §2.8, Z9): vormerken (Versand mit dem Monatswechsel, über dem Maximum verweigert, nie gekappt)
   * und Klage auf Zustimmung nach einer Ablehnung.
   */
  | (BefehlBasis & {
      typ: 'mieterhoehungVormerken';
      mvId: string;
      betragCent: number;
      grundlage: ErhoehungsGrundlage;
    })
  | (BefehlBasis & { typ: 'mieterhoehungKlage'; mvId: string })
  /**
   * Betriebskosten (02 §2.9, Z10): Abrechnung erstellen (prüfen oder 1:1 aus der WEG-Abrechnung), Versand vormerken (wirkt
   * nach „Weiter“) und Vorauszahlung nach der Abrechnung anpassen (§ 560 Abs. 4 BGB, ab dem Folgemonat).
   */
  | (BefehlBasis & { typ: 'nkaErstellen'; abrechnungId: string; modus: NkaModus })
  | (BefehlBasis & { typ: 'nkaVersenden'; abrechnungId: string })
  | (BefehlBasis & { typ: 'vorauszahlungAnpassen'; mvId: string; betragCent: number })
  /**
   * Versicherungen (02 §2.12, Z11): Police abschließen (`summeAnteilBp` = Anteil am Neuwert, unter 100 % ist Unterversicherung)
   * oder kündigen, Leerstand melden (Obliegenheit), Schaden melden (Deckungsprüfung, Regulierung nach der Bearbeitungsdauer)
   * oder selbst tragen.
   */
  | (BefehlBasis & { typ: 'policeAbschliessen'; objektId: string; art: PoliceArt; summeAnteilBp: number })
  | (BefehlBasis & { typ: 'policeKuendigen'; policeId: string })
  | (BefehlBasis & { typ: 'leerstandMelden'; objektId: string })
  | (BefehlBasis & { typ: 'schadenMelden'; schadenId: string })
  | (BefehlBasis & { typ: 'schadenSelbstTragen'; schadenId: string })
  /**
   * Maßnahmen (02 §2.11, Z11): planen, Angebote einholen, beauftragen (bei vermieteter Modernisierung mit Ankündigung),
   * Modernisierungsumlage erklären (§ 559 ff.) und Notreparatur eines ausgefallenen Bauteils im Sondereigentum.
   */
  | (BefehlBasis & { typ: 'massnahmePlanen'; objektId: string; bauteil: BauteilTyp; umfang: MassnahmeUmfang })
  | (BefehlBasis & { typ: 'angeboteEinholen'; projektId: string })
  | (BefehlBasis & { typ: 'beauftragen'; projektId: string; angebotNr: number })
  | (BefehlBasis & { typ: 'umlageErklaeren'; projektId: string; verfahren: UmlageVerfahren })
  | (BefehlBasis & { typ: 'bauteilNotreparatur'; objektId: string; bauteil: BauteilTyp })
  /**
   * Steuer (02 §2.13, Z12): Erklärung eines Jahres abgeben (der Bescheid folgt nach der Bearbeitungsdauer), die Kaufpreisaufteilung
   * des Objekts setzen (vor der ersten Erklärung, die das Objekt enthält) und Variante und Grenzsteuersatz der Rechnung wählen.
   */
  | (BefehlBasis & { typ: 'steuererklaerungAbgeben'; jahr: number })
  | (BefehlBasis & { typ: 'kaufpreisaufteilungSetzen'; objektId: string; bodenanteilBp: number })
  | (BefehlBasis & { typ: 'grenzsteuersatzSetzen'; variante: Variante; grenzsteuersatzBp: number })
  /** Debrief (03 S-36, Z12): später fortsetzen, überspringen, Vorsatz speichern (schließt den Debrief ab). */
  | (BefehlBasis & { typ: 'debriefPausieren'; jahr: number; karte: number })
  | (BefehlBasis & { typ: 'debriefUeberspringen'; jahr: number })
  | (BefehlBasis & { typ: 'vorsatzSpeichern'; jahr: number; vorsatz: string })
  /** WEG (02 §2.10, Z10): Stimme zu einem Beschluss der Eigentümerversammlung. */
  /** Delegation (02 §2.7, Z13): Verwalter für ein Objekt beauftragen oder nach der Mindestlaufzeit kündigen. */
  | (BefehlBasis & { typ: 'delegieren'; objektId: string; rolle: Rolle })
  | (BefehlBasis & { typ: 'delegationKuendigen'; objektId: string })
  /** Netzwerk (02 §2.7): Treffen mit einem Makler, Bankberater oder Handwerker (`kontaktId`, z. B. `MAKLER-R01`). */
  | (BefehlBasis & { typ: 'netzwerkPflegen'; kontaktId: string })
  /** Bewertung (02 §2.16, Z16): Verkehrswertgutachten für ein Objekt (Honorar, ein Monat; deckt nur auf, ändert den Wert nie, INV-16). */
  | (BefehlBasis & { typ: 'gutachtenBeauftragen'; objektId: string })
  /**
   * Verkauf (02 §2.16, Z16): Verkauf starten (Kanal Makler oder Privat, Listenpreis, optional Mindestpreis), Listenpreis ändern,
   * ein Gebot annehmen (unumkehrbar), Verkauf vor der Beurkundung abbrechen.
   */
  | (BefehlBasis & {
      typ: 'verkaufStarten';
      objektId: string;
      kanal: Kanal;
      listenpreisCent: number;
      mindestpreisCent?: number;
    })
  | (BefehlBasis & { typ: 'preisAendern'; vorgangId: string; listenpreisCent: number })
  | (BefehlBasis & { typ: 'angebotAnnehmen'; vorgangId: string; geboteId: string })
  | (BefehlBasis & { typ: 'verkaufAbbrechen'; vorgangId: string })
  /**
   * Krise (02 §2.17, Z17): Zahlungspriorität setzen, Option annehmen oder ablehnen (`NICHTS` lehnt alle offenen ab), ein Darlehen
   * stunden, ein Objekt freihändig verkaufen (Notverkauf mit Abschlag).
   */
  | (BefehlBasis & { typ: 'prioritaetSetzen'; reihenfolge: Glaeubiger[] })
  | (BefehlBasis & { typ: 'optionWaehlen'; optionId: OptionId | 'NICHTS'; annehmen: boolean })
  | (BefehlBasis & { typ: 'stundungBeantragen'; darlehenId: string })
  | (BefehlBasis & { typ: 'freihandverkauf'; objektId: string })
  | (BefehlBasis & { typ: 'wegAbstimmen'; wegId: string; beschlussId: string; stimme: Stimme })
  | (BefehlBasis & {
      typ: 'mietvertragSchliessen';
      einheitId: string;
      bewerberId: string;
      kaltmieteCent: number;
      bkVorauszahlungCent: number;
      kautionCent: number;
      beginn: MonthIndex;
    });

export type BefehlTyp = Befehl['typ'];

const MONATSBERICHT_MODI: readonly MonatsberichtModus[] = ['IMMER', 'AUFFAELLIG', 'NIE'];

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
  | 'MODUS_UNGUELTIG'
  | 'BEREITS_GEMERKT'
  | 'NICHT_GEMERKT'
  | 'NOTIZ_ZU_LANG'
  | 'NOTIZ_LEER'
  | 'SUCHAUFTRAG_UNGUELTIG'
  | 'SUCHAUFTRAG_UNBEKANNT'
  | 'SUCHAUFTRAG_DOPPELT'
  | 'SUCHAUFTRAEGE_VOLL'
  | 'ANNAHME_UNGUELTIG'
  | 'ZIEL_UNGUELTIG'
  | 'ZIEL_UNBEKANNT'
  | 'ZIEL_DOPPELT'
  | 'ZIELE_VOLL'
  | 'OBJEKT_UNBEKANNT'
  | 'VERKAUF_UNBEKANNT'
  | 'VERKAUF_LAEUFT'
  | 'KRISE_VORBEI'
  | 'KRISE_NICHT_AKTIV'
  | 'PRIORITAET_UNGUELTIG'
  | 'OPTION_ENTSCHIEDEN'
  | 'OPTION_BRAUCHT_ZIEL'
  | 'STUNDUNG_LAEUFT'
  | 'VERKAUF_PHASE'
  | 'VERKAUF_KANAL'
  | 'GEBOT_UNBEKANNT'
  | 'DEAL_UNBEKANNT'
  | 'DEAL_EXISTIERT'
  | 'DEAL_BEENDET'
  | 'GEBOT_OFFEN'
  | 'EINIGUNG_BESTEHT'
  | 'KEINE_EINIGUNG'
  | 'KEIN_GEGENANGEBOT'
  | 'FRIST_ABGELAUFEN'
  | 'JAHRESABSCHLUSS_UNBEKANNT'
  | 'KARTE_UNGUELTIG'
  | 'VORSATZ_UNGUELTIG'
  | 'ENTWURF_FEHLT'
  | 'BEREITS_BEURKUNDET'
  | 'KAUFPREIS_BEZAHLT'
  | 'WELT_FEHLT'
  | 'ANTRAG_UNBEKANNT'
  | 'ANTRAG_EXISTIERT'
  | 'BANK_UNBEKANNT'
  | 'WUNSCH_UNGUELTIG'
  | 'UNTERLAGEN_UNBEKANNT'
  | 'KEINE_RUECKFRAGE'
  | 'KEIN_ANGEBOT'
  | 'ZUSAGE_VORHANDEN'
  | 'RAHMEN_GEKUENDIGT'
  | 'DISPO_GENUTZT'
  | 'EINHEIT_UNBEKANNT'
  | 'EINHEIT_STATUS'
  | 'KANAL_UNGUELTIG'
  | 'STAFFEL_UNGUELTIG'
  | 'MIETE_UEBER_GRENZE'
  | 'BEWERBER_UNBEKANNT'
  | 'PRUEFUNG_UNGUELTIG'
  | 'KAUTION_ZU_HOCH'
  | 'BEGINN_UNGUELTIG'
  | 'MIETVERTRAG_UNBEKANNT'
  | 'ESKALATION_STUFE'
  | 'KEIN_RUECKSTAND'
  | 'FRIST_NICHT_ERREICHT'
  | 'RUECKSTAND_ZU_GERING'
  | 'MONATE_UNGUELTIG'
  | 'ERHOEHUNG_UNZULAESSIG'
  | 'BETRAG_UEBER_MAXIMUM'
  | 'ABRECHNUNG_UNBEKANNT'
  | 'ABRECHNUNG_STATUS'
  | 'WEG_UNBEKANNT'
  | 'BESCHLUSS_UNBEKANNT'
  | 'ABSTIMMUNG_GESCHLOSSEN'
  | 'STIMME_UNGUELTIG'
  | 'POLICE_ART_UNGUELTIG'
  | 'POLICE_EXISTIERT'
  | 'POLICE_UNBEKANNT'
  | 'POLICE_WEG'
  | 'POLICE_GEKUENDIGT'
  | 'LEERSTAND_GEMELDET'
  | 'SCHADEN_UNBEKANNT'
  | 'SCHADEN_STATUS'
  | 'GEBAEUDE_UNBEKANNT'
  | 'BAUTEIL_GEMEINSCHAFT'
  | 'BAUTEIL_NICHT_DEFEKT'
  | 'PROJEKT_EXISTIERT'
  | 'PROJEKT_UNBEKANNT'
  | 'PROJEKT_STATUS'
  | 'PROJEKT_ANGEBOT_UNBEKANNT'
  | 'UMLAGE_UNZULAESSIG'
  | 'STEUERJAHR_UNBEKANNT'
  | 'STEUERJAHR_STATUS'
  | 'BODENANTEIL_UNGUELTIG'
  | 'AUFTEILUNG_GESPERRT'
  | 'GRENZSTEUERSATZ_UNGUELTIG'
  | 'AP_REICHT_NICHT'
  | 'ROLLE_UNGUELTIG'
  | 'DELEGATION_EXISTIERT'
  | 'DELEGATION_UNBEKANNT'
  | 'VERTRAG_LAEUFT'
  | 'DARLEHEN_UNBEKANNT'
  | 'DARLEHEN_STATUS'
  | 'UEBER_RECHT'
  | 'ANSCHLUSS_GEWAEHLT'
  | 'ANSCHLUSS_GESPERRT'
  | 'GUTACHTEN_GUELTIG'
  | 'MANGEL_UNBEKANNT'
  | 'MANGEL_IN_ARBEIT'
  | 'KONTAKT_UNBEKANNT'
  | 'KONTAKT_PAUSE'
  | 'KEIN_TERMIN'
  | 'STELLE_UNBEKANNT'
  | 'STELLE_GESEHEN'
  | 'STELLE_UNGESEHEN'
  | 'STELLE_OHNE_ZEICHEN'
  | 'CHECKLISTE_GESPERRT'
  | 'KEIN_STAPEL'
  | 'DOKUMENT_UNBEKANNT'
  | 'DOKUMENT_GELESEN'
  | 'DOKUMENT_UNGELESEN'
  | 'SCHON_ANGERUFEN'
  | 'KEIN_ANRUF'
  | 'FRAGE_UNBEKANNT'
  | 'FRAGE_GESTELLT'
  | 'FRAGEN_VERBRAUCHT'
  | 'EINZUG_NUR_WOHNUNG'
  | 'LEBENSEREIGNIS_NICHT_OFFEN'
  | 'EINZUG_NICHT_LEER'
  | 'EINZUG_SCHON_EIGENTUM'
  | 'EINZUG_ANDERE_REGION';

export interface Fehler {
  code: FehlerCode;
  params: Record<string, number | string>;
}

/** Prüfschritt eines Befehls. */
export const PRUEF_BEFEHL: Readonly<
  Record<'besichtigungBuchen' | 'unterlagenAnfordern' | 'gutachterBestellen', PruefArt>
> = {
  besichtigungBuchen: 'BESICHTIGUNG',
  unterlagenAnfordern: 'UNTERLAGEN',
  gutachterBestellen: 'GUTACHTER',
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

/**
 * Entscheidungsdialog: Annehmen eines Gegenangebots des Verkäufers sowie Annehmen oder Ablehnen eines Kreditangebots
 * sind dieselben Schritte wie die Befehle (die markieren die Nachricht selbst). Sonst null (nur Nachricht entscheiden).
 */
export function folgebefehl(
  n: Nachricht,
  optionId: string,
  b: BefehlBasis,
  welt: Welt | null = null,
): Befehl | null {
  // Der Katalog hat Vorrang (02 §2.15, Z11); ohne Katalog oder ohne Eintrag gelten die Zuordnungen von Z7 bis Z10.
  const katalog = katalogBefehl(welt, n, optionId, b);
  if (katalog !== undefined) return katalog;
  if (n.code === 'VERKAEUFER_ANTWORT' && optionId === 'annehmen' && typeof n.params.dealId === 'string')
    return { ...b, typ: 'gegenangebotAnnehmen', dealId: n.params.dealId };
  if (n.code === 'BANK_ANTWORT' && typeof n.params.antragId === 'string') {
    if (optionId === 'annehmen') return { ...b, typ: 'kreditangebotAnnehmen', antragId: n.params.antragId };
    if (optionId === 'ablehnen') return { ...b, typ: 'kreditangebotAblehnen', antragId: n.params.antragId };
  }
  if (n.code === 'MIETERHOEHUNG_ABGELEHNT' && typeof n.params.mvId === 'string' && optionId === 'klage')
    return { ...b, typ: 'mieterhoehungKlage', mvId: n.params.mvId };
  if ((n.code === 'MIETER_VERZUG' || n.code === 'MIETER_AUSFALL') && typeof n.params.mvId === 'string') {
    const mvId = n.params.mvId;
    if (optionId === 'mahnen') return { ...b, typ: 'mahnen', mvId };
    if (optionId === 'stunden')
      return {
        ...b,
        typ: 'stunden',
        mvId,
        monate: Number(n.params.stundungMonate ?? pw('lease.stundung.monateStandard')),
      };
    if (optionId === 'kuendigen') return { ...b, typ: 'kuendigenWegenVerzug', mvId };
    if (optionId === 'raeumungsklage') return { ...b, typ: 'raeumungsklage', mvId };
  }
  if (
    n.code === 'WEG_EINLADUNG' &&
    typeof n.params.wegId === 'string' &&
    typeof n.params.beschlussId === 'string'
  ) {
    const stimmen: Record<string, Stimme> = {
      zustimmen: 'ZUSTIMMEN',
      ablehnen: 'ABLEHNEN',
      enthalten: 'ENTHALTEN',
    };
    const stimme = stimmen[optionId];
    if (stimme)
      return { ...b, typ: 'wegAbstimmen', wegId: n.params.wegId, beschlussId: n.params.beschlussId, stimme };
  }
  return null;
}

function nachricht(stand: Spielstand, id: string): Nachricht | undefined {
  return Object.hasOwn(stand.posteingang, id) ? stand.posteingang[id] : undefined;
}

/** AP-Kosten des Befehls; bei einer Ereignis-Entscheidung zählt der Folgebefehl (Z13, INV-31). */
export function apKostenVon(stand: Spielstand, b: Befehl, welt: Welt | null = null): number {
  if (b.typ !== 'ereignisEntscheiden') return apKosten(b);
  const n = nachricht(stand, b.nachrichtId);
  return apKosten(b, n ? folgebefehl(n, b.optionId, b, welt) : null);
}

/** Prüft zuerst die Fachregeln, dann das Zeitbudget (INV-31: über Budget verweigert, nie gekappt). */
export function validieren(stand: Spielstand, b: Befehl, welt: Welt | null = null): Fehler | null {
  return validiereFachlich(stand, b, welt) ?? apPruefen(stand, apKostenVon(stand, b, welt));
}

/** Die Welt (statische Regionaldaten) brauchen `dealStarten` (Reservationspreis) und `beurkunden` (Nebenkosten). */
export function validiereFachlich(stand: Spielstand, b: Befehl, welt: Welt | null = null): Fehler | null {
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
      const folge = folgebefehl(n, b.optionId, b, welt);
      return folge === null ? null : validiereFachlich(stand, folge, welt);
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
    case 'monatsberichtSetzen': {
      if (!MONATSBERICHT_MODI.includes(b.modus))
        return { code: 'MODUS_UNGUELTIG', params: { modus: String(b.modus) } };
      return null;
    }
    case 'reserveSchwelleSetzen': {
      if (!Number.isSafeInteger(b.betragCent) || b.betragCent < 0) {
        return { code: 'BETRAG_UNGUELTIG', params: { betragCent: b.betragCent } };
      }
      return null;
    }
    case 'tagebuchNotiz': {
      if (b.objektId !== undefined && !Object.hasOwn(stand.objekte, b.objektId))
        return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
      if (b.text.trim().length === 0) return { code: 'NOTIZ_LEER', params: {} };
      if (b.text.length > 500) return { code: 'NOTIZ_ZU_LANG', params: { max: 500 } };
      return null;
    }
    case 'annahmenUebernehmen': {
      const { mietausfallBp: m, nichtUmlagefJeM2Cent: n } = b.annahmen;
      if (m !== undefined && !(Number.isInteger(m) && m >= 0 && m <= 5_000))
        return { code: 'ANNAHME_UNGUELTIG', params: { feld: 'mietausfallBp' } };
      if (n !== undefined && !(Number.isInteger(n) && n >= 0 && n <= 2_000))
        return { code: 'ANNAHME_UNGUELTIG', params: { feld: 'nichtUmlagefJeM2Cent' } };
      return null;
    }
    case 'kaufReviewAbschliessen': {
      if (!Object.hasOwn(stand.review, b.objektId))
        return { code: 'OBJEKT_UNBEKANNT', params: { objektId: b.objektId } };
      if ((b.notiz ?? '').length > 500) return { code: 'NOTIZ_ZU_LANG', params: { max: 500 } };
      return null;
    }
    case 'dealStarten':
    case 'kaufangebot':
    case 'gegenangebotAnnehmen':
    case 'beurkunden':
    case 'dealAbbrechen':
      return dealFehler(stand, b, welt);
    case 'kreditanfrage':
    case 'unterlagenNachreichen':
    case 'kreditangebotAnnehmen':
    case 'kreditangebotAblehnen':
      return bankFehler(stand, b, welt);
    case 'bestaetigungAnfragen':
    case 'rahmenKuendigen':
      return gespraechFehler(stand, b);
    case 'sondertilgungVormerken':
    case 'anschlussWaehlen':
      return darlehenFehler(stand, b, welt);
    case 'inserieren':
    case 'bewerberPruefen':
    case 'mietvertragSchliessen':
      return vermietungFehler(stand, b, welt);
    case 'mahnen':
    case 'abmahnen':
    case 'stunden':
    case 'kuendigenWegenVerzug':
    case 'raeumungsklage':
      return eskalationFehler(stand, b);
    case 'mieterhoehungVormerken':
    case 'mieterhoehungKlage':
      return erhoehungFehler(stand, b, welt);
    case 'nkaErstellen':
    case 'nkaVersenden':
    case 'vorauszahlungAnpassen':
      return abrechnungsFehler(stand, b);
    case 'steuererklaerungAbgeben':
    case 'kaufpreisaufteilungSetzen':
    case 'grenzsteuersatzSetzen':
      return steuerFehler(stand, b);
    case 'debriefPausieren':
    case 'debriefUeberspringen':
    case 'vorsatzSpeichern':
      return debriefFehler(stand, b);
    case 'zielSetzen':
    case 'zielAendern':
      return zielFehler(stand, b);
    case 'wegAbstimmen':
      return wegFehler(stand, b);
    case 'netzwerkPflegen':
      return netzwerkFehler(stand, b);
    case 'gutachtenBeauftragen':
      return gutachtenFehler(stand, b, welt);
    case 'mangelBeheben':
      return mangelFehler(stand, b);
    case 'verkaufStarten':
    case 'preisAendern':
    case 'angebotAnnehmen':
    case 'verkaufAbbrechen':
      return verkaufsFehler(stand, b);
    case 'prioritaetSetzen':
    case 'optionWaehlen':
    case 'stundungBeantragen':
    case 'freihandverkauf':
      return krisenFehler(stand, b, welt);
    case 'delegieren':
    case 'delegationKuendigen':
      return delegationsFehler(stand, b);
    case 'policeAbschliessen':
    case 'policeKuendigen':
    case 'leerstandMelden':
    case 'schadenMelden':
    case 'schadenSelbstTragen':
      return versicherungsFehler(stand, b);
    case 'massnahmePlanen':
    case 'angeboteEinholen':
    case 'beauftragen':
    case 'umlageErklaeren':
    case 'bauteilNotreparatur':
      return gebaeudeFehler(stand, b);
    case 'merken':
    case 'entmerken':
      return merkFehler(stand, b.typ, b.angebotId);
    case 'merkNotiz':
      return merkFehler(stand, b.typ, b.angebotId, b.text);
    case 'suchauftragAnlegen':
    case 'suchauftragAendern':
    case 'suchauftragLoeschen':
      return suchauftragFehler(stand, b, welt);
    case 'besichtigungBuchen':
    case 'unterlagenAnfordern':
    case 'gutachterBestellen':
      return pruefFehler(stand, b.angebotId, PRUEF_BEFEHL[b.typ]);
    case 'stelleAnsehen':
    case 'genauerHinsehen':
    case 'stelleAnstreichen':
    case 'rundgangBeenden':
      return rundgangFehler(stand, b);
    case 'dokumentLesen':
    case 'dokumentAnstreichen':
    case 'dokumenteAbschliessen':
      return dokumentFehler(stand, b);
    case 'verkaeuferAnrufen':
    case 'frageStellen':
      return telefonFehler(stand, b);
    case 'selbstEinziehen':
    case 'ausziehen':
      return wohnFehler(stand, b);
    case 'lebensereignis':
      return lebensFehler(stand, b);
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
export function anwenden(stand: Spielstand, b: Befehl, welt: Welt | null = null): Spielstand {
  const fehler = validieren(stand, b, welt);
  if (fehler) throw new BefehlFehler(fehler);
  const kosten = apKostenVon(stand, b, welt);
  const neu = wende(stand, b, welt);
  return {
    ...neu,
    zeit: { ...neu.zeit, apFrei: neu.zeit.apFrei - kosten },
    uhr: { ...neu.uhr, befehlNr: neu.uhr.befehlNr + 1 },
    befehlslog: [...neu.befehlslog, b],
  };
}

/** Wirkung eines (validierten) Befehls ohne Befehlsnummer und Log. */
export function wendeBefehl(stand: Spielstand, b: Befehl, welt: Welt | null): Spielstand {
  return wende(stand, b, welt);
}

function wende(stand: Spielstand, b: Befehl, welt: Welt | null): Spielstand {
  let neu: Spielstand;
  switch (b.typ) {
    case 'nachrichtLesen': {
      const n = stand.posteingang[b.nachrichtId] as Nachricht;
      neu = mitNachricht(stand, { ...n, gelesen: true });
      break;
    }
    case 'ereignisEntscheiden': {
      const n = stand.posteingang[b.nachrichtId] as Nachricht;
      const folge = folgebefehl(n, b.optionId, b, welt);
      const entschieden = (x: Spielstand): Spielstand => {
        const aktuell = x.posteingang[n.id] as Nachricht;
        return aktuell.status === 'OFFEN'
          ? mitNachricht(x, {
              ...aktuell,
              gelesen: true,
              gewaehlt: b.optionId,
              status: 'ENTSCHIEDEN',
              stoppt: false,
            })
          : x;
      };
      // Die Wirkung eines Katalogbefehls kennt die Nachricht nicht; die Entscheidung gilt danach in jedem Fall als getroffen.
      neu = folge === null ? entschieden(stand) : entschieden(wende(stand, folge, welt));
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
    case 'monatsberichtSetzen': {
      neu = { ...stand, einstellungen: { ...stand.einstellungen, monatsbericht: b.modus } };
      break;
    }
    case 'reserveSchwelleSetzen': {
      neu = { ...stand, einstellungen: { ...stand.einstellungen, reserveSchwelleCent: b.betragCent } };
      break;
    }
    case 'tagebuchNotiz': {
      const eintrag = {
        monat: stand.uhr.monat,
        text: b.text.trim(),
        ...(b.objektId !== undefined ? { objektId: b.objektId } : {}),
      };
      neu = { ...stand, tagebuch: [...(stand.tagebuch ?? []), eintrag] };
      break;
    }
    case 'annahmenUebernehmen': {
      neu = {
        ...stand,
        einstellungen: {
          ...stand.einstellungen,
          annahmen: { ...stand.einstellungen.annahmen, ...b.annahmen },
        },
      };
      break;
    }
    case 'kaufReviewAbschliessen': {
      const alt = stand.review[b.objektId];
      neu = {
        ...stand,
        review: {
          ...stand.review,
          [b.objektId]: {
            faellig: alt?.faellig ?? stand.uhr.monat,
            gesehen: true,
            ...(b.notiz ? { notiz: b.notiz } : {}),
          },
        },
      };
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
    case 'suchauftragAnlegen':
    case 'suchauftragAendern':
    case 'suchauftragLoeschen': {
      neu = wendeSuchbefehlAn(stand, b);
      break;
    }
    case 'dealStarten':
    case 'kaufangebot':
    case 'gegenangebotAnnehmen':
    case 'beurkunden':
    case 'dealAbbrechen': {
      neu = wendeDealBefehlAn(stand, b, welt);
      break;
    }
    case 'kreditanfrage':
    case 'unterlagenNachreichen':
    case 'kreditangebotAnnehmen':
    case 'kreditangebotAblehnen': {
      neu = wendeBankBefehlAn(stand, b, welt);
      break;
    }
    case 'bestaetigungAnfragen':
    case 'rahmenKuendigen': {
      neu = wendeGespraechBefehlAn(stand, b, welt);
      break;
    }
    case 'sondertilgungVormerken':
    case 'anschlussWaehlen': {
      neu = wendeDarlehenBefehlAn(stand, b, welt);
      break;
    }
    case 'inserieren':
    case 'bewerberPruefen':
    case 'mietvertragSchliessen': {
      neu = wendeVermietungBefehlAn(stand, b);
      break;
    }
    case 'mahnen':
    case 'abmahnen':
    case 'stunden':
    case 'kuendigenWegenVerzug':
    case 'raeumungsklage': {
      neu = wendeEskalationBefehlAn(stand, b);
      break;
    }
    case 'mieterhoehungVormerken':
    case 'mieterhoehungKlage': {
      neu = wendeErhoehungBefehlAn(stand, b);
      break;
    }
    case 'nkaErstellen':
    case 'nkaVersenden':
    case 'vorauszahlungAnpassen': {
      neu = wendeAbrechnungsBefehlAn(stand, b);
      break;
    }
    case 'policeAbschliessen':
    case 'policeKuendigen':
    case 'leerstandMelden':
    case 'schadenMelden':
    case 'schadenSelbstTragen': {
      neu = wendeVersicherungsBefehlAn(stand, b);
      break;
    }
    case 'massnahmePlanen':
    case 'angeboteEinholen':
    case 'beauftragen':
    case 'umlageErklaeren':
    case 'bauteilNotreparatur': {
      neu = wendeGebaeudeBefehlAn(stand, b);
      break;
    }
    case 'steuererklaerungAbgeben':
    case 'kaufpreisaufteilungSetzen':
    case 'grenzsteuersatzSetzen': {
      neu = wendeSteuerBefehlAn(stand, b);
      break;
    }
    case 'zielSetzen':
    case 'zielAendern': {
      neu = wendeZielBefehlAn(stand, b);
      break;
    }
    case 'debriefPausieren':
    case 'debriefUeberspringen':
    case 'vorsatzSpeichern': {
      neu = wendeDebriefBefehlAn(stand, b);
      break;
    }
    case 'wegAbstimmen': {
      neu = wendeWegBefehlAn(stand, b);
      break;
    }
    case 'netzwerkPflegen': {
      neu = wendeNetzwerkBefehlAn(stand, b);
      break;
    }
    case 'gutachtenBeauftragen': {
      neu = wendeGutachtenBefehlAn(stand, b, welt);
      break;
    }
    case 'mangelBeheben': {
      neu = wendeMangelBefehlAn(stand, b);
      break;
    }
    case 'verkaufStarten':
    case 'preisAendern':
    case 'angebotAnnehmen':
    case 'verkaufAbbrechen': {
      neu = wendeVerkaufsBefehlAn(stand, b);
      break;
    }
    case 'prioritaetSetzen':
    case 'optionWaehlen':
    case 'stundungBeantragen':
    case 'freihandverkauf': {
      neu = wendeKrisenBefehlAn(stand, b, welt);
      break;
    }
    case 'delegieren':
    case 'delegationKuendigen': {
      neu = wendeDelegationsBefehlAn(stand, b);
      break;
    }
    case 'besichtigungBuchen':
    case 'unterlagenAnfordern':
    case 'gutachterBestellen': {
      neu = beauftrage(stand, b.angebotId, PRUEF_BEFEHL[b.typ]);
      break;
    }
    case 'stelleAnsehen':
    case 'genauerHinsehen':
    case 'stelleAnstreichen':
    case 'rundgangBeenden': {
      neu = wendeRundgangAn(stand, b);
      break;
    }
    case 'dokumentLesen':
    case 'dokumentAnstreichen':
    case 'dokumenteAbschliessen': {
      neu = wendeDokumentAn(stand, b);
      break;
    }
    case 'verkaeuferAnrufen':
    case 'frageStellen': {
      neu = wendeTelefonAn(stand, b);
      break;
    }
    case 'selbstEinziehen':
    case 'ausziehen': {
      neu = wendeWohnBefehlAn(stand, b);
      break;
    }
    case 'lebensereignis': {
      neu = wendeLebensBefehlAn(stand, b);
      break;
    }
  }
  return neu;
}
