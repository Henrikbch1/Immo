# ZR – Rundgang: Besichtigung auf dem Grundriss (Paket 2, Teil 2 aus `13-erlebnis-und-lernen.md`)

**Ziel:** Beim Termin gehst du selbst durch Haus und Wohnung, siehst dir an, was du willst, und streichst an, was dir
auffällt. Mängel gibt es auch an Elektrik, Fenstern und Dach. Was du nicht angesehen hast, bleibt „nicht angesehen“.

**Architektur:** Ein reines Kernmodul `rundgang/` kennt 14 feste Stellen und berechnet je Stelle ein Zeichen aus der verdeckten
Wahrheit. Jeder Blick ist ein Befehl. Erst er schreibt das Zeichen ins `wissen`, die Oberfläche bekommt nie mehr als das. Der Spielstand
speichert nur Codes. Wo eine Stelle im Plan liegt, berechnet `grundriss/stellen.ts` beim Zeichnen.

**Vorbedingungen:** Grundriss, Lageplan und Hausansicht auf `main` (erledigt 24.12.2026, ADR 0014). Q22 und Q23 sind beantwortet,
beide Teile können der Reihe nach starten. **Neue Abhängigkeiten:** keine. **Detailgrad:** fein.
**Umfang:** zwei Sitzungen, **Teil A Kern (T1 bis T6)** und **Teil B Oberfläche (T7a bis T10)**. Nach Teil A läuft das Spiel vollständig,
der Termin wird dann noch automatisch nach der Checkliste abgearbeitet.

## Entscheidungen von Henrik

| Frage | Stand | Folge |
|---|---|---|
| **Q22** Etwa 8 von 14 Stellen ansehen oder alles? | **Beantwortet 27.12.2026: „Alles ansehen“** | Kein Limit und kein zweiter Termin. Der Termin kostet dafür 3 statt 1 Aktionspunkt (von 12 im Monat). Was zählt, lernst du beim Deuten und Anstreichen statt beim Auswählen |
| **Q23** Gefällt das Aussehen von Grundriss, Karte und Hausansicht? | **Beantwortet 27.12.2026: „Ja, mit kleinen Änderungen“** | Weniger Text über dem Plan, Etage als kurze Angabe, keine beweglichen Möbel: Aufgabe T7a, vor den Marken |

## Befund im Code (27.12.2026, Stand `95b192e`)

Zählung über 5.573 Eigentumswohnungen und 433 Mehrfamilienhäuser aus dem Generator (Bremen, Phase Erholung, Test-Seed):

| # | Beobachtung | Folge für den Plan |
|---|---|---|
| B1 | Der Mangel `GEWERK` ist immer die Heizung (1.047 von 1.047). **Elektrik ist nie defekt.** | T2 |
| B2 | Dach (158) und Fenster (172) treffen Wohnungen nur als Sonderumlage. **Im Mehrfamilienhaus sind Dach, Fenster und Elektrik nie defekt**, weil es dort keine Sonderumlage gibt. | T2 |
| B3 | Eine Schätzspanne um 0 € ist immer 0 € bis 0 € (`schaetzSpanne`). Besichtigung und Unterlagen verraten also heute sicher, dass **kein** Mangel da ist. | Spanne aus dem Zeichen statt aus der Wahrheit, T6 |
| B4 | Bauteile entstehen erst nach dem Kauf, ihr Zufall hängt an der Objektnummer. Vor dem Kauf gibt es kein Baujahr der Heizung, das du ablesen könntest. | T3 |
| B5 | Nach dem Kauf haben Mängel an Elektrik und Fenstern keine Folge: Ausfälle kennt der Kern nur für Heizung, Dach und Leitungen, Minderung nur für Heizung, Feuchte und Bauarbeiten. | T2 |
| B6 | Jeder unumkehrbare Befehl legt im Lernmodus einen Checkpoint an, höchstens 12. Vierzehn Blicke würden die anderen verdrängen. | T5 |
| B7 | Eine Hausansicht gibt es nur für Mehrfamilienhäuser. | Bei der Wohnung liegen Dach und Fassade auf dem Lageplan, T7 |

