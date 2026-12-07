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
