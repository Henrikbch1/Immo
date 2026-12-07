# Sprint Z12 Bewirtschaftung IV: Steuern und Jahresabschluss

Umsetzung in einer Sonnet-Sitzung (Branch `ccr-eecaf1fb-uxl0u8`), Plan `docs/plan/sprints/Z12.md` (Ergebnis von T0 dort am
Ende der Aufgaben), je Block ein Commit `Z12: …`. Das Limit des Einstiegsbundles (180 KB gzip, ZQ T9) wird nach allen
Sprints besprochen und ist hier kein Prüfpunkt (Auftrag des Nutzers).

## Stand

| Block | Stand | Commit |
|---|---|---|
| T0 Plan verfeinern | fertig (Abschnitt „T0-Ergebnis“ in `Z12.md`, Golden T11 statt T10) | siehe `git log` |
| T1 Steuerparameter und Tarif | fertig: `steuer/{parameter,typen,tarif}.ts` (§ 32a 2026 in ganzzahliger Rechnung, Variante A und `TARIF`, Steuerwirkung mit Begrenzung der Erstattung), Golden T11, Properties gegen eine Gleitkomma-Referenz und Monotonie | siehe `git log` |
| T2 AfA und Kaufpreisaufteilung | fertig: `steuer/{afa,aufteilung}.ts` (linear nach Baujahr, monatsgenau ab Nutzen-Lasten-Wechsel, Tranchen, Referenz-Bodenanteil), INV-25 als Property | siehe `git log` |
| T3 Ergebnis aus dem Hauptbuch | fertig: `steuer/{klassen,select,ergebnis,profil}.ts`, `Spielstand.steuer`, Schema 8 mit Migration, Buchungsart `EST_BESCHEID`; INV-04 als Property (Ergebnis nur aus dem Journal), echtes Spiel liefert nur Buchungen mit Objekt | siehe `git log` |
| T4 15-%-Grenze | fertig: `steuer/fenster15.ts` (Fenster 36 Monate, Golden 30.000 / 30.001, Anti-Aufteilen als Property, rückwirkende Neurechnung) | siehe `git log` |
| T5 Steuerjahr, Erklärung, Bescheid | fertig: `steuer/{jahr,engine,befehle}.ts` (B05), Strom `TAX`, Befehle `steuererklaerungAbgeben`, `kaufpreisaufteilungSetzen`, `grenzsteuersatzSetzen`, Nachrichten `STEUERERKLAERUNG_FAELLIG`, `STEUERSCHAETZUNG`, `STEUERBESCHEID`, `STEUERAENDERUNG`, Katalog `steuer.json` (drei EXTERN-Einträge), Beiträge zum Kalender (`STEUER_ERKLAERUNG`, `STEUER_BESCHEID`). Zwei-Jahres-Test im Kern: Kauf in Jahr 1, Erklärung im Januar, Bescheid 2 bis 6 Monate nach der Abgabe mit Buchung im Bescheidmonat, nie im Steuerjahr; Nachzahlung hält „Weiter“ an; Fristablauf ergibt die Schätzung; Überschreitung der 15-%-Grenze erzeugt einen Änderungsbescheid | siehe `git log` |
| T6 Fach-Prüfung Steuer | fertig (Agent `fach-pruefer`, Modell sonnet, Prüfprotokoll unten); „hoch“ behoben: Texte für alle zehn Hinweise, Schlüssel, Posten der Steuer-Kennzahlen mit Vollständigkeitstest (`texte/steuerTexte.test.ts`); „mittel“ und „niedrig“ behoben bis auf die unten genannten Punkte | siehe `git log` |
| T7 Jahresabschluss, Kern | fertig: `zeit/{jahresabschluss,pflichten,jahresabschlussTypen}.ts` (A15 im November Vorankündigung, A15 im Dezember Vermögensstand, B05 im Januar „Jahresabschluss bereit“ mit Halt bei Bestand), Selektor `pflichten(s, jahr)` (Abrechnungen und Steuererklärung mit Frist, Standardfolge, dringend) | siehe `git log` |
| T7 Jahresabschluss, Oberfläche | fertig: Seite `/spiel/$spielId/jahresabschluss?jahr` (`seiten/jahresabschluss/`: Stand am Jahresende, Pflichten mit Frist, Zustand in Worten und Folge bei Versäumnis, Steuerkarte mit Vorschau und „Steuererklärung abgeben“), Zeitleiste zeigt „Jahresabschluss bereit“, „n Pflichten offen“ oder „Debrief offen“ als Link ohne Halt, Links aus Posteingang und Kalender. Der Posteingang kennt keine Gruppen; die Nachrichten tragen das Jahr im Titel (Abweichung) | siehe `git log` |
| T8 Steuern-Seite (S-30) | fertig: `/spiel/$spielId/steuern?jahr&objekt` (`seiten/steuern/`: Anlage V mit `scope` und `<tfoot>`, Steuerwirkung, Brücke als Tabelle statt Grafik (laut Sprintdatei zulässig), 15-%-Balken mit Text, Spekulationsfrist, Bescheide-Archiv, Annahmen mit Kaufpreisaufteilung und Steuerrechnung), Erklär-Karte AfA/Ergebnis/Wirkung (`afaErklaerung().teile`, `ergebnisKennzahlen`), AK-S30-1 über Golden T11 im Ansichtstest, AK-S30-3: S-24 zeigt den 15-%-Stand aus derselben Quelle, AK-S30-4: Bescheide und Erklärung im Kalender mit Link. Fußzeile ohne Gedankenstrich | siehe `git log` |
| T9 Jahresbericht und Debrief v1 | fertig: Kern `projektion/jahresbericht.ts` (Vermögens-Wasserfall mit Schluss auf das Vermögen, vier Kernkennzahlen mit Erklär-Karte, Chronik des Jahres, Fünfer-Raster ohne Gesamtnote, Bewirtschaftungs-Cashflow), `zeit/debrief.ts` (Befehle `debriefFortsetzen`, `debriefUeberspringen`, `debriefLaterFortsetzen`, `vorsatzSetzen`, drei DESIGN-Parameter), Seiten `/spiel/$spielId/jahresbericht?jahr` und `/debrief?jahr` (fünf Karten, Fokus auf die Überschrift, Überspringen immer sichtbar, später fortsetzen, Vorsatz mit Vorschlägen), Link im Jahresabschluss; Vorsatz des Vorjahres steht in der Karte „Was war geplant?“ (AK-S36-4). Tests: Kern 14, Berichte 7, Debrief 12, Vollständigkeit der Kennzahltexte | siehe `git log` |
| T10 E2E | fertig: `e2e/jahresabschluss.spec.ts` (ein Jahr mit allen Pflichten: Abschluss, Steuererklärung abgeben, Steuern, Jahresbericht mit Erklär-Karte, Rückblick in fünf Karten mit Vorsatz; axe hell und dunkel mit Daten; 320 px ohne Seitwärtsscrollen), vier neue Routen in `a11y.spec.ts`. Fund und Fix: die Steuern-Seite lief bei 320 px über (Raster ohne `minmax(0,1fr)`); `pnpm e2e:kurz` 155 grün | siehe `git log` |

