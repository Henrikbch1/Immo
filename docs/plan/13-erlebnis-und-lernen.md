# 13 – Erlebnis und Lernen: die Wohnung spürbar machen

**Stand:** 22.12.2026 · **Status: Vorschlag, noch nicht freigegeben** (Fragen Q19 bis Q22 in `../RUECKFRAGEN.md`).
**Auftrag:** Das Spiel soll sich anfühlen wie ein echter Immobilienkauf, Lust auf mehr machen und dir beibringen, woran
du eine gute Immobilie erkennst. Dazu Akademie und Szenarien ausbauen.
**Grundlage:** ein durchgespielter Kauf in der App (Seed `…0017`, Bremen, Stand `8abb2f9`), der Code von `sim-core`,
`01` §9 bis §15, `../research/13-…` §7, `../research/21-…` A1.1 und A6, IC-Vault `30-Wissen/Objektpruefung`,
`50-Prozesse`, `80-Fallstudien`.

Kennzeichnung wie in `01`: **[V]** im Vault belegt · **[A]** Design-Annahme · **[?]** Fachwissen, das vor dem Bau belegt werden muss.

---

## 1. Kurzfassung

Die Rechnung stimmt, aber es gibt keine Wohnung. Du kaufst „Eigentumswohnung mit 59,26 m²“: ohne Grundriss, ohne Haus,
ohne Verkäufer. Die Besichtigung ist ein Knopf, das Ergebnis eine Nachricht mit vier Sätzen. Und wer schlecht prüft,
bekommt dafür nie eine Rechnung.

Vier Dinge ändern das, in dieser Reihenfolge:

1. **Folgen:** Was du beim Kauf übersiehst, geht später wirklich kaputt und kostet Geld.
2. **Augen:** Du gehst durch die Wohnung und entscheidest, wo du hinschaust. Du liest Unterlagen, statt Ergebnisse zu bekommen.
3. **Auflösung:** Du erfährst, was aus den Wohnungen wurde, die du abgelehnt oder verpasst hast.
4. **Übung:** Die Akademie trainiert den Blick auf Objekte, nicht nur das Rechnen.

---

## 2. Befund: was heute fehlt

| # | Beobachtung | Beleg |
|---|---|---|
| F1 | **Verdeckte Mängel kosten nach dem Kauf nichts.** Feuchte, Sanierungsbedarf, Sonderumlage und Baulast wirken nur auf Preis und Marktwert. Es gibt keinen Schaden, keine Umlage, keine Reparatur. | Versuch mit 4 Seeds, 60 Monate: dieselbe Wohnung ohne Mängel und mit vier Mängeln zu je 40.000 € endet mit **demselben Kontostand auf den Cent**. `wahr.maengel` lesen nur `angebote`, `akquise/aufdeckung.ts` und `bewertung` |
| F2 | **Die geprüfte Heizung ist nicht die gekaufte.** Die Bauteile entstehen erst nach der Übergabe und werden neu gezogen, ohne Bezug zum gefundenen Mangel „Gewerke“. Dasselbe gilt für die Rücklage der WEG. | `gebaeude/engine.ts:29`, `weg/engine.ts:42` |
| F3 | **Der Jahresabschluss verrät verdeckte Mängel.** Er zeigt den wahren Marktwert, also sinkt dein Vermögen um einen Mangel, den du nie gefunden hast. Das widerspricht INV-09. | `zeit/jahresabschluss.ts`; im Versuch 250.557 € gegen 90.557 € Marktwert bei gleichem Wissen |
| F4 | **Besichtigen lohnt sich kaum.** Die Unterlagen (beim Makler kostenlos) belegen Fläche, Miete, Gewerke, WEG und Baulast. Nur für Mikrolage und Feuchteverdacht brauchst du den Termin. | `AUFDECKUNGSMATRIX`; der E2E-Test `kauf.spec.ts` kauft ohne Besichtigung |
| F5 | **Sackgasse Gutachten.** Bei Feuchte steht „Sicher klärt das erst ein Gutachten“, vor dem Kauf kannst du aber keins beauftragen. | `expose/ansicht.ts:188`, `PRUEF_ARTEN` |
| F6 | **Alle Exposés klingen gleich.** Es gibt sechs feste Sätze für 451 Angebote. Behoben in Z25: drei Fassungen je Satz. | `packages/content/daten/dokumente/expose.json` |
| F7 | **Menschen sind Nummern.** Bewerber heißen nach ihrer ID. Der Verkäufer hat im Kern ein Motiv (eilig, normal, testet den Preis, Erbe), davon erfährst du nichts. Gefundene Mängel sind kein Argument in der Verhandlung, obwohl `02` §2.4 das vorsieht. | `BewerberListe.tsx`, `angebote/typen.ts`, `akquise/verkaeufer.ts` |
| F8 | **Die Akademie lehrt Rechnen.** Von 23 Lektionen handeln höchstens fünf (17 bis 21) von Objekt, Standort oder Preis am Ort, keine zeigt eine Wohnung. Die Übung ist immer Regler plus eine Frage mit drei Antworten. | `packages/content/daten/lektionen`, `schema/lektion.ts` |

