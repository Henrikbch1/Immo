# Sprint Z15: Skalierung II, Bank v2, Kreditrahmen und Anschlussfinanzierung

## Stand
- T0 (Commit `docs(Z15): Plan verfeinert`): Entscheidungen zu Fenstern, Standardfolge, Rahmen, Buchungsweg in `docs/plan/sprints/Z15.md`.
- T1 (Commit `Z15: Portfoliobetrachtung und Kreditrahmen`): `bank/portfolio.ts` (PS7 mit Objekt-, Gesamt-, Einkommens- und Cashflow-Kriterium), `bank/rahmen.ts` (`kreditrahmen`), PS7 in `pruefe`, Bestand mit Restschuld und Marktwert, 18 neue Parameter, Regressionstest R-02, Property INV-11.
- T3, T4 und leichtes T2 (Commit `Z15: Sondertilgung, VFE, Anschluss im Kern, Bankbeziehung`): `bank/{sondertilgung,vfe,anschluss,anschlussAnwenden,beziehung,darlehenBefehle}.ts`, Befehle `sondertilgungVormerken` (bucht sofort) und `anschlussWaehlen`, Schritte B05 (Stichtag) und B06 (Stopp-Regeln 12, 6, 3 Monate, Wahl oder Standardfolge), Nachrichten `ANSCHLUSS_*`, Texte, Regressionstest R-07, Fixture `testhelfer/darlehen.ts`. Keine Migration nötig (alle neuen Felder am Darlehen sind optional).
- T6 bis T8 (Commit `Z15: Kredite mit Sondertilgung, Anschluss-Assistent und Bankseite`): `seiten/kredite/` (Tabelle mit freier Sondertilgung und Summe, Bindungskalender mit Klumpensatz, `DarlehenDetail` mit Eckdaten, Restschuld-Kurve, Tilgungsplan in Jahren mit aufklappbaren Monaten, `SondertilgungAssistent` mit Wirkung, Entschädigung und O-05 unter der Reserve-Schwelle), `seiten/kredite/anschluss/` (Auswahlgruppe ohne Vorauswahl, Δ Rate, Cashflow, Stresswert, Standardfolge mit Datum, Prüfschritt zum Festlegen, „Nur Unterschiede“), `seiten/bank/` (Rahmen je Bank als Band, Haushaltsrechnung mit Erklär-Karten, Beleihung mit Schwellenmarke, Portfoliocheckliste, Hebel bei erschöpftem Rahmen, Off-Market als Leerzustand). Routen `/spiel/$spielId/finanzen/kredit/$darlehenId`, `.../anschluss`, `/spiel/$spielId/bank`. Posteingang (`ANSCHLUSS_*`) und Kalender (`DARLEHEN_ZINSBINDUNG_ENDE`) verlinken den Assistenten. Erklär-Karten für `bank.kreditrahmen`, `bank.vfe`, `bank.anschlussRate` samt Eingaben und Vereinfachungen. `kreditrahmen` liefert zusätzlich `rechnung` und `portfolio` für die Bankseite.
- T9 (Commit `Z15: E2E Anschluss, Kredite, Bank`): `e2e/anschluss.spec.ts` mit Fixtures `e2e/anschlussStand.ts`.

## Abweichungen vom Plan
- B04 (Beziehung) ist kein eigener Schritt: Die Bankbeziehung wird aus dem Spielstand abgeleitet (`bank/beziehung.ts`, Punkte je Darlehen und je volles Jahr, Rabatt auf die Prolongation).
- T5 (Bankgespräch) und der Vermittler (T2, Befehl `viaVermittler`) entfallen. Die Bankseite zeigt Off-Market und Vermittler als Leerzustand mit Hinweis auf Phase P7; die Parameter `bank.vermittler.*` stehen in der Registry.
- Keine neuen Buchungsarten: Sondertilgung, Entschädigung und Umschuldungskosten laufen über `TILGUNG` und `ZINS_DARLEHEN` mit `ursache: BEFEHL`, die Bank bleibt die einzige Quelle (INV-05).
- PS7 hat zusätzlich ein Einkommenskriterium (Schulden höchstens 25 mal Jahresnetto, `bank.portfolio.einkommensVielfaches`, GESCHÄTZT). Ohne es wäre eine Serie selbsttragender Objekte unbegrenzt (INV-11). Der Property-Test erzeugt jetzt nur Objekte, die den Haushalt belasten; vorher war er in seltenen Fällen unbeständig.
- Der Kalender zeigt Bindungsenden ohne Horizont (also mehr als 36 Monate vorher); `bank.anschluss.kalenderMonate` steuert nur den Link „Anschluss planen“ in den Krediten.
- Im Vorher-nachher-Block des Anschluss-Assistenten stehen Zins, Rate und Wirkungsmonat; Break-even-Zins und Beleihung gibt es im Kern (`breakEvenZinsBp`), die Oberfläche zeigt sie noch nicht (Zielsprint ZQ).
- Mobil sind Kredite und Tilgungsplan Tabellen mit sichtbarem Wisch-Hinweis statt Karten (Zielsprint ZQ). Die Bankseite ist über „Finanzen, Werkzeuge“ und die Kredite erreichbar, nicht in der Hauptnavigation.
- `RestschuldDiagramm` hatte einen Fehler in der Achse: bei einer Restschuld knapp über einem schönen Schritt lag die Linie über dem Plotbereich. Jetzt reicht der letzte Tick mindestens bis zum Maximum. `Zahlenfeld` zeigt bei leerem, unberührtem Feld keinen Fehler mehr.