## Prüfprotokoll Fach-Prüfung (T6)

- Tarif § 32a 2026 (Koeffizienten, Zonengrenzen, Abrundung) und die ganzzahlige Umrechnung stimmen mit `09` Bundeswerte und Recherche 23 §1 überein; im Vault fehlt § 32a weiter (LR-21, Aufnahme offen). AfA-Sätze, 15-%-Grenze, 36 Monate, Spekulationsfrist stimmen mit dem Vault (Stand 2026-09-27). Golden T11 stimmt mit dem Vault-Beispiel.
- Behoben: fehlende Texte der Vereinfachungen (hoch); Spielregeln (Schätzung, Rückwirkung) nicht mehr als Rechtslage formuliert; Handlungsempfehlungen in `lern.bescheid` und `ev.ES2` neutralisiert; `lern.anschaffungsnah` und `lern.steuererklaerung` an den Vault angeglichen (Werbungskosten umfassen Zinsen und AfA, netto, Anschaffung); Parameter tragen den Stand ihrer Quelle (Tarif 2026-11-27, Vault 2026-09-27, Grenzsteuersatz 2021-02) und Quelle `09`/`23` statt „09 Bundeswerte“; Hinweis zur Zonengrenze (45 % ab 277.826 Euro); Plan 02 führt Tarif und Rundung als BELEGT (extern).
- Neu im Lücken-Register: LR-76 bis LR-81 (Steuerverfahren, Vorauszahlungen, Versicherungsleistung im Fenster, Rücklagenverbrauch, Jahreswechsel und Tarif-Fortschreibung, Finanzierungsnebenkosten).
- Offen (niedrig): `tax.afa.zeitanteil` trägt die Einheit `anteil` für eine Monatszahl; Freigrenze 1.000 Euro der Spekulationsfrist ist kein Parameter (Z12 zeigt nur die Frist); der Tarifjahrgang DE-2026 gilt für alle Spieljahre (LR-80).

## Prüfprotokoll Sprint-Ende (code-review, simplify, ux-reviewer)