## Lesen
- `13` §4 Paket 2 und §8 · `02` §1.9, §2.3, §2.4, §2.11 · ADR 0012, ADR 0014 · `03` §2.0, §7.1 · `ZF.md` „Entscheidungen“
- Kern: `akquise/{typen,aufdeckung,engine,parameter}.ts`, `angebote/logik.ts` (`MANGEL_BAUTEILE`, `ziehWahrheitMfh`),
  `gebaeude/{bauteile,engine,hazard,select}.ts`, `maengel/{logik,engine}.ts`, `projektion/spielerSicht.ts`, `befehle/katalog.ts`,
  `speichern/{keyframes,migration}.ts`
- Web: `komponenten/grundriss/*`, `seiten/expose/{Expose,PruefSchritte,ansicht}`, `seiten/lektion/Planschritte.tsx` (Raum antippen)

## Entscheidungen

1. **14 Stellen, für jedes Objekt dieselben.** So lernst du eine Reihenfolge, die auch draußen gilt. Fehlt ein Raum (kein eigenes
   Schlafzimmer, keine eigene Küche), liegt die Stelle im passenden Ersatzraum. Beim Mehrfamilienhaus siehst du das Haus und **eine**
   Wohnung: die erste leere, sonst Einheit 1.

| Station | Stelle | Zeigt etwas über | Liegt |
|---|---|---|---|
| Draußen | `UMGEBUNG` | Mikrolage | Lageplan |
| Draußen | `FASSADE` | Fassade | Lageplan, beim Mehrfamilienhaus Hausansicht |
| Draußen | `DACH` | **Dach** | Lageplan, beim Mehrfamilienhaus Hausansicht |
| Im Haus | `TREPPENHAUS` | nur Eindruck | Treppenhaus im Grundriss |
| Im Haus | `KELLER` | Feuchte, Leitungen | nur in der Liste |
| Im Haus oder in der Wohnung | `HEIZUNG` | **Heizung**, Baujahr vom Typenschild | Wohnung: Therme in Bad, Küche oder Wohnküche. Haus: Keller |
| Wohnung | `SICHERUNGSKASTEN` | **Elektrik** | Flur, an der Wohnungstür |
| Wohnung | `FENSTER` | **Fenster** | größtes Fenster im Wohnraum |
| Wohnung | `BAD` | Feuchte | Bad |
| Wohnung | `KUECHE` | nur Eindruck | Küche oder Wohnküche |
| Wohnung | `WAENDE` | nur Eindruck | Wohnraum |
| Wohnung | `AUSSENECKE` | Feuchte | Schlafzimmer, sonst Wohnraum, Ecke an der Außenwand |
| Wohnung | `BODEN` | nur Eindruck | zweitgrößter Raum |
| Wohnung | `FLAECHE` | Wohnfläche, abgeschritten | Flur |

   „Nur Eindruck“ ist Absicht: Vergilbte Wände sind der Köder, von dem Lektion 29 handelt.

2. **Ein Zeichen, zwei Deutungen.** Jede Stelle liefert `UNAUFFAELLIG`, `HINWEIS` oder `DEUTLICH`, dazu eine von mindestens drei
   Textvarianten. Ein Hinweis kann harmlos sein, ein Mangel kann unsichtbar bleiben. Der Text ist bei Mangel und Fehlalarm derselbe.
   Zufall aus `INSPECTION` mit Schlüssel Angebot, `rundgang`, Stelle: Reihenfolge und Monat ändern nichts, Neuladen auch nicht.
3. **Genauer hinsehen** kostet nichts extra, geht je Stelle einmal und nur bei `HINWEIS` oder `DEUTLICH`. Es sagt „spricht für einen Schaden“ oder
   „sieht harmlos aus“ und liegt mit `rundgang.genauer.treffer` richtig. Sicherheit gibt weiter nur der Gutachter.
4. **Anstreichen entscheidet.** In die Kostenspanne gehen nur Stellen ein, die du angestrichen hast. Die Spanne kommt aus Fläche und
   öffentlichen Kostensätzen, nie aus dem wahren Betrag (B3). `HINWEIS`: 0 bis Höchstsatz. `DEUTLICH`: Mindest- bis Höchstsatz.