## Kennzahlen
- Tests: 1555 (Vitest, 178 Dateien), `pnpm verify:kurz` und `pnpm e2e:kurz` grün (E2E 184 grün, 2 übersprungen). Neu: `e2e/anschluss.spec.ts` mit 6 Tests je Projekt (Desktop und Handy, 12 grün), axe hell und dunkel für Kredite, Detail, Anschluss und Bank ohne Verstoß.
- Kern: neue Module `portfolio`, `rahmen`, `sondertilgung`, `vfe`, `anschluss`, `anschlussAnwenden`, `beziehung`, `darlehenBefehle`; neue Schritte B05, B06; 2 neue Befehle. Determinismus-Hash unverändert, Langlauf-Test grün.
- Property INV-11 (Kaufserie endet) und INV-13 (Sondertilgung) grün, Regressionstests R-02 und R-07.

## Fachprüfung (`fach-pruefer`)
Der Vault enthält keinen Wert zu Sondertilgungsrecht, Kündigungsrecht, VFE, Forward-Aufschlag, Umschuldungskosten und Prolongationskondition. Umgesetzt:
- Falsche Quellenangabe „Vault: meist 5 bis 10 %“ entfernt; Hinweise zu § 489 BGB, Frist und Anschlusskonditionen als „im Vault nicht belegt“ gekennzeichnet; Titel des Wiederanlageabschlags auf „Bauzins für zehn Jahre“ berichtigt.
- Status: Prolongationsaufschlag GESCHÄTZT, Vermittlerkosten und Stresswert DESIGN. Hinweis zur 80-%-Schwelle nennt „positives Signal, Stand 2021-04“.
- Texte: „geschätzt“ im Satz zu Kreditrahmen, VFE, Anschlussrate, Standardfolge und Bankkriterien; Begriffe Aktiv-Aktiv und Aktiv-Passiv entfernt; „kann tragen“ statt „trägt“; Hinweistext zum Sondertilgungsrecht verständlicher.
- Die Beleihungsanzeige der Bankseite liest `bank.portfolio.bezug` wie die Rechnung.
- LR-19 und LR-20 in `docs/plan/02-simulationsmodell.md` ergänzt.
- Offen: ABGELEITET statt GESCHÄTZT für die 80 % ist Ermessen, Status bleibt GESCHÄTZT.

## UX-Prüfung (`ux-reviewer`)
Behoben: leeres Restschuld-Diagramm (Achse), abgeschnittenes Label „Ende Zinsbindung“, Fehlermeldung im unberührten Zahlenfeld, „in 10 Monate“, „−1 Monate“, Wisch-Hinweis für Tabellen auf dem Handy, Hinweis „bis zum Ende der Zinsbindung“ im Tilgungsplan, Sprintzähler.
Offen (Zielsprint ZQ): Karten statt Tabellen auf dem Handy; Spalten Bank, Tilgung und Beleihung in der Kreditübersicht; Break-even-Zins und Beleihung im Vorher-nachher-Block; Bank als eigener Reiter oder Navigationspunkt mit aktivem Zustand; Warn-Icon bei ausgeschöpftem Rahmen; Hinweis „ohne Mieteinnahmen“ bei negativem Cashflow nach Anschluss; Aktionen Bankgespräch und Unterlagen aktualisieren der Bankseite (T5 entfallen).
