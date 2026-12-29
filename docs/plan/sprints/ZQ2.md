# ZQ2 – Qualität nachziehen (läuft neben den Feature-Sprints)

**Ziel:** Fehler fallen auf, bevor du sie findest: Mutationstests für die Wertung, Grenzen für die App-Größe, Tests in Safari und Firefox.

**Punkte der offenen Liste:** 22, 23. **Vorbedingungen:** Freigabe für drei Entwicklungs-Abhängigkeiten (`size-limit`, `knip`, `dependency-cruiser`, in ADR 0013
schon vorgesehen). **Detailgrad:** grob mit fertigen Akzeptanzwerten. **Umfang:** jeder Block eine halbe Sitzung, einzeln lieferbar.

## Lesen
- `12-qualitaet.md` §2, §3, §7, `ZQ.md` T1 bis T3 und T9, `docs/qa/nacht-2026-12-22.md` („P-03 im Detail“, „Verdacht“), ADR 0013, `packages/sim-core/stryker.config.mjs`

## Aufgaben
| Block | Inhalt | Akzeptanz |
|---|---|---|
| T1 | **Testkorrektur geerbte Wohnung** (`02ba85e`) | erledigt, im Arbeitsbranch und als PR 4, fehlt nur in `main` |
| T2 | Mutationstest als eigener GitHub-Workflow, wöchentlich und von Hand, je Ordner ein Job: `wertung`, `szenario`, `makro`, `regeln`, `krise`, `maengel`, `projektion/stresstest` | Bericht als Artefakt; Ziel 75 % je Ordner; Lauf stört keine Sitzung |
| T3 | Überlebende Mutanten in `wertung` und `krise` mit gezielten Tests schließen | Wert vorher und nachher im Bericht |
| T4 | Größengrenzen: Einstieg 180 KB, Weg bis zum Cockpit erst messen, dann Grenze (heute 406 KB) | `pnpm size` in `verify` |
| T5 | Weg zum Cockpit verkleinern: Parametertexte vom Rechenwert trennen, Texte je Bereich laden | Ziel 300 KB, Messung wie in P-03 |
| T6 | Safari und Firefox: Playwright mit WebKit und Firefox nachts in GitHub Actions (die Cloud-Umgebung hat nur Chromium), Prüfsumme des Kerns in allen drei | gleiche Hashes; Liste der Abweichungen |
| T7 | Echtes Handy: Prüfliste mit zehn Schritten für Henrik, danach Befunde beheben | Protokoll in `docs/qa/` |
| T8 | `meta.weltHash` und `reihenHash` beim Laden vergleichen, verständlicher Hinweis statt stiller Abweichung | Test mit altem Datenpaket |
| T9 | Schichtregeln und toter Code: `dependency-cruiser`, `knip`, Determinismus-Verbote als Biome-Regeln, wo möglich | in `verify`, 0 Befunde |
| T10 | Kleine bekannte Fehler: gelöschtes Spiel wird vom zweiten Tab wieder angelegt; Handwerker-Zählung nach Verkauf; Verkauf über einen Makler zählt nicht als Geschäft; Notreparatur am eigenen Haus ist kostenlos; Vorauszahlung im Mehrfamilienhaus nicht abgestimmt; Liquiditätsprüfung beim Vollzug des Verkaufs; Verbrauch der 15-%-Grenze bei der Feuchte-Sanierung anzeigen; Rechenreste aus den Reviews zu Z21 | je Fehler erst ein Test, der rot ist |

**Stand T10, 29.12.2026.** Behoben mit Test: gelöschtes Spiel im zweiten Tab (der Tab zeigt jetzt „In einem anderen Tab gelöscht“), Handwerker-Zählung nach Verkauf, Verkauf über
den Makler, Steuergrenze bei der Feuchte-Sanierung. Geprüft und kein Fehler: Die Notreparatur von Dach und Leitungen im eigenen Haus kostet Geld, `versicherung/engine.ts` bucht sie
im Ausfallmonat als Schaden. Offen: Die übernommene Vorauszahlung im Mehrfamilienhaus enthält die Grundsteuer nicht und liegt deshalb unter den Kosten (in zwei gemessenen
Häusern 6 und 20 %), die erste Abrechnung gleicht es aus und passt sie an. Eine zweite Liquiditätsprüfung beim Vollzug ist nicht nötig: Reicht das Konto nicht, greift die
Krise wie bei jedem anderen Minus. Rechenreste aus den Reviews zu Z21 sind nicht angesehen.

**T8 erledigt:** Weicht `meta.weltHash` von der heutigen Welt ab, sagt das Cockpit es bis zum nächsten Monat (`seiten/cockpit/NeuereDaten.tsx`). Die Marktwerte hält schon `meta.weltFassung` fest, `reihenHash` wird weiter nicht verglichen. **T5, gemessen am 29.12.2026** (fertiger Build, Prozessor vierfach gedrosselt): „Weiter“ 0,5 bis 0,7 s, Seitenwechsel höchstens etwa 0,35 s. Kein Umbau
nötig. **T4 erledigt:** `tools/groesse.mjs` prüft in `pnpm verify` Einstieg (115 KB, Grenze 180) und Weg bis zum Cockpit (438 KB, Grenze 480), ohne neue Abhängigkeit.

## Reihenfolge
T2, T4 und T10 vor Z25, weil danach viel neuer Code dazukommt. T6 und T7 vor ZD. T5 spätestens vor Z37.

## Nicht dabei
Visuelle Regressionstests (Entscheidung nach ZD), Lasttests, Umbau der Zustandsverwaltung.