5. **Wem gehört es?** Bei der Wohnung zählen Dach, Fassade, Fenster und Leitungen zur Gemeinschaft. Ein Zeichen dort ergibt einen
   Verdacht auf Sonderumlage mit dem Satz „Das zahlt die Gemeinschaft, lies die Protokolle“. Beim Mehrfamilienhaus zahlst du selbst.
6. **Ablauf des Termins.** Buchen kostet 3 Aktionspunkte (bisher 1), 50 € und einen Monat. Im Monat des Termins kommt die Nachricht „Dein Termin ist
   heute“ mit Knopf zum Rundgang. Sie hält „Weiter“ nicht an. Gehst du ohne Rundgang weiter, läuft zu Beginn des Monatswechsels **deine
   Checkliste**: Sie sieht alle 14 Stellen an, ohne „Genauer hinsehen“, und streicht jedes Zeichen an, auch die harmlosen. Einen begonnenen
   Rundgang schließt der Monatswechsel so ab, wie du ihn verlassen hast.
7. **Reihenfolge der Liste:** in jeder Station zuerst, was viel Geld kostet (Heizung, Sicherungskasten, Dach, Fenster, Feuchte). Ab dem dritten eigenen Rundgang steht im
   Exposé zusätzlich „Nach meiner Checkliste besichtigen“, damit es nicht lästig wird.
8. **Ein Termin je Angebot.** Solange er offen ist, kannst du unterbrechen und weitermachen. Beendest du früher, bleibt der Rest „nicht
   angesehen“, davor steht eine Rückfrage.
9. **Rückblick:** Die Nachricht zum Fund nach dem Kauf sagt zusätzlich, ob du die Stelle nicht angesehen, gesehen oder angestrichen
   hattest. Nur wahre Sätze, kein Vorwurf.
10. **Plan darf sich ändern.** Gespeichert werden Stellen, keine Koordinaten. Damit ist die offene Folge aus ADR 0014 (Fassung festlegen)
    beantwortet: Ein neuer Generator verschiebt höchstens die Marke. Ein Test mit sechs Referenzplänen macht jede Änderung sichtbar.

Alle Zeichen, Trefferquoten und Anteile sind GESCHÄTZT oder DESIGN (neue Lücke **LR-94**). Der Wissens-Block „Baukunde“ (Q21) fehlt noch.
Belegt ist nur, dass Heizung, Fenster, Elektrik und Dach über das Geld entscheiden (`Detailpruefung`, `research/13`).

### Startwerte der Parameter

| ID | Startwert | Status |
|---|---|---|
| `player.ap.kosten.besichtigungBuchen` | 3 (bisher 1) | DESIGN (Q22) |
| `offers.maengel.gewerk.anteil.etw.*` | Heizung 60 %, Elektrik 40 % | GESCHÄTZT, LR-12 |
| `offers.maengel.gewerk.anteil.mfh.*` | Heizung 35 %, Dach 25 %, Fenster 20 %, Elektrik 20 % | GESCHÄTZT, LR-12 |
| `rundgang.mangel.deutlich`, `rundgang.mangel.hinweis` | 50 %, 35 % (Rest: nichts zu sehen) | GESCHÄTZT, LR-94 |
| `rundgang.harmlos.hinweis`, `rundgang.harmlos.deutlich` | 3 %, 0,5 % je Stelle ohne Mangel (deutlich nur, wo ein großer Posten möglich ist; mit 5 % und 1 % waren nur 37 % der Zeichen echt) | GESCHÄTZT, LR-94 |
| `rundgang.genauer.treffer` | 80 % | DESIGN |
| `rundgang.checkliste.ab` | 3 Rundgänge | DESIGN |
| `mangel.gewerk.rate.ELEKTRIK`, `mangel.gewerk.rate.FENSTER` | 3 % je Monat | GESCHÄTZT, LR-91 |
| `mangel.gewerk.minderung.ELEKTRIK`, `mangel.gewerk.minderung.FENSTER` | 5 % der Kaltmiete | GESCHÄTZT, LR-91 |