F1 bis F5 sind keine Gestaltungsfragen. Solange sie bestehen, lehrt das Spiel das Falsche: dass Prüfen egal ist.

---

## 3. Leitidee: die Akte füllt sich

ADR 0012 gibt die Welt vor: Katasterpapier, Register, Akten. Das trägt auch das Erlebnis. **Jede Immobilie ist eine
Akte.** Am Anfang liegt nur das Exposé darin. Dann kommen dein Grundriss mit Markierungen, die Protokolle, das
Bankschreiben, der Kaufvertrag, das Übergabeprotokoll dazu. Beim Verkauf schließt du sie.

- **Zeichnung statt Foto.** Fassade und Grundriss entstehen als Tuschezeichnung (SVG) aus dem Seed. Gründe: Eine
  Zeichnung kann Hinweise gezielt zeigen, funktioniert offline, bleibt bei wenigen KB und braucht keine Portalbilder.
  Die Forschung stützt das: Schematische Darstellung lehrt mindestens so gut wie aufwendige Grafik (`research/21` A1.1).
  Kein Blaupausen-Look, den hat ADR 0012 verworfen.
- **Karmin gehört dir.** Die laute Farbe markiert, was du selbst angestrichen hast, sonst nichts in der Zeichnung.
- **Ein Moment, dann Ruhe.** Jede Szene dauert höchstens eine Minute, ist überspringbar und beim zweiten Mal kurz.

---

## 4. Die Pakete

### Paket 1 – Folgen: übersehene Mängel werden echt
*Umfang: ein Sprint, fast nur Kern. Zuerst, weil alles andere sonst Kulisse bleibt.*

- **Ein Haus, eine Wahrheit:** Bauteile und WEG-Zustand entstehen schon mit dem Angebot. Der Mangel „Gewerke“ zeigt
  dann auf ein bestimmtes Bauteil, etwa die Heizung von 1994. Nach dem Kauf ist es dieselbe Heizung. (F2)
- **Mängel lösen sich auf:** Feuchte wird zur Mangelanzeige des Mieters, dann zu Minderung oder Sanierung. Die
  Sonderumlage kommt als Beschluss in der Versammlung. Die Baulast fällt beim Umbau oder Verkauf auf [A]. Wer sie kannte,
  hat verhandelt oder zurückgelegt. Wer sie nicht kannte, zahlt. Reparierte Mängel verschwinden aus dem Wert. (F1)
- **Rückblick mit Ursache:** Die Nachricht zum Schaden verweist auf die Akte: „Im Protokoll vom Mai 2025 stand das Dach
  auf der Tagesordnung. Du hattest die Unterlagen nicht angefordert.“ Nur wenn es stimmt, nie als Vorwurf.
- **Gutachter vor dem Kauf** als dritter Prüfschritt (F5), **Unterlagen und Besichtigung mit getrennten Stärken** (F4):
  Papier belegt Alter und Beschlüsse, der Termin zeigt den Zustand.
- **Jahresabschluss** rechnet mit deinem Wissen statt mit der verdeckten Wahrheit. (F3)
- **Mängel als Verhandlungsargument:** Belegtes senkt den Preis, Behauptetes nicht (`02` §2.4).