**code-review (mittel):** sieben Befunde.
- Behoben: Die Erklär-Karte von Ergebnis und AfA nimmt jetzt den Wissensstand des gezeigten Ergebnisses (`afaBasisZu`), sonst addierte sich die Herleitung bei einer rückwirkenden Überschreitung der 15-%-Grenze nicht zur Zahl daneben (Test im Kern). Ein abgeschlossener Rückblick bleibt es bei „später fortsetzen“ oder „überspringen“ (Test). Ein Vorsatz, der kein Text ist, wird abgewiesen statt zu stürzen (Test). Rundung im Jahresbericht über `roundHalfAwayFromZero`. „Aufteilung festlegen“ schreibt auch den Referenzwert als Vertragswert fest.
- Offen (niedrig): Eine Schätzung (Status `GESCHAETZT`) lässt sich nicht mehr durch eine späte Erklärung ersetzen und löst keinen Änderungsbescheid aus; `ursacheObjekt` nennt bei mehreren Objekten das erste mit überschrittener Grenze. Beides gehört zu LR-76 (Steuerverfahren).

**simplify (vier Winkel):** behoben: eine gemeinsame Prüfung des Suchparameters `jahr` (`spiel/suche.ts`), ein Satz zur Steuerwirkung für Abschluss und Steuern, tote Felder und Re-Exporte entfernt (`abgegeben`, `bereitMonat`, `DebriefAnsicht.raster`, `KARTEN`), `steuernErklaerung` und `ergebnisKennzahlen` rechnen die AfA-Basis einmal, die Streuungsschwellen sind Parameter (DESIGN), die Streuung zählt nur Objekte, die am Jahresende schon dir gehörten, der Cashflow der Steuern-Brücke und des Jahresberichts ist per Test dieselbe Zahl.
Bewusst nicht umgesetzt, mit Grund:
- Wissensmonat im `ObjektErgebnis` speichern: Änderung am Spielstandschema und an den Goldens, steht für den Sprint der Steuerverfahren an (LR-76).
- Steuerwirkung, Spekulationsfrist und Brücke als Kern-Selektoren: lohnt, wenn Z13 Verkauf und Cockpit dieselben Zahlen brauchen.
- Gemeinsame Bausteine für Umschalter Diagramm/Tabelle, Jahreswahl, Erklär-Zahl, Leerzustand und Test-Gerüst: gehören in den Design-Durchgang nach dem letzten Sprint.
- Journal-Durchläufe zusammenfassen und `abschlussHinweis` memoisieren: gemessen nicht nötig, Jahresberichte sind Leseseiten.
- Parameterwerte in Fließtexten (200 Zeichen, 36 Monate): mit dem Texte-Durchgang.

**ux-reviewer (Desktop, Tablet, Handy 360 und 320 px, hell und dunkel):** kein Seitwärtsscrollen, Fokusring und Fokus auf der Überschrift stimmen, keine Gedankenstriche, Pillen oder Mittelpunkte, Zahlen von Steuern und Jahresbericht stimmen überein.
- Behoben: Anlage V ohne Mindestbreite bei einem Objekt (Beträge waren hinter dem Wisch), Hinweise der Zeitleiste auf dem Handy sind beim Fokus sichtbar, Achsenmarken des Wasserfalls nach Breite, `scroll-mt` für Überschrift und Anker unter der Kopfzeile, Fortschritt „Karte n von m“ unter der Überschrift statt darüber, der Knopf im Rückblick heißt „Nächste Karte“ (nicht mehr „Weiter“), `sprint.ts` auf Z12.
- Offen: Der Wasserfall beginnt bei null (bewusst: Balken ohne Nullachse wären irreführend; die Werte stehen daneben als Text). Die Meldung nach dem Jahreswechsel zeigt „Zur Entscheidung“ und „Bericht ansehen“ ohne Trenner, und der Toast belegt bei 320 px viel Platz (Shell, vor Z12, Design-Durchgang). Kernzahlen zweispaltig bis 900 px (niedrig).

## Abweichungen


- Die Nachricht „Steuererklärung fällig“ verfällt im Monat nach dem letzten Abgabemonat (die Frist einer Nachricht ist der Monat des Verfalls, `spieler` B08); `Steuerjahr.frist` ist der letzte Abgabemonat.
- Der Chronik-Eintrag der Akzeptanz ist der Bescheid selbst (`steuer.bescheide`) plus die Nachricht im Posteingang; die Ereignis-Chronik führt nur Katalog-Instanzen und bindet die Steuernachrichten erst, wenn eine Welt mit Katalog läuft.
- Der Bescheidmonat steht im Kalender als „noch nicht sicher“, weil er aus einem Wurf kommt (`tax.bescheid.dauer`, GESCHÄTZT).
- Ein Jahr bekommt einen Abschluss, wenn du es ganz gespielt hast (Start spätestens im Januar) oder darin Bestand hattest (`hatAbschluss`). Das angebrochene Startjahr (Start im November) hat keinen Abschluss, weil „Weiter“ sonst im zweiten Spielmonat anhielte und die frühen Migrationsfixtures (Schema 3) nicht mehr bitgleich zum neu gespielten Stand wären.
- Ohne Bestand ist „Jahresabschluss bereit“ eine Information ohne Halt (AK-O09-1 verlangt „hält immer an“; ohne Pflichten gäbe es nichts zu entscheiden).
- Die WEG-Jahresabrechnung ist keine eigene Pflicht: die Abrechnungsspitze bucht A15 im Dezember ohne Entscheidung, die Prüfung der WEG-Abrechnung steckt im Modus „prüfen“ der Nebenkostenabrechnung (Z10).
- T9: Kein Posteingang-Gruppieren, keine Schattenrechnung, Karte 3 ohne Etikett „Pech oder Glück“ (Ursachen stehen als Chronik), das Vorsatz-Cockpit kommt mit Z13.