Die Häufigkeit des Mangels `GEWERK` bleibt gleich, er verteilt sich nur auf mehr Bauteile. Preise und Angebote bleiben dadurch unverändert.

## Dateikarte
- **neu Kern:** `rundgang/{typen,stellen,zeichen,logik,parameter,select}.ts` mit Tests, `grundriss/stellen.ts`, `akquise/rundgangLohnt.test.ts`
- **ändern Kern:** `angebote/{logik,parameter}.ts`, `gebaeude/{bauteile,engine,hazard,select}.ts`, `maengel/{logik,engine,parameter}.ts`,
  `akquise/{typen,aufdeckung,engine,parameter}.ts`, `befehle/{befehle,katalog}.ts`, `speichern/{spielstand,migration,keyframes}.ts`,
  `projektion/spielerSicht.ts`, `kern/zufall.ts` (nur Kommentar), `parameter/parameter.ts`, `index.ts`
- **neu Web:** `seiten/rundgang/{Rundgang,StellenListe,StellenKarte,Ergebnis}.tsx`, `seiten/rundgang/{texte,ansicht}.ts`,
  `komponenten/grundriss/Marken.tsx`, `e2e/rundgang.spec.ts`
- **ändern Web:** `router.tsx`, `komponenten/grundriss/{GrundrissZeichnung,Lageplan,Hausansicht}.tsx`, `seiten/expose/*`, `spiel/texte.ts`,
  `seiten/bestand/Maengel.tsx`, `lernpfad/checkpoints.ts`, `texte/kennzahlen.ts`, `sprint.ts`

## Aufgaben Teil A: Kern

### T1 – Regeln und Parameter
- **Abhängig von:** nichts
- **Dateien:** `02` §2.3, §2.4 (Matrix, Ablauf), §2.11, INV-39, LR-94; neu `rundgang/parameter.ts`; ändern `akquise/`, `angebote/`,
  `maengel/parameter.ts`, `spieler/zeitParameter.ts`, `parameter/parameter.ts`
- **Akzeptanz:** Registry-Test grün, jede ID mit Status, Quelle, Stand und Lücke; Anteile je Objektart ergeben 100 %.
- **Commit:** `ZR: Regeln und Parameter für den Rundgang`

### T2 – Mängel an Elektrik, Fenstern und Dach, mit Folgen
- **Abhängig von:** T1
- **Schritte:**
  1. Bauteil des Mangels `GEWERK` nach Anteil wählen. Wohnung: Heizung oder Elektrik (gehört dir). Mehrfamilienhaus: Heizung, Dach,
     Fenster oder Elektrik, eigener Schlüssel `mfh.gewerk.bauteil`.
  2. Bei der Übergabe wird das Gewerk wie bisher bekannt, der Austausch kostet den Betrag des Mangels.
  3. Folgen bis zum Austausch: Elektrik und Fenster per Monatswurf `AKUT` mit Mietminderung (`mangelMinderungBp`, größter Wert zählt).
     Das Dach im Mehrfamilienhaus bekommt dieselbe Mindest-Ausfallrate wie die Heizung (`hazard`).
  4. Das Dach im Alleineigentum repariert heute „die Gemeinschaft“ von selbst (`gebaeude/engine.ts`). Prüfen und die Notreparatur dort dem
     Eigentümer berechnen, sonst bleibt das kaputte Dach ohne Rechnung.
  5. Texte, die „Heizung“ fest nennen, auf das Bauteil umstellen (`spiel/texte.ts`, `expose/ansicht.ts`, `bestand/Maengel.tsx`).
- **Tests:** Zählung über mindestens 3.000 Angebote: jedes erlaubte Bauteil kommt vor, Anteile auf 3 Punkte genau, Preise unverändert.
  Austausch erledigt den Mangel und beendet die Minderung. Alte Angebote ohne Bauteil bleiben Heizung.
- **Commit:** `ZR: Mängel an Elektrik, Fenstern und Dach`

