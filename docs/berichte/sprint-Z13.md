# Sprint Z13: Bewirtschaftung V, Zeitbudget, Delegation, Politur und Meilenstein M-C

**Stand (laufend, je Block eine Zeile):**

| Block | Commit | Anmerkung |
|---|---|---|
| T0 Plan | (dieser Bericht) | Entscheidungen unten; kein Worker-Umbau offen (Z11 hat ihn umgesetzt) |
| T1 Zeitbudget | siehe `git log` „Z13: Zeitbudget“ | Schema 9 mit `zeit`; Golden-Hash neu wegen Schema 9 und Feld `zeit` (Ursache im Test vermerkt) |
| T2 Delegation Kern | siehe `git log` „Z13: Delegation“ | `dienstleister/*`, Honorar `VERWALTER_HONORAR` (A03, nie umlagefähig), Fehlerminderung der NKA, Mahn-Automat (`VERWALTER_MAHNUNG`), Vergleich mit `explain`. WEG-Verwalter bleibt im Hausgeld (kein Eingriff in `weg/`). E2E `markt.spec`: 6 statt 10 Angebote wegen 12 AP je Monat (INV-31)
| T7 Regression Kern | siehe `git log` „Z13: 40-Jahre-Property-Lauf“ | `regression/langlauf.test.ts`: 480 Monate, zufällige zulässige Befehle, Invarianten und Konto je Monat, Hash gleich. Laufzeit etwa 4 s je Lauf; im Tor 2 Seeds, `pnpm langlauf` (25 Seeds) als CI-Schritt. P4-Abnahme: INV-20/25/26/27/35/36 haben Tests aus Z9 bis Z12; R-09 ist ein Lücken-Register-Eintrag (Grunderwerbsteuer-Rundung), kein Test. Standardfolgen (A11) prüfen ohne AP (`validiereFachlich`) |
| T3 Oberfläche Delegation | siehe `git log` „Z13: Abwägung“ | Abschnitt „Verwaltung: selbst oder abgeben“ im Reiter Kosten und Instandhaltung (`seiten/delegation/*`), Vergleich als Tabelle (Diagramm laut „Sprint zu groß“ gestrichen), Entscheidungsdialog mit Folgen, AP in der Zeitleiste mit Engpass-Text. Vorbestehender Flake `afa.test.ts` (Kaufpreis 1 Cent) mit Untergrenze 1.000 € behoben |
| T4 Chronik | siehe `git log` „Z13: Chronik“ | Route `/chronik` (Suchparameter typ, objekt, von, bis, suche), Reiter „Chronik“ im Objekt-Detail; Einträge aus Befehlslog, Katalog-Nachrichten, Hauptbuch, Nachrichten und Bauprojekten abgeleitet (AK-S10-1 ohne Verkauf, den das Spiel noch nicht kennt); Suche über 240 Monate unter 200 ms (AK-S10-2). Schritt 4 (Tagebuch-Notiz, „Kann wegfallen“) nicht umgesetzt, geht nach P6 |
| T5 Cockpit und Objekt-Detail | siehe `git log` „Z13: Objekt-Detail“ | Cockpit nach `seiten/cockpit/*` zerlegt (Seite 70 Zeilen, Teile unter 100), Charakterisierungstest, Block „Dein Ziel“ mit Vorsatz aus dem Debrief und freien AP. Objekt-Detail: Reiter Steuern (Satz und Link auf S-30, laut „Sprint zu groß“ ohne eigene Tabelle) und Chronik belegt; Reiter Wertentwicklung und Dokumente bleiben Leerzustand, `Cashflow nach Steuern` und Status „Mieterhöhung möglich“ als Rest in Z14 |

## T0 Entscheidungen

- AP-Budget: 12 (angestellt), 14 (selbständig) je Monat, Übertrag höchstens 1 (alle DESIGN, `player.ap.*`). B08 setzt den
  Monat neu: Grundlage minus Verwaltungsbedarf aller Objekte (Sockel 2 plus 1 je Einheit, gemindert durch Delegation) plus Übertrag.
- AP-Kosten tragen 20 Befehle (1 bis 2 AP); Befehle ohne Eintrag und Standardfolgen kosten nichts. Die Prüfung läuft nach der
  Fachprüfung (fachliche Fehler haben Vorrang), eine Ereignis-Entscheidung kostet den Folgebefehl.
- Delegation: Rollen Hausverwaltung, Mietverwaltung, SEV (WEG-Verwalter nur als Matrixzeile, im Hausgeld). Die Matrix trennt
  Hausverwaltung und Mietverwaltung nicht, die Abstufung der Aufgaben ist DESIGN.

| T10 Usability-Check M-C (`docs/qa/usability-check-M-C.md`) | fertig |
| T8 E2E-Langlauf (`e2e/langlauf.spec.ts`), axe für P4-Routen und Verwaltungsdialog | fertig |

Funde aus T8: (1) Der Verwaltungsdialog übernahm die gewählte Rolle nicht (Dialog mit `key` neu gemountet).
(2) Breite Tabellen im Scrollbereich weiteten auf dem Handy die Seite, weil `sr-only`-Texte ohne Bezugsfeld
absolut positioniert waren (`relative` am Scrollbereich).

| T9 Meilenstein M-C: Abdeckung und Mutation | fertig |

