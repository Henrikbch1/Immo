# Sprint Z14: Skalierung I, Mehrfamilienhaus und Portfolio mit Linsen

## Stand
- T1 bis T4 (Commit `Z14: Objektart MFH im Kern, Angebote, Prüfung, Betrieb, Wert`): `Objekt.art` (optional, Fehlen = ETW), `bestand/select.ts`, MFH-Angebot (3 bis 8 Einheiten), Prüfung je Einheit, Übernahme, Betriebskosten je Einheit nach Fläche, Hauspolice, ω je Objektart. 19 Regressionstests.
- T5 (Commit `Z14: Portfolio-Projektion mit Linsen`): `projektion/portfolio.ts`, fünf Linsen mit Einstufung und Code, Summenleiste als Σ der Zeilen, Klumpen mit Rechenweg, Fixture `testhelfer/portfolio.ts` (200 Objekte, rund 1.000 Einheiten), Messtest.

## Abweichungen vom Plan
- `Objekt.art` ist optional, damit alte Spielstände ohne Migration lesbar bleiben.
- Die Prüfung von MFH-Einheiten ist Teil von UNTERLAGEN, ohne eigenen AP-Befehl.
- Kein § 559 BGB für MFH in Z14.
- Hausgeld-Buchungsarten `HAUSGELD_*` werden für MFH als Betriebskosten des Hauses wiederverwendet.
- ETW-Angebote ändern sich durch den MFH-Anteil (`offers.mfh.anteil`), deshalb wurden einzelne Tests angepasst.