### T3 – Bauteile stehen vor dem Kauf fest
- **Abhängig von:** T2
- **Schnittstelle:** `bauteileVorKauf(a: Angebot, seed: string, monat: MonthIndex): Bauteil[]`
- **Schritte:** Zufallsschlüssel ist die Angebotskennung statt der Objektnummer. Erzeugt wird zum Monat der Einstellung, danach gealtert.
  `gebaeudeErzeugen` benutzt dieselbe Funktion. Geerbte Wohnungen und vorhandene Gebäude in Spielständen bleiben, wie sie sind. Unterlagen
  nennen das Baujahr der Bauteile, die du selbst zahlst; ihre Spanne folgt aus Alter und Lebensdauer (B3).
- **Tests:** Einbaujahr der Heizung am Typenschild, in den Unterlagen und im Bestand ist dasselbe (Property über 200 Angebote, Kauf 1 bis
  12 Monate später). Geänderte Golden-Hashes mit Ursache im Test und im Bericht.
- **Commit:** `ZR: Bauteile stehen vor dem Kauf fest`

### T4 – Stellen und Zeichen
- **Abhängig von:** T1, T3
- **Schnittstelle:**
  ```ts
  const STELLEN = ['UMGEBUNG', 'FASSADE', 'DACH', 'TREPPENHAUS', 'KELLER', 'HEIZUNG', 'SICHERUNGSKASTEN',
    'FENSTER', 'BAD', 'KUECHE', 'WAENDE', 'AUSSENECKE', 'BODEN', 'FLAECHE'] as const;
  type Stelle = (typeof STELLEN)[number];
  type ZeichenStufe = 'UNAUFFAELLIG' | 'HINWEIS' | 'DEUTLICH';
  interface Blick { stufe: ZeichenStufe; variante: number; einbauJahr?: number; genauer?: 'SCHADEN' | 'HARMLOS' }
  function blickAuf(a: Angebot, stelle: Stelle, seed: string, monat: MonthIndex): Blick   // liest `wahr`, nur für Befehl und Engine
  function genauerHinsehen(a: Angebot, stelle: Stelle, b: Blick, seed: string): Blick
  ```
- **Regeln:** Feuchte liegt je Objekt an einer oder zwei der Stellen Keller, Bad, Außenecke. Wo kein Mangel möglich ist, gibt es nur `UNAUFFAELLIG` oder `HINWEIS`.
  Fassade und Leitungen zeigen den Mangel der Sonderumlage. Umgebung und Fläche liefern wie heute Mikrolage und ±5 %, kein Zeichen.
- **Tests:** gleiche Stelle ergibt immer denselben Blick, unabhängig von Reihenfolge und Monat (das Typenschild nennt das Baujahr, nicht
  das Alter); Quoten auf 2 Punkte genau über 5.000 Angebote; das Ergebnis enthält weder Mangelcode noch Betrag.
- **Commit:** `ZR: Stellen und Zeichen im Kern`

### T5 – Befehle, Termin und Spielstand
- **Abhängig von:** T4
- **Schnittstelle:**
  ```ts
  | { typ: 'stelleAnsehen'; angebotId: string; stelle: Stelle }          // unumkehrbar
  | { typ: 'genauerHinsehen'; angebotId: string; stelle: Stelle }        // unumkehrbar
  | { typ: 'stelleAnstreichen'; angebotId: string; stelle: Stelle; an: boolean }
  | { typ: 'rundgangBeenden'; angebotId: string }
  interface RundgangWissen { offenSeit?: MonthIndex; selbst: boolean;
    gesehen: Partial<Record<Stelle, Blick & { monat: MonthIndex }>>; angestrichen: Stelle[] }   // AngebotsWissen.rundgang?
  ```
- **Schritte:** B08 öffnet im Monat `fertig` den Termin statt aufzudecken. Ein neuer A-Schritt schließt offene Termine vor dem Wegkauf (B07).
  Fehlercodes `KEIN_TERMIN`, `STELLE_GESEHEN`, `STELLE_UNGESEHEN`. Blicke kosten nichts, bezahlt ist der Termin.
  Der Katalog bekommt `ohneCheckpoint`; nur der erste Blick eines Termins legt einen Checkpoint an (B6). Schema 11: laufende
  Besichtigungen öffnen nach dem Laden einen Termin, fertige behalten ihr altes Ergebnis.