## Opus-Abschlussreview (07.12.2026)

Branch `ccr-dade4234-lh4ead` (Stand `ccr-eecaf1fb-uxl0u8` gemergt). Gelesen: Steuerkern (Tarif, AfA, Aufteilung, Ergebnis,
15-%-Grenze, Jahr, Engine, Befehle), Jahresabschluss, Pflichten, Debrief, Jahresbericht, Migration und die Ansichten von
Jahresabschluss, Steuern, Jahresbericht und Rückblick. Tarif 2026 nachgerechnet (Zonen, Teiler, Wertebereich ohne Überlauf).
Vier Befunde behoben, jeder mit Test, der ohne den Fix fehlschlägt:

- **Objekt im Übergang am Jahresende (hoch).** Ist der Kaufpreis im Dezember fällig, kommt der Nutzen-Lasten-Wechsel erst im
  Januar (`nlw = kaufpreisFaellig + 1`). Der Vermögensstand aus A15 zählte das Objekt nicht: Im Test fehlten rund 185.000 € im
  Vermögen, der Wasserfall zeigte eine „Wertänderung“ von minus Kaufpreis, und mit Darlehen ging er nicht mehr auf
  (Auszahlung auf dem Konto, Restschuld nicht gezählt). Jetzt zählen bezahlte Deals mit Kaufpreis und ausgezahlten Darlehen.
  Die Zahl der Objekte bleibt bei den übergebenen (Raster und Pflichten unverändert).
- **Steuervorschau im Jahresabschluss (mittel).** Die Karte zeigte bei offener Erklärung „Steuer nach heutigem Stand“ aus
  dem Januar. Nach einer Änderung von Variante, Grenzsteuersatz oder Aufteilung wich sie von der Steuern-Seite und vom
  späteren Bescheid ab. Jetzt rechnet sie wie die Abgabe; ebenso die Erinnerung im letzten Abgabemonat.
- **Formular „Steuerrechnung“ (mittel).** Bei einem abgegebenen Jahr stand im Formular die eingefrorene Eingabe dieses Jahres
  statt deiner aktuellen Einstellung, und „Übernehmen“ verglich gegen sie. Der Satz über der Tabelle nennt weiter die Rechnung
  des Jahres.
- **Versäumte Pflicht (mittel).** Eine geschätzte Steuer und eine verfristete Abrechnung standen im Jahresabschluss als
  „Erledigt“. Jetzt „Frist verstrichen“ mit der eingetretenen Folge; sie zählen nicht als offen (Kern: `Pflicht.versaeumt`).
- Text: Die Zeitleiste sagte „Debrief offen“, die Oberfläche sonst „Rückblick“. Jetzt „Rückblick offen“.

Geprüft und ohne Befund: Ergebnis nur aus Buchungen mit Objekt, Umgliederung der Erhaltung in Tranchen, Deckel der AfA am
Restbuchwert, Änderungsbescheid nur bei festgesetzten Jahren und offenem Fenster, Bescheid nie im Steuerjahr, Schlüssel der
Nachricht „Steuererklärung fällig“ zwischen Engine und Befehl, Migration v7 → v8, Fokus und Überspringen im Rückblick.

**Bleibt offen (wie im Auftrag benannt, mit Zielsprint):** Schätzung nicht durch späte Erklärung ersetzbar und `ursacheObjekt`
bei mehreren Objekten (LR-76, Sprint der Steuerverfahren); Wasserfall ab null mit Werten als Text (bewusst); Toast nach dem
Jahreswechsel bei 320 px (Design-Durchgang); Schattenrechnung auf Karte 2 und Vorsatz-Cockpit (Z13). Die Vermögenszahl
außerhalb des Jahresberichts (`nettovermoegen`) ist vom Übergang nicht betroffen: Kaufpreis (A07) und Übergabe (B06 des
Folgemonats) liegen im selben Monatswechsel, ein gespeicherter Stand liegt nie dazwischen. Nur der Stand aus A15 im Dezember
fällt in diese Lücke.