**Technik:** Neue Spiele rechnen anders, die Golden-Hashes ändern sich also mit Grund (Ursache im Bericht nennen).
Laufende Spielstände behalten ihre Objekte. Häufigkeiten bleiben GESCHÄTZT (LR-12, LR-43). Danach Balance-Lauf:
Wer prüft, muss im Mittel besser fahren als wer blind kauft. Das wird eine neue Invariante mit Test.

### Paket 2 – Augen: das Objekt bekommt ein Gesicht, die Besichtigung wird ein Rundgang
*Umfang: zwei Sprints. Das Herzstück.*

**Gesicht.** Jedes Angebot bekommt eine erfundene Straße, Etage, Zimmerzahl, Grundriss und Fassade, passend zu Baujahr und
Region. Die Objektarchetypen stehen schon in `09` §7 (Bremer Haus, Nachkriegsblock, Zechensiedlung, Großwohnsiedlung).
Aus „Eigentumswohnung mit 59,26 m²“ wird „Drei Zimmer im 3. Stock, Lahnstraße, Baujahr 1971“. Der Name bleibt im
Bestand, im Kontoauszug und in der Akte. Straßennamen sind häufige Namen ohne Hausnummer, damit keine echte Adresse gemeint ist.

**Rundgang.** Beim Termin stehst du vor dem Haus und gehst die Stationen ab: Straße, Fassade, Treppenhaus, Keller, Bad, Zimmer.
```
┌ Besichtigung Lahnstraße, 3. Stock ──────────────── Noch 5 Blicke ┐
│  ┌──────────┬─────────┐    Bad                                   │
│  │  Bad  ●  │  Küche  │    Die Wand über der Wanne ist frisch    │
│  ├────┬─────┴─────────┤    gestrichen, der Rest nicht.           │
│  │Flur│    Wohnen     │                                          │
│  │    │               │    [Genauer hinsehen]  [Makler fragen]   │
│  ├────┴──┬────────────┤    [Anstreichen]                         │
│  │Zimmer │  Zimmer ○  │                                          │
│  └───────┴────────────┘    Makler: „Das Bad wurde aufgefrischt.“ │
│  ● angestrichen  ○ gesehen     Keller noch nicht angesehen       │
└──────────────────────────────────────────────────────────────────┘
```
- **Begrenzte Blicke [A]:** etwa 8 Blicke für 14 Stellen. Du lernst, was zuerst zählt: die großen Gewerke Heizung,
  Fenster, Elektrik, Dach vor der hässlichen Tapete **[V]** `Detailpruefung`. Ein zweiter Termin kostet Zeit, in der ein
  anderer kaufen kann. Keine Uhr läuft, du kannst jederzeit nachdenken.
- **Hinweise sind mehrdeutig:** Ein Fleck kann alt und trocken sein. Eine perfekte Wohnung kann ein Problem haben, wie
  der komplett abgedichtete Keller **[V]** `Uebersanierung`. Sonst lernst du Symbole auswendig statt zu urteilen.
- **Deine Notiz entscheidet:** Nach dem Termin steht in der Akte, was du angestrichen hast. Die Kostenspanne folgt daraus.
  Was du nicht angesehen hast, bleibt „nicht angesehen“, nicht „kein Verdacht“.
- **Lernmodus:** Der Mentor fragt vor dem Gehen einmal: „Warst du im Keller?“

**Technik:** reine Funktion im Kern (`objektbild/`) mit eigenem Zufallsstrom, damit bestehende Angebote gleich bleiben.
**Leak-Schutz:** Die Oberfläche bekommt nur Hinweise für Stellen, die du angesehen hast, nie die Wahrheit im DOM
(INV-09, Property-Test). Bedienung auch als Liste mit Tastatur und Screenreader, die Zeichnung ist Zugabe.