- **Tests:** Replay gleich Direktlauf; Undo über einen Blick verweigert; ein ganzer Rundgang verbraucht höchstens einen Checkpoint; Migration aus
  Schema 10 mit laufender und mit fertiger Besichtigung; Musterlösung und Langlauf laufen ohne neue Befehle durch.
- **Commit:** `ZR: Termin, Blicke und Anstriche als Befehle`

### T6 – Aus Blicken wird Wissen
- **Abhängig von:** T5
- **Schritte:** `rundgangSicht(s, angebotId)` für die Oberfläche; Kostenspanne nach Entscheidung 4 und 5; `GEWERKE` und `FEUCHTE` zeigen
  getrennt „nicht angesehen“, „nichts aufgefallen“, „angestrichen“ mit Spanne; Matrixspalte Besichtigung folgt den gesehenen Stellen; Rückblick in
  `fundNachricht` um den Stand der Stelle ergänzen.
- **Tests:**
  - **INV-09:** Zwei Angebote, die sich nur in `wahr.maengel` unterscheiden, haben vor dem ersten Blick dieselbe Sicht. Danach
    unterscheiden sie sich nur in den angesehenen Stellen (Property).
  - Eine Wohnung ohne Mangel und ohne Blick auf den Sicherungskasten sagt nie „kein Verdacht“ zur Elektrik.
  - **INV-39 „Hinsehen lohnt sich“:** Über 3.000 Angebote liegt die Kostenspanne nach eigenem Rundgang (alles ansehen, bei jedem
    Zeichen genauer hinsehen, nur „spricht für einen Schaden“ anstreichen) im Mittel näher an der wahren Mangelsumme als die der Checkliste, und beide
    näher als ohne Besichtigung. Von allen ersten Zeichen gehören 40 bis 70 % zu einem echten Mangel. Überschlag mit den
    Startwerten: rund 50 %. Liegt der Lauf außerhalb, Parameter anpassen, nicht den Test.
- **Commit:** `ZR: Rundgang füllt die Akte`
- **Schnitt:** `pnpm verify:kurz`, `pnpm e2e:kurz`, Bericht „Stand Teil A“, STATUS, push. Hier endet die erste Sitzung.

## Aufgaben Teil B: Oberfläche

Vor T7 den Skill `frontend-design` laden, verbindlich gegen ADR 0012.

### T7a – Aussehen nach Henriks Rückmeldung (27.12.2026)
- **Abhängig von:** nichts, kann auch vorgezogen werden
- **Dateien:** `komponenten/grundriss/{GrundrissBereich,Hausansicht,GrundrissZeichnung}.tsx`, `grundriss.test.tsx`,
  `sim-core/src/grundriss/{moebel,typen}.ts`, ADR 0014 Punkt 6
- **Änderungen:**

| Rückmeldung | Umsetzung |
|---|---|
| Zimmerzahl steht doppelt, man sieht sie im Plan | Der Absatz über dem Plan entfällt samt „2 Zimmer“. Straße und Hof stehen schon in der Zeichnung und am Nordpfeil |
| Etage nicht als Satz, sondern kurz | Angabe direkt an der Zeichnung: „5. OG von 7“, „EG“, „3. OG, ganz oben“. Im Mehrfamilienhaus „Wohnung 7, 2. OG links“ statt „Einheit 7, 2. Obergeschoss links“ |
| „Die Möbel sind ein Beispiel“ raus | Der Satz entfällt ersatzlos |
| Bewegliche Möbel weglassen | Gezeichnet wird nur, was fest ist: Bad immer, Küchenzeile bei vermieteter Wohnung oder Einbauküche. Bett, Sofa, Schrank, Tische und Balkonmöbel fallen im Exposé und im Bestand weg |

