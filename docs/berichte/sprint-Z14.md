# Sprint Z14: Skalierung I, Mehrfamilienhaus und Portfolio mit Linsen

## Stand
- T1 bis T4 (Commit `Z14: Objektart MFH im Kern, Angebote, Prüfung, Betrieb, Wert`): `Objekt.art` (optional, Fehlen = ETW), `bestand/select.ts`, MFH-Angebot (3 bis 8 Einheiten), Prüfung je Einheit, Übernahme, Betriebskosten je Einheit nach Fläche, Hauspolice, ω je Objektart. 19 Regressionstests.
- T5 (Commit `Z14: Portfolio-Projektion mit Linsen`): `projektion/portfolio.ts`, fünf Linsen mit Einstufung und Code, Summenleiste als Σ der Zeilen, Klumpen mit Rechenweg, Fixture `testhelfer/portfolio.ts` (200 Objekte, rund 1.000 Einheiten), Messtest.
- T6 (Commit `Z14: Portfolio-Übersicht mit Linsen`): Route `/spiel/$spielId/portfolio` (Suchparameter `linse`, `gruppe`, `sort`, `ansicht` mit zod), Summenleiste mit Erklär-Karten, Klumpen, virtualisierte Tabelle (echtes `<table>` mit Platzhalterzeilen), Karten, Massenaktionen mit Folgenvorschau.
- T7 (Commit `Z14: MFH in Markt, Exposé und Objekt-Detail`): Markt-Filter Objektart (URL `art`), Exposé mit Einheitenliste und Prüfstand je Einheit, ohne Merkmal Sonderumlage, Käufer-Makler ohne Halbteilung im Text; Objekt-Detail mit Art, „x von n Einheiten vermietet“, Kostenreiter ohne WEG (`HausKosten`), `ObjektDetail.art` im Kern. `Expose.tsx` zerlegt (Kopf, Text). S-39 war schon portfolioweit und zeigt alle Einheiten des Hauses.
- T8 entfällt (Vergleich S-15, Suchaufträge S-12): laut Plan ganz streichbar, nach Z16 oder P7.
- T9 (Commit `Z14: E2E MFH und Portfolio`): `e2e/mfh.spec.ts` mit Markt (fester Seed), Objekt-Detail MFH im Dezember, Portfolio mit 200 Objekten, Chunk-Größe, axe hell und dunkel. Fixtures `standMitMfh`, `standPortfolio` in `e2e/bestandStand.ts`.

## Abweichungen vom Plan
- `Objekt.art` ist optional, damit alte Spielstände ohne Migration lesbar bleiben.
- Die Prüfung von MFH-Einheiten ist Teil von UNTERLAGEN, ohne eigenen AP-Befehl.
- Kein § 559 BGB für MFH in Z14.
- Hausgeld-Buchungsarten `HAUSGELD_*` werden für MFH als Betriebskosten des Hauses wiederverwendet.
- ETW-Angebote ändern sich durch den MFH-Anteil (`offers.mfh.anteil`), deshalb wurden einzelne Tests angepasst.
- Route heißt `/spiel/$spielId/portfolio` wie alle Spielbereiche (nicht `/portfolio`); Einstieg über einen Link im Bestand.
- Kartenansicht mit Kreisen (T6 Schritt 2, dritte Ansicht) entfällt laut Risikotabelle; Tabelle und Karten bleiben.
- Die Massenaktion „Mieterhöhung prüfen“ ist eine Auskunft mit Link in S-39; „Bewertung anfordern“ und „Stresstest“ stehen als Hinweis auf Z16 und Z17.
- Größenprüfung statt `size-limit`: Das Paket ist im Repo nicht eingerichtet; der E2E-Test prüft den gzip-Chunk der Portfolio-Seite (unter 40 kB, gemessen 6,7 kB).

## Kennzahlen
- Tests: 1466 (Vitest, 165 Dateien), E2E 172 grün (Desktop und Handy), `pnpm verify:kurz` und `pnpm e2e:kurz` grün.
- Portfolio-Chunk 6,7 kB gzip (Grenze 40 kB). `portfolio()` für 200 Objekte mit rund 1.000 Einheiten: Testdatei insgesamt unter 1 s (Grenze im Test 5 s). Im Browser bei 200 Objekten 14 gerenderte Zeilen (virtualisiert), rund 400 ms bis zur Anzeige.