**Stand 22.12.2026 (Entwurf zum Ansehen, ADR 0014):** Grundriss, Lageplan von oben, Sonnenstand und Bewertung des Schnitts stehen im
Exposé jeder Eigentumswohnung. Auf Wunsch des Nutzers vorgezogen. Offen in dieser Reihenfolge: Aussehen freigeben, Rundgang auf dem
Grundriss, Wirkung des Schnitts auf Nachfrage und Miete (LR-92), Plan in der Marktliste.

**Stand 24.12.2026:** Auf Rückmeldung des Nutzers ist die Umgebung farbig (Bäume, Gärten, Dächer), leere Wohnungen zeigen nur Bad und
Einbauküche, Mehrfamilienhäuser haben Fassade und Grundriss je Wohnung, und die Pläne stehen auch im Bestand. Mehr Vielfalt für kleine
Wohnungen (30 m²: vier Raumanordnungen) ist offen.

**Stand 27.12.2026:** Der Rundgang ist gebaut (`sprints/ZR.md`, `docs/berichte/sprint-ZR.md`). Abweichend von oben darfst du alle 14 Stellen ansehen (Q22), der Termin kostet
dafür mehr Aktionspunkte. Name, Straße und Fassade der Wohnung („Gesicht“) folgen in Z27, die Wirkung des Schnitts in Z28.

### Paket 3 – Papier: Unterlagen selbst lesen
*Umfang: ein Sprint.*

Statt einer Tabelle „laut Protokollen 0 €“ kommen Dokumente in die Akte, jedes eine Seite, aus Bausteinen erzeugt:

| Dokument | Was du darin finden kannst | Quelle |
|---|---|---|
| Protokoll der Eigentümerversammlung | vertagtes Dach, Streit, Rückstände anderer Eigentümer | [V] `Prozess-Unterlagen-beim-Objektkauf` |
| Wirtschaftsplan und Rücklage | hohes Hausgeld, leere Rücklage | [V] ebenda |
| Mietvertrag und Mieterliste | andere Miete als im Exposé, letzte Erhöhung | [V] ebenda |
| Grundbuchauszug Abteilung II | Wegerecht, Vorkaufsrecht, Nießbrauch | [V] ebenda |
| Energieausweis | Verbrauch oder Bedarf, Gültigkeit, Kennwert, Empfehlungen | [V] ebenda |
| Kaufvertragsentwurf | Fläche, Preis oder Übergabetermin weichen von der Absprache ab | [?] |

Du streichst Stellen an und siehst danach, was wichtig war und warum. Hilfestufe 1 zeigt „Hier stehen zwei wichtige
Stellen“, Stufe 2 nichts, Stufe 3 blendet auch unwichtige Dokumente ein. Fehlt ein Dokument, steht es als Risiko in der
Akte **[V]**. Exposés bekommen mehr Varianten je Baustein (F6, `10` G-05).

### Paket 4 – Auflösung: was daraus wurde, und der schnelle Blick
*Umfang: ein Sprint. Höchster Lernwert je Aufwand.*

- **Was daraus wurde:** Zwölf Monate nach einer Absage oder einem verpassten Angebot öffnet sich die Akte noch einmal: „Die
  Lahnstraße ging für 71.000 € weg. Im Frühjahr kam die Umlage für das Dach, 6.200 €. Deine Absage war begründet: Du
  hattest das Protokoll angestrichen.“ Höchstens drei im Jahr, im Jahresrückblick. Getrennt nach „war erkennbar“ und
  „war Glück oder Pech“, wie in der Schattenrechnung (`03` §3.7.4). **Eine gute Absage zählt so viel wie ein guter Kauf**
  **[V]** `Fallstudie-Dominik-Neunkirchen`.
- **Zehn Exposés:** Übung in der Akademie. Zehn Angebote, je ein kurzer Blick, „ansehen“ oder „weglegen“. Dann die
  Auflösung mit deinem Muster: „Preise schätzt du gut ein. Bei älteren Häusern übersiehst du die Rücklage.“ Beliebig oft,
  immer neue Angebote aus dem Generator, Ende nach jeder Runde.
- **Dein Auge:** Übersicht je Prüfbereich (Lage, Haus, Unterlagen, Miete, Preis): wie oft gefunden, wie oft übersehen.
  Sie wächst aus echten Entscheidungen, nicht aus gelesenen Lektionen.