- **Bleibt:** Bei einer leeren Wohnung ohne Küche steht kurz „ohne Küche“ an der Zeichnung, denn das kostet Geld. Die Bewertung des Schnitts rechnet
  weiter mit Stellflächen, nur unsichtbar. In Akademie und Übung bleiben die Möbel, weil es dort darum geht, was hineinpasst. Der
  Vorlesetext der Zeichnung nennt Zimmer, Etage und Himmelsrichtung weiterhin, sonst fehlen sie ohne Bild.
- **Tests:** Exposé und Bestand zeigen kein bewegliches Möbel; der Beispielsatz kommt nirgends vor; Zimmerzahl nur im Vorlesetext;
  Raumnamen verdecken Bad und Küche nicht (Desktop und 360 px).
- **Akzeptanz:** Bilder vorher und nachher im Bericht, Henrik sieht sie bei der Abnahme.
- **Commit:** `ZR: Grundriss ohne Möbel und mit kurzer Etage`

### T7 – Marken auf Grundriss, Lageplan und Hausansicht
- **Abhängig von:** T4, T7a
- **Schnittstelle:** `stellenImPlan(g: Grundriss, objektart): Partial<Record<Stelle, { raum: string; x: number; y: number }>>` in
  `grundriss/stellen.ts`; `Marken` als Ebene über den bestehenden Zeichnungen
- **Regeln:** offen als Ring, gesehen als gefüllter Punkt, angestrichen als Haken in Karmin. Form und Vorlesetext sagen dasselbe wie die
  Farbe. Ziele mindestens 44 px, auch auf 360 px Breite, ohne Raumnamen zu verdecken.
- **Tests:** Über alle vier Haustypen, 25 bis 140 m² und ein bis fünf Zimmer hat jede Wohnungsstelle einen Raum, liegt darin und mindestens
  60 cm neben der nächsten. Sechs Referenzpläne als Schnappschuss.
- **Commit:** `ZR: Marken auf den Zeichnungen`

### T8 – Seite Rundgang
- **Abhängig von:** T6, T7 · **Route:** `/spiel/$spielId/markt/$angebotId/besichtigung`
- **Inhalt:** drei Stationen (Draußen, Im Haus, Wohnung) mit Zeichnung und **Liste derselben Stellen**. Rechts oder darunter die Karte der gewählten
  Stelle: ein bis zwei Sätze, „Genauer hinsehen“, „Anstreichen“. Kopf mit „5 von 14 Stellen angesehen“. „Rundgang
  beenden“ zeigt, was offen blieb; im Lernmodus fragt der Mentor einmal nach der wichtigsten offenen Stelle („Warst du im Keller?“).
- **Regeln:** keine Uhr, keine Animation über 300 ms, `prefers-reduced-motion` beachtet. Ungesehene Stellen stehen ohne Hinweis im DOM. Texte
  mit du, ohne Gedankenstriche, Fachtexte mit Vermerk „geschätzt“ in der Erklär-Karte.
- **Tests:** ganzer Rundgang nur mit Tastatur; Fokus bleibt nach jedem Blick auf der Stelle; Vorlesen nennt Ergebnis und Zahl der angesehenen Stellen.
- **Commit:** `ZR: Seite Rundgang`

### T9 – Exposé, Nachrichten, Bestand
- **Abhängig von:** T8
- **Inhalt:** Prüfschritt mit den Zuständen Termin gebucht, Termin heute, besichtigt (mit Zahl der offenen Stellen). Im Exposé der Bereich „Deine
  Besichtigung“ mit Plan, Anstrichen und Kostenspanne; er bleibt nach dem Kauf im Bestand lesbar. „Nach meiner Checkliste besichtigen“ ab
  drei Rundgängen. Links zu Lektion 29. Bericht des Gutachters und Rückblick nennen das Bauteil.
- **Akzeptanz:** Der Kalkulator rechnet mit der Spanne aus den Anstrichen. Kein Text behauptet „kein Verdacht“ für eine ungesehene Stelle.
- **Commit:** `ZR: Besichtigung in Exposé, Post und Bestand`