- Abdeckung (Z13): Web 72,0 % Zeilen / 61,2 % Zweige, sim-core 96,6 % / 85,3 %. Schwellen in `vitest.config.ts`: Web 69/60 (M-B: 64/55, plus 5 Zeilen), sim-core 96/85.
- Mutation (Stryker, `src/dienstleister/`, `spieler/zeitbudget.ts`): vorher 68,1 %, nach neuen Tests 74,7 %. `befehle.ts` 94 %, `engine.ts` 76 %, `zeitbudget.ts` 87 %, `delegation.ts` 100 % (erster Lauf).
  Übrig sind überwiegend gleichwertige Mutanten (Sortierung der Objektliste, Engine-Id, Schutzbedingungen) und Beschriftungen der Erklär-Kennzahlen in `logik.ts` (54 %).

## Meilenstein M-C und Abschluss

- `fach-pruefer`: keine als BELEGT getarnte Fachbehauptung. Umgesetzt: Quellenangabe der Honorare (Vault-Stand, belegt nur „nie umlagefähig“), Kommentar zur Matrix (Mietverwaltung DESIGN, SEV abgeleitet), Satz zur Steuer im Delegationstext abgeschwächt.
  Rest: Beleg für „Verwalterhonorar = Werbungskosten sofort“ im Vault fehlt (ABGELEITET, Recherche-Backlog); LR-42 soll Qualitätswerte mit abdecken; WEG-Verwalter „NKA“ ist die WEG-Jahresabrechnung.
- `ux-reviewer`: keine kritischen Befunde, kein seitlicher Seitenscroll. Umgesetzt: Minus und Dezimalkomma im Dialogtext, doppelter Standardfolgen-Text.
  **Rest (Zielsprint Z14 oder ZQ):** Vergleichstabelle, Hausgeld und Wirtschaftsplan auf dem Handy als Karten statt scrollender Tabelle (schwer, Hauptaktion liegt außerhalb des Sichtbereichs); Folgenvorschau in Euro je Jahr und Laufzeit im Dialog; Hinweis „niedriger ist besser“ an der Fehlerrate; Fokusreihenfolge Fußzeile vor Kopf.
- Nicht gelaufen: `code-review` und `/simplify` (für die Opus-Abschlusssitzung vorgesehen, `sprints/README.md` §3); Tagebuch-Notiz, Diagramm im Vergleich, Verkauf in der Chronik (Spiel hat noch keinen Verkauf).
- Nicht umgesetzt für Z14: Objekt-Detail KPI „Cashflow nach Steuern“, Chip „Mieterhöhung möglich“, Reiter Wertentwicklung und Dokumente (Leerzustand mit Sprint-Hinweis).
- Usability-Test M-C: Leitfaden bereit (`docs/qa/usability-check-M-C.md`), Durchführung durch Henrik steht aus.

## Opus-Abschlussreview (07.12.2026)

`code-review` (medium) über `main..ccr-cc00f181-xfull2` (48 Commits). `pnpm verify:kurz` grün (158 Dateien, 1.423 Tests),
`pnpm e2e:kurz` grün (161). `/simplify` nicht gelaufen: das Review hat keine Doppelungen gemeldet.

Behoben (Commit „Z13 Review: Mindestbudget gegen Festsitzen bei 0 AP“):

1. **Festsitzen bei 0 AP:** Ein Bestand mit Zeitbedarf über dem Budget (etwa vier ETW bei 12 AP) drückte das Budget
   jeden Monat auf 0. Ohne Übertrag gingen dann weder `delegieren` (1 AP) noch Steuererklärung (2 AP). Neuer Parameter
   `player.ap.mindest` = 2 (DESIGN, L-32): Das Netto fällt nie darunter. Test in `zeitbudget.test.ts`.
2. **Beauftragen trotz laufendem Vertrag:** Der Vergleich bot für andere Rollen „beauftragen“ an, der Befehl scheiterte
   immer mit `DELEGATION_EXISTIERT`. Jetzt steht dort, dass ein Wechsel erst nach der Kündigung geht.
3. **Handy (ux-reviewer-Rest):** Vergleich, Hausgeld und Wirtschaftsplan stehen unter der Breite `mittel` als Karten
   (Muster Bauteilplan), Knopf, „Umlegbar“ und „Begründung“ ohne seitliches Scrollen.
4. Folgenvorschau im Dialog sagt „bleibt gleich“ statt „+0,0 Prozentpunkte“; Chronik schlägt auch bei reinem
   „bis“-Filter vor, den Zeitraum zu lockern.

Offen mit Zielsprint:

| Punkt | Ziel |
|---|---|
| Vault-Beleg „Verwalterhonorar = Werbungskosten sofort“ (heute ABGELEITET) | Recherche-Backlog, vor P5-Steuerpolitur |
| Objekt-Detail: Kennzahl „Cashflow nach Steuern“, Hinweis „Mieterhöhung möglich“, Reiter Wertentwicklung und Dokumente | Z14 |
| Diagramm im Vergleich, Folgenvorschau in Euro je Jahr und Laufzeit, Hinweis „niedriger ist besser“ an der Fehlerrate, Fokusreihenfolge | ZQ |
| Verkauf in der Chronik | P5 (Spiel kennt noch keinen Verkauf) |
| Tagebuch-Notiz | P6 |
| Usability-Test M-C durch Henrik | offen |