- **Was dein bestes Objekt gut macht:** Ab dem fünften Jahr zerlegt die Akte den Ertrag in Einkaufspreis, Miete,
  Zustand, Lage, Zins und Zufall. So siehst du, was wirklich eine gute Immobilie ausmacht.

### Paket 5 – Menschen und Momente
*Umfang: ein Sprint.*

**Menschen.** Verkäufer, Makler, Bewerber und Nachbarn bekommen Namen und zwei, drei Sätze (Generator wie `netzwerk/namen.ts`).
- Der **Verkäufer** lässt sein Motiv durchscheinen: Die Erbin will das Thema abschließen, der Vermieter testet den Preis.
  Erkennst du es, bietest du besser. Das Motiv und seine Wirkung gibt es im Kern schon.
- **Drei Fragen am Telefon** vor dem Termin: Lage, Miete, Zustand **[V]** `Prozess-Objektpruefung`. Antworten sind
  Aussagen einer Partei, keine Tatsachen.
- **Der Nachbar im Treppenhaus** weiß manchmal mehr als der Makler.
- **Bewerber** als Menschen, aber entschieden wird nach Unterlagen. Der Name enthält nie einen Hinweis auf die
  Zahlungsmoral, sonst trainiert das Spiel Vorurteile. Dafür ein Test.

**Momente.** Sechs Stellen, an denen ein echter Kauf Herzklopfen macht:

| Moment | Was passiert |
|---|---|
| Zusage der Bank | ein Brief mit Betrag, Zins, Rate und der Zeile, wie lange du zahlst |
| Notartermin | der Vertrag wird Abschnitt für Abschnitt vorgelegt, du kannst nachfragen oder abbrechen, dann unterschreibst du |
| Schlüsselübergabe | Übergabeprotokoll mit Zählerständen, Vergleich mit deinen Notizen von der Besichtigung |
| Erste Miete | die erste Zeile im Kontoauszug, darunter was nach Rate und Kosten bleibt |
| Erster Schaden | ein Anruf, eine Entscheidung, der Blick zurück in die Akte |
| Verkauf | die Akte wird geschlossen: gekauft, gezahlt, verdient, gelernt |

### Paket 6 – Akademie und Fälle
*Umfang: zwei Sprints, viel Inhalt. Braucht vorher einen Wissens-Block im Vault (§6).*

**Stand 24.12.2026, vorgezogen auf Wunsch des Nutzers:** sechs Bereiche in der Akademie, Lektionen 24 bis 34 (Schnitt, Licht,
Fläche, Bad und Küche, Gewerke, Mikrolage, Leerstand, Mietergruppen, Vermietbarkeit nach Ort), Übungsformen *Suchbild* und
*Vergleich*, dazu Liste, Tabelle und Plan, Übungsseite `/uebung/schnitt` (`docs/berichte/akademie-schnitt-lage.md`). Offen:
Übung *Dokument* und *Schätzen*, Lektionen zu Feuchte, Unterlagen, Verwaltung und Bankgespräch, alle Fälle.

**Akademie in sechs Bereichen** statt einer Liste von 1 bis 23. Jeder Bereich hat Lektionen, eine Übung und einen Fall:

| Bereich | Heute | Neu |
|---|---|---|
| **Haus lesen** | L21 (Regulierung), nichts zum Zustand | Baujahr verrät Schwächen [?], vier große Gewerke [V], Feuchte und Risse [V], Keller und Lüftung [V], Grundriss und Vermietbarkeit [?] |
| **Lage lesen** | L17, L18 | Mikrolage vor Ort [V], Lageklassen A bis D [V], Prognosen kritisch lesen [V] |
| **Unterlagen lesen** | L19 | Protokoll, Rücklage, Mietvertrag, Grundbuch, Energieausweis [V] |
| **Rechnen** | L1 bis L8, L10, L12, L16, L20 | bleibt, bekommt Übungen mit eigenen Zahlen |
| **Finanzieren und verhandeln** | L9, L11, L13 bis L15, L22, L23 | Gespräch mit der Bank [V], Motive erkennen [A], Nein sagen [V] |
| **Vermieten und verwalten** | keine Lektion, nur K3 bis K5 im Lernpfad | Übergabe, Abrechnung, Mieterhöhung, Versammlung [V] |

