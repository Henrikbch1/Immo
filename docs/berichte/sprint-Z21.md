# Sprint Z21 – Lernen IV: Challenges, Ziele, Jahresbericht, Usability-Test 2 und Meilenstein M-E

## Stand

| Block | Commit | Abweichung |
|---|---|---|
| Vorlauf | Merge `claude/vigilant-albattani-fbrggf` (Z20) | Opus-Review Z20 stand aus; das Abschlussreview dieses Sprints deckt Z20 mit ab |
| T0 Plan verfeinern | `docs(Z21): Plan verfeinert` | Themen: die fünf Vorschläge (keine Rückmeldung); Festlegungen in `sprints/Z21.md` „T0“ |
| T1 Meilensteine und Nettovermögen | `Z21: Meilensteine P5 und P6, Nettovermögen` | M1 bis M10, M12, M14, M15 im neuen Schritt A14 (`wertungEngine`), gespeichert als `wertung.meilensteine` ohne neue Schema-Version; M7 vereinfacht (DESIGN); Auszeichnungen abgeleitet, nicht gespeichert; kein Hash-Schnappschuss änderte sich |
| T2 Bewertungsraster und Szenario-Bewertung | `Z21: Bewertungsraster und Szenario-Bewertung` | Raster aus dem Jahresbericht (Z12) nach `wertung/raster.ts` gezogen, für jeden Zeitraum, je Kategorie eine Kennzahl; Debrief Karte 4 zeigte das volle Raster schon. Szenarioformat mit optionalem `bewertung.raster` (H2, H4 gesetzt; Golden-Hash H4 neu, Ursache Szenariodatei). Anzeige am Szenario- und Kapitelende folgt mit T7 |
| T3 Ziele mit Vorlagen und Prognose | `Z21: Ziele mit Vorlagen und Prognose-Band` | Befehle `zielSetzen`, `zielAendern` (ändern, aufgeben) mit Verlauf in `wertung.zielVerlauf`; Vorlagen in `@immo/content` `daten/ziele/vorlagen.json`. Prognose als Generator über eigene Pfade (`monatsSchritt` mit Seed-Varianten wie `stresspfad`), Basisannahme „keine weiteren Befehle“, höchstens 36 Monate; „Stresstest bestanden“ nutzt die Voreinstellung Zins plus 2 Prozentpunkte aus Z17 |
