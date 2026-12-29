/**
 * Befehlskatalog (02 §1.4, INV-06): Welche Befehle setzen eine Undo-Barriere? Befehle mit Informationsgewinn oder
 * Gegenreaktion eines Akteurs sind irreversibel, sonst wäre die Information per Undo gratis.
 * Die Funktionsform bekommt den Stand NACH dem Befehl (die Nachrichten bleiben dort auffindbar).
 */
import type { Spielstand } from '../speichern/spielstand.ts';
import { type Befehl, type BefehlTyp, folgebefehl } from './befehle.ts';

export interface KatalogEintrag {
  irreversibel: boolean | ((s: Spielstand, b: Befehl) => boolean);
  /** Kein eigener Schritt für „Rückgängig“: Eine Nachricht zu öffnen ist keine Entscheidung. */
  still?: true;
  /** Im Lernmodus kein Entscheidungspunkt vor diesem Befehl (Stand VOR dem Befehl). Sonst verdrängen 14 Blicke alle anderen (ZR). */
  ohneCheckpoint?: (s: Spielstand, b: Befehl) => boolean;
}

export const KATALOG: Readonly<Record<BefehlTyp, KatalogEintrag>> = {
  nachrichtLesen: { irreversibel: false, still: true },
  /** Der Entscheidungsdialog löst bei Verkäuferantwort und Bankangebot die jeweiligen Befehle aus. */
  ereignisEntscheiden: {
    irreversibel: (s, b) => {
      if (b.typ !== 'ereignisEntscheiden') return false;
      const n = Object.hasOwn(s.posteingang, b.nachrichtId) ? s.posteingang[b.nachrichtId] : undefined;
      if (!n) return false;
      const folge = folgebefehl(n, b.optionId, b);
      return folge !== null && istIrreversibel(s, folge);
    },
  },
  lebenshaltungAnpassen: { irreversibel: false },
  hilfestufeSetzen: { irreversibel: false },
  monatsberichtSetzen: { irreversibel: false },
  reserveSchwelleSetzen: { irreversibel: false },
  kaufReviewAbschliessen: { irreversibel: false },
  tagebuchNotiz: { irreversibel: false },
  annahmenUebernehmen: { irreversibel: false },
  zielSetzen: { irreversibel: false },
  zielAendern: { irreversibel: false },
  /** Z13: Verträge mit Verwaltern verraten nichts, Rückgängig stellt den alten Vertrag und die AP wieder her. */
  delegieren: { irreversibel: false },
  delegationKuendigen: { irreversibel: false },
  /** Z29: Ein- und Ausziehen verraten nichts. */
  selbstEinziehen: { irreversibel: false },
  lebensereignis: { irreversibel: false },
  ausziehen: { irreversibel: false },
  /** Z16: Ein Gutachten deckt Information auf und kostet Honorar: nicht per Undo zurückzunehmen (INV-06). */
  gutachtenBeauftragen: { irreversibel: true },
  /** Z16: Verkaufen und Preis ändern verraten nichts bis „Weiter“ (die Käufer würfeln erst im Monatswechsel); die Annahme löst die Gegenreaktion des Käufers aus. */
  verkaufStarten: { irreversibel: false },
  preisAendern: { irreversibel: false },
  /** Z17: Alle Folgen der Krisenbefehle stehen vorab in `krisenOptionen` (INV-08); die Bank würfelt dabei nicht. Der Freihandverkauf legt wie ein Verkauf einen Vorgang an, den „Rückgängig“ wieder entfernt. */
  prioritaetSetzen: { irreversibel: false },
  optionWaehlen: { irreversibel: false },
  stundungBeantragen: { irreversibel: false },
  freihandverkauf: { irreversibel: false },
  /** Ein Treffen verrät nichts: Hinweise würfelt erst der Monatswechsel. */
  netzwerkPflegen: { irreversibel: false },
  angebotAnnehmen: { irreversibel: true },
  verkaufAbbrechen: { irreversibel: true },
  merken: { irreversibel: false },
  entmerken: { irreversibel: false },
  merkNotiz: { irreversibel: false },
  suchauftragAnlegen: { irreversibel: false },
  suchauftragAendern: { irreversibel: false },
  suchauftragLoeschen: { irreversibel: false },
  /** Z27: Der Anruf allein verrät nichts, erst die Antwort. Nur vor der ersten entsteht ein Entscheidungspunkt. */
  verkaeuferAnrufen: { irreversibel: false },
  frageStellen: {
    irreversibel: true,
    ohneCheckpoint: (s, b) =>
      b.typ === 'frageStellen' && (s.wissen[b.angebotId]?.telefonat?.gefragt.length ?? 0) > 0,
  },
  besichtigungBuchen: { irreversibel: true },
  unterlagenAnfordern: { irreversibel: true },
  gutachterBestellen: { irreversibel: true },
  /** ZR: Ein Blick gibt Information. Nur vor dem ersten Blick eines Termins entsteht ein Entscheidungspunkt. */
  stelleAnsehen: {
    irreversibel: true,
    ohneCheckpoint: (s, b) =>
      b.typ === 'stelleAnsehen' && Object.keys(s.wissen[b.angebotId]?.rundgang?.gesehen ?? {}).length > 0,
  },
  genauerHinsehen: { irreversibel: true, ohneCheckpoint: () => true },
  stelleAnstreichen: { irreversibel: false },
  rundgangBeenden: { irreversibel: (_s, b) => b.typ === 'rundgangBeenden' && b.checkliste === true },
  /** Z25: Ein geöffnetes Dokument ist gelesen. Nur vor dem ersten eines Stapels entsteht ein Entscheidungspunkt. */
  dokumentLesen: {
    irreversibel: true,
    ohneCheckpoint: (s, b) =>
      b.typ === 'dokumentLesen' && (s.wissen[b.angebotId]?.dokumente?.gelesen.length ?? 0) > 0,
  },
  dokumentAnstreichen: { irreversibel: false },
  /** Z25: Mit dem Abschluss kommt die Auflösung. */
  dokumenteAbschliessen: {
    irreversibel: true,
    ohneCheckpoint: (_s, b) => b.typ === 'dokumenteAbschliessen' && b.checkliste !== true,
  },
  /** ZF: Kosten und Dauer stehen in der Vorschau, es fällt kein Wurf. */
  mangelBeheben: { irreversibel: false },
  dealStarten: { irreversibel: false },
  kaufangebot: { irreversibel: true },
  gegenangebotAnnehmen: { irreversibel: true },
  beurkunden: { irreversibel: true },
  dealAbbrechen: { irreversibel: false },
  kreditanfrage: { irreversibel: true },
  /** Z24: Die Antwort verrät, womit die Bank rechnet (Informationsgewinn, INV-06). */
  bestaetigungAnfragen: { irreversibel: true },
  rahmenKuendigen: { irreversibel: false },
  unterlagenNachreichen: { irreversibel: false },
  kreditangebotAnnehmen: { irreversibel: false },
  kreditangebotAblehnen: { irreversibel: false },
  /** Z15: Beide Befehle rechnen deterministisch und zeigen ihre Wirkung vorab (INV-08); die Bank würfelt dabei nicht. */
  sondertilgungVormerken: { irreversibel: false },
  anschlussWaehlen: { irreversibel: false },
  /** Inserieren ist bis „Weiter“ umkehrbar; Prüfen deckt Merkmale auf (Informationsgewinn, INV-06). */
  inserieren: { irreversibel: false },
  bewerberPruefen: { irreversibel: true },
  mietvertragSchliessen: { irreversibel: false },
  /** Die Reaktion des Mieters fällt erst im Monatswechsel (Würfe je Monat): bis „Weiter“ kein Informationsgewinn. */
  mahnen: { irreversibel: false },
  abmahnen: { irreversibel: false },
  stunden: { irreversibel: false },
  kuendigenWegenVerzug: { irreversibel: false },
  raeumungsklage: { irreversibel: false },
  mieterhoehungVormerken: { irreversibel: false },
  mieterhoehungKlage: { irreversibel: false },
  /** Der Fehlerwurf der Abrechnung ist verdeckt und hängt nur an der Abrechnung, nicht an der Reihenfolge der Befehle. */
  nkaErstellen: { irreversibel: false },
  nkaVersenden: { irreversibel: false },
  vorauszahlungAnpassen: { irreversibel: false },
  /** Steuer (Z12): Die Veranlagung ist deterministisch und die Vorschau zeigt sie vorab; der Bescheidwurf hängt am Jahr, nicht an der Reihenfolge. */
  steuererklaerungAbgeben: { irreversibel: false },
  debriefPausieren: { irreversibel: false },
  debriefUeberspringen: { irreversibel: false },
  vorsatzSpeichern: { irreversibel: false },
  kaufpreisaufteilungSetzen: { irreversibel: false },
  grenzsteuersatzSetzen: { irreversibel: false },
  /** Die Stimme wirkt erst mit der Versammlung; das Ergebnis bleibt bis dahin verdeckt (kein Informationsgewinn). */
  wegAbstimmen: { irreversibel: false },
  /** Versicherungen (Z11): Die Deckung zeigt die Vorschau schon vor der Meldung (INV-08), die Meldung gibt keine Information preis. */
  policeAbschliessen: { irreversibel: false },
  policeKuendigen: { irreversibel: false },
  leerstandMelden: { irreversibel: false },
  schadenMelden: { irreversibel: false },
  schadenSelbstTragen: { irreversibel: false },
  /**
   * Maßnahmen (Z11): Die Würfel hängen an Projekt und Seed, nicht an der Reihenfolge der Befehle (Angebote) oder fallen erst
   * im Monatswechsel (Mehrkosten beim Baubeginn). Kein Befehl gibt Information preis, Undo ist also gefahrlos.
   */
  massnahmePlanen: { irreversibel: false },
  angeboteEinholen: { irreversibel: false },
  beauftragen: { irreversibel: false },
  umlageErklaeren: { irreversibel: false },
  bauteilNotreparatur: { irreversibel: false },
};

/** Setzt dieser Befehl eine Undo-Barriere? */
export function istIrreversibel(s: Spielstand, b: Befehl): boolean {
  const e = KATALOG[b.typ].irreversibel;
  return typeof e === 'function' ? e(s, b) : e;
}