**Neue Übungsformen** (Erweiterung von `LektionSchritt`, alles aus Daten): *Suchbild* (Stellen im Grundriss finden) ·
*Dokument* (Stellen anstreichen) · *Schätzen* (erst tippen, dann auflösen) · *Vergleich* (zwei Wohnungen, eine
Entscheidung, mit Begründung). Lektionen erscheinen dort, wo du sie brauchst: nach einem übersehenen Hinweis, nicht als
Pflichtprogramm.

**Fälle** sind das neue Kurzformat zwischen Lektion und Kapitel: ein Objekt, eine Entscheidung, 10 bis 20 Minuten, danach
die Auflösung über Jahre. Namen und Orte ändern, Zahlen aus den Fallstudien nur mit Stand und Hinweis auf die Zeit:

| Fall | Worum es geht | Grundlage |
|---|---|---|
| **Omas Wohnung** | persönlicher Bezug gegen 3,2 % Rendite. Richtig ist die begründete Absage | [V] Dominik |
| **Schön und hässlich** | zwei Wohnungen, gleicher Preis. Die renovierte hat das Problem, die vergilbte ist gesund | [V] `Detailpruefung`, Objekte [A] |
| **Zu gut saniert** | Traumhaus mit abgedichtetem Keller | [V] Daniel |
| **Das neue Dach** | „komplett saniert“, dann 3.000 € Sonderumlage. Stand es im Protokoll? | [V] Sebastian, Hildesheim |
| **500 Kilometer entfernt** | Freunde besichtigen per Video. Was glaubst du, was prüfst du nach? | [V] Marco und Stefan, `Detailpruefung` (Video) |
| **Solide vermietet** | billig, weil die Miete weit unter dem Markt liegt. Wie viel holst du legal auf? | [V] `Mieterhoehung` |
| **Sieben Wohnungen als Erstes** | ein Mehrfamilienhaus zum Einstieg, mit Rundgang durch den Ort | [V] Adele |
| **Morgen ist Notartermin** | der Entwurf weicht ab, die Zusage der Bank fehlt. Unterschreiben oder verschieben? | [V] Reihenfolge, Ablauf [A] |
| **Die Versammlung** | Dach jetzt, später oder nie? Deine Stimme zählt, das Geld auch | [V] `Sonderumlage`, `weg/versammlung.ts` |

Zwei oder drei Fälle enden auch bei guter Entscheidung schlecht. Die Fallstudien im Vault sind Erfolgsgeschichten
eines Anbieters (`research/13` §7), das Spiel darf das nicht nachbauen. Unverändert geplant bleiben K6 bis K9, H1 und H3.

---

## 5. Sog ohne Sucht

Was dich zurückholt, soll Neugier und Können sein, nicht Verlustangst. `01` §9 und §15 schließen Serien, Login-Belohnungen und
Ranglisten schon aus. Dazu kommt:

| Das zieht | Das bleibt draußen |
|---|---|
| offene Fragen: Was steckt hinter dem Fleck? Nimmt er das Gebot an? | Wartezeiten in echter Zeit, Countdown, Push-Nachrichten |
| Auflösung: Was wurde aus der Lahnstraße? | zufällige Belohnungen ohne Bezug zu deiner Entscheidung |
| sichtbares Können: Du findest heute acht von zehn Hinweisen | Punkte fürs Dranbleiben |
| Bindung an dein Haus mit Namen, Akte und Geschichte | „Nur noch heute“-Angebote |

- **Gute Stellen zum Aufhören:** Nach Jahresabschluss, Übergabe und Fall steht „Hier kannst du gut aufhören“, mit
  einem Satz, was als Nächstes ansteht. Beim Wiederkommen drei Zeilen „Wo du warst“.