## Fachprüfung (`fach-pruefer`)
- Hinweise der Angebots- und Bewertungsparameter auf Vault-Sprache gebracht (Fallstudien nennen 3 bis 7 Einheiten, Annahme statt Beleg), Text zur Käufer-Makler-Provision ohne Halbteilung für MFH, neues Lücken-Register LR-85 in `docs/plan/02-simulationsmodell.md`.
- Offen: Heizung und Wasser nach Fläche statt nach Verbrauchsanteil (Vereinfachung, Zielsprint Z15).

## UX-Prüfung (`ux-reviewer`)
Behoben:
- Miete je m² in der Einheitentabelle war um den Faktor 100 zu groß (`objektDetail.ts`, Test ergänzt).
- Einheitenliste im Exposé war auf Handy und Desktop abgeschnitten (kein Mindestbreite mehr, Text bricht um).
- Portfolio-Tabelle mit sichtbarem Hinweis, dass sie scrollt.
- MFH-Exposé ohne „Eigentümergemeinschaft“ und ohne „Sonderumlage“ (Baustein `RUECKLAGE_SOLIDE` nur für Wohnungen, Prüfkarte angepasst).
- Objekt-Detail ohne doppelte Aussage „6 von 6 Einheiten vermietet: 6 Einheiten vermietet“; Exposé-Untertitel ohne Großschreibung nach dem Komma.

Offen (Zielsprint Z15 oder ZQ):
- S-39 ohne Massenaktionen, Gruppierung und Virtualisierung; auf dem Handy sehr lange Karten.
- Zeitleiste auf 320 px: Pfeil des Split-Buttons „Weiter“ außerhalb des Fensters (Shell).
- Kleine Klickziele (Textlinks „O1“, „Wie wurde das berechnet?“, Zeilen-Checkboxen unter 24 px).
- Linsen-Reiter wirken wie Textlinks, brechen auf dem Handy um; Klumpen ohne Kostenträger.
- Portfolio-Karten zeigen auf dem Handy 1 bis 3 Linsenwerte und Auswahlfelder statt Sortier-Chips.
- Hinweis zur Kartenansicht nennt keine Sprintnummer.

## Opus-Abschlussreview (07.12.2026)
`code-review` (medium) über `f59c868..1b1013f`, Branch `claude/optimistic-ramanujan-7361cp`. Behoben (Commit `Z14 Review: …`):
- Bauteile eines MFH waren wie bei einer Wohnung Gemeinschaftseigentum (Dach, Fassade, Fenster, Leitungen). Ohne WEG beschloss niemand den Austausch, und dein Auftrag endete mit `BAUTEIL_GEMEINSCHAFT`. Jetzt gehört dir im Alleineigentum jedes Bauteil (`gebaeudeErzeugen` mit `alleineigentum`).
- Ereignisse am Objekt (Heizungsausfall E-26, Elementarschutz E-24, Grundsteuer E-19, Leerstand der Police E-V2, Zähler E-33) entstanden bei einem MFH je Einheit, also mehrfach oder mit vielfacher Rate. Jetzt gelten nur Ereignisse am Mietvertrag je Einheit, alle anderen einmal je Objekt. Für eine Wohnung bleibt alles bitgleich.
- Portfolio-Cashflow ohne Prämie der Hauspolice und ohne Verwaltungshonorar: beide Arten zählen jetzt zu den laufenden Kosten.
- Schäden buchten bei einem MFH Zeilen mit 0 Cent je Einheit; ungenutzte Parameter in `leerstandskosten` entfernt.
- Zwei Regressionstests in `regression/mfh.test.ts`. `pnpm verify:kurz` grün (1468 Tests), `pnpm e2e:kurz` grün (172).

Offen aus dem Review (Zielsprint Z15):
- Die Notreparatur von Dach und Leitungen im Folgemonat läuft auch beim MFH kostenlos („die Gemeinschaft behebt“); beim Alleineigentum sollte sie dich etwas kosten.
- BK-Vorauszahlung der übernommenen MFH-Mieter folgt `hausgeldCent × weg.umlagequote`, die gebuchten Hauskosten dagegen `hausKostenPositionen` (ohne Rücklage, Police getrennt). Die Abrechnung gleicht das aus, die Vorauszahlung ist aber nicht abgestimmt.
- E-19 Grundsteuer prüft beim MFH nur den Status der ersten Einheit.
- Einmalige Kosten (Instandhaltung) fehlen weiter in der Linse Cashflow; das ist gewollt, damit die Leerstandskosten nicht springen.