### T10 – Abnahme, Balance, Bericht
- **Abhängig von:** T9
- **Schritte:** E2E `rundgang.spec.ts` (Desktop und Handy): buchen, Monat weiter, alle Stellen ansehen, anstreichen, beenden, Kauf, Rückblick; dazu ein früh beendeter Rundgang.
  Axe über die neue Seite in hell, dunkel und kontrast. Balance-Lauf vor und nach dem Sprint mit INV-38 und INV-39.
  Agenten `fach-pruefer` und `ux-reviewer`. ADR 0014 auf „angenommen“, `13`, `03` (Seite, Route), `02`, STATUS, `sprint.ts`, `docs/berichte/sprint-ZR.md`.
- **Commit:** `docs(ZR): Bericht, STATUS, Sprintzähler`

## Definition of Done
- [ ] In jedem Spiel gibt es Angebote mit Mangel an Elektrik, im Mehrfamilienhaus auch an Dach und Fenstern, und jeder kostet nach dem Kauf Geld.
- [ ] Der Rundgang geht mit Maus, Finger, Tastatur und Screenreader; axe ohne schwere Befunde, nichts läuft auf 360 px über.
- [ ] INV-09 hält: Kein Zeichen, Mangel oder Betrag einer ungesehenen Stelle steht in Sicht, DOM oder Nachricht.
- [ ] INV-38 bleibt grün, INV-39 ist grün, Trefferquote und Balance-Zahlen stehen im Bericht.
- [ ] Baujahr der Heizung stimmt vor und nach dem Kauf überein.
- [ ] Spielstände mit Schema 10 laden, laufende Besichtigungen gehen weiter.
- [ ] Wer den Rundgang nie öffnet, kann das Spiel wie bisher durchspielen.
- [ ] `pnpm verify` und `pnpm e2e:kurz` grün; geänderte Golden-Hashes mit Ursache.

## Demo und Abnahme-Checkliste (Henrik, 10 Minuten)
1. Neues Spiel, Wohnung in Bremen, „Besichtigung buchen“ für 3 Punkte, einen Monat weiter: Die Post meldet den Termin.
2. Rundgang öffnen, Sicherungskasten antippen: Du liest, was du siehst, oben steht „1 von 14 Stellen angesehen“.
3. Eine auffällige Stelle anstreichen: Sie wird im Plan karminrot und die Kostenspanne ändert sich.
4. Seite neu laden: Dieselben Stellen, dieselben Sätze.
5. Alle 14 Stellen ansehen und beenden: Nichts steht mehr als „nicht angesehen“ da.
6. Bei einer zweiten Wohnung nach drei Stellen beenden: Elf stehen als „nicht angesehen“ da, nicht als „kein Verdacht“.
7. Dasselbe auf dem Handy mit einem Mehrfamilienhaus: Dach und Fassade sind auf der Hausansicht antippbar.
8. Urteil: Fühlt es sich nach Besichtigung an? Ist es beim dritten Mal noch gut? Danach entscheidest du über Paket 3.

## Nicht dabei
- Straßenname, Fassade und Objektname für Wohnungen, Hinweise vom Makler und Nachbarn (Paket 5), Dokumente selbst lesen (Paket 3)
- Wirkung des Schnitts auf Miete und Preis (LR-92), Plan in der Marktliste, mehr Vielfalt für kleine Wohnungen
- Rundgang durch jede Wohnung eines Mehrfamilienhauses, mehrere Gewerke zugleich, Besichtigung im Bestand

## Risiken
| Risiko | Gegenmaßnahme |
|---|---|
| Hinweise sind Raten oder verraten alles | Band 40 bis 70 % in INV-39, gleicher Text bei Fehlalarm |
| Erfundene Baukunde | Status GESCHÄTZT, `fach-pruefer`, Austausch der Texte nach Q21 ohne Codeänderung |
| 14 Stellen werden lästig, oder alle werden nur durchgeklickt | kurze Texte, teure Stellen zuerst, Checkliste ab dem dritten Mal, kein Zwang |
| T3 ändert viele Goldens | eigener Commit, Ursache im Test, vor den Rundgang-Aufgaben |
| 14 Marken auf 30 m² zu eng | Abstandstest in T7, die Liste ist immer vollständig |