- **Woran wir Erfolg messen:** Du findest mehr Hinweise als vor zehn Runden und begründest Absagen. Nicht Spielzeit.
- **Der Weg nach draußen:** Aus der Akademie nimmst du eine **Checkliste für deine echte Besichtigung** mit, zum Drucken
  oder auf dem Handy. Später kannst du ein echtes Objekt von Hand eintragen und mit demselben Raster prüfen. Nur lokal, keine
  Portaldaten, kein Urteil „kaufen“, nur offene Punkte. Das ist der beste Grund, das Spiel zu öffnen.

---

## 6. Voraussetzung: Wissen über Häuser

Der Vault weiß viel über Geld und Recht, aber wenig über Gebäude: Im Ordner `Objektpruefung` liegt eine einzige Notiz, und
`Uebersanierung` nennt bauphysikalische Prüfpunkte ausdrücklich als offen. Für Paket 2 und „Haus lesen“ fehlen:
typische Schwächen je Baualter, sichtbare Zeichen und ihre harmlosen Doppelgänger, Lebensdauer der Bauteile
(LR-43, heute GESCHÄTZT), grobe Kosten. **Vorschlag:** ein Wissens-Block „Baukunde“ mit höchstens 20 Notizen, Freigabe
durch dich (O10). Geeignete Quellen sind etwa die BBSR-Tabelle zu Nutzungsdauern und das Umweltbundesamt zu Schimmel.
Beide Hosts sind in der Umgebung nicht freigeschaltet. Bis dahin tragen Hinweise den Status GESCHÄTZT.

---

## 7. Reihenfolge und Empfehlung

| Schritt | Paket | Warum an dieser Stelle |
|---|---|---|
| 1 | **1 Folgen** | behebt F1 bis F5, macht Prüfen sinnvoll |
| 2 | **Wissens-Block Baukunde** | läuft neben Schritt 1, liefert Paket 2 und 6 |
| 3 | **2 Augen** | größter Sprung im Gefühl |
| 4 | **3 Papier** | nutzt Akte und Anstreichen aus Paket 2 |
| 5 | **4 Auflösung** | braucht Folgen (1) und Notizen (2, 3) |
| 6 | **5 Menschen und Momente** | Feinschliff am fertigen Ablauf |
| 7 | **ZD Design-Durchgang** | einmal über alles, auch die neuen Bildschirme |
| 8 | **6 Akademie und Fälle**, danach K6 bis K9, H1, H3 | Inhalt auf fertigen Übungsformen |
| 9 | **Z34 GmbH** (früher Z23) | Profi-Thema, hilft beim ersten Kauf nicht |

**Sprints (27.12.2026):** Paket 2 ist gebaut (ZR, der Rest „Gesicht“ in Z27), Paket 3 Z25, Paket 4 Z26, Paket 5 Z27, ZD danach, Paket 6 Z31 und Z32, K6 bis K9 mit H1 und H3
Z33, GmbH Z34, Baukunde ZW W1. Dazwischen liegen Z24 und Z28 bis Z30. Gesamte Reihenfolge: `11-umsetzung-sprints.md` §3.1.

**Kleinster sinnvoller Anfang:** Paket 1 und der Rundgang für einen einzigen Haustyp (Nachkriegsblock, Drei-Zimmer-Wohnung).
Danach spielst du einen Kauf und entscheidest, ob es sich richtig anfühlt, bevor mehr gebaut wird.

**Bewusst nicht:** 3D-Begehung, erzeugte Fotos, Sprachausgabe, Live-KI-Gespräche mit Makler oder Bank (O15), echte
Portalangebote. Aufwand und Risiko sind hoch, der Lerngewinn ist klein oder unbelegt.

---

## 8. Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| Der Rundgang wird beim zehnten Objekt lästig | Kurzform „Nach meiner Checkliste besichtigen“, sobald du drei Rundgänge gemacht hast |
| Hinweise verraten die Wahrheit oder sind Raten | mehrdeutige Hinweise, Trefferquote im Balance-Lauf messen, Leak-Test |
| Paket 1 macht das Spiel zu hart | Balance-Lauf vor und nach dem Umbau, Schäden mit Frühwarnung |
| Erfundene Baukunde | Status-Flag, Fachprüfung, Wissens-Block vor den Lektionen |
| Umfang wächst (R5) | nach Paket 2 anhalten, spielen, neu entscheiden |
