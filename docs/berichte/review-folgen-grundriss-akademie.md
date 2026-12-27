# Review: Folgen, Grundriss und Akademie (27.12.2026)

Abschlussreview der drei Arbeiten, die noch keins hatten, und Planung aller offenen Punkte. Branch `claude/cool-cannon-7u014j`,
Grundlage `main` (`95b192e`).

| Arbeit | Umfang | Ergebnis |
|---|---|---|
| Folgen (ZF) | `8abb2f9..89d9a94` | ein Fehler, behoben |
| Grundriss, Karte, Hausansicht (ADR 0014) | `cfa8291..9977ab3` | kein Fehler, eine kleine Ungenauigkeit |
| Akademie, Lektionen 24 bis 34, Übung „Schnitt erkennen“ | `012ffb3..7c35511` | kein Fehler |

## Behoben
**Der Bauteilplan verriet eine Sonderumlage, bevor du davon wissen konntest (INV-09).** Beim Dach standen 16.364,59 € statt 2.042,00 € und
30 statt 50 Jahre Lebensdauer, während der Überblick „Du kennst keinen Mangel“ sagte. `bauteilSichten` nimmt jetzt die Mängel des Objekts entgegen und
zeigt für ein verdecktes Bauteil die üblichen Werte aus der Registry. Test zuerst (rot), dann die Korrektur. Commit `ZF: Bauteilplan verrät …`.

## Geprüft ohne Befund
- **Folgen:** Doppelzählung von Mangelkosten im Wertzuwachs (INV-20), alte Spielstände ohne `Objekt.maengel`, Abschluss von Szenario und Challenge,
  Verhandlung nur mit belegten Mängeln, Sicht der Bank.
- **Grundriss:** 6.000 zufällige Wohnungen von 20 bis 220 m² und 1.200 Häuser: keine Überlappung, kein Raum ohne Zugang oder Fenster, keine Möbel in Wänden.
  Wohnungen ab etwa 200 m² brechen ab, der Generator liefert höchstens 173 m².
- **Akademie:** jedes Suchbild hat genau eine Lösung (der Test misst an der Zeichnung nach), Quellen und „geschätzt“ stimmen mit den Texten überein.

## Nicht behoben, eingeplant
| Befund | Sprint |
|---|---|
| Die Feuchte-Sanierung zählt zur 15-%-Grenze, die Oberfläche sagt es nicht | ZQ2 T10 |
| 3 von 6.000 Wohnungen weichen mehr als 0,5 m² von der Fläche ab (höchstens rund 1,3 m²) | Z28 T7 |
| Bank und Finanzierungsanfrage widersprechen sich beim Kreditvermittler | Z24 T3 |

## Testkorrektur
Der E2E-Test zur geerbten Wohnung schlug in rund 3 % der Spiele fehl, weil der Seed zufällig war. Die Korrektur (`02ba85e`, fester Seed) lag auf
`claude/wizardly-rubin-vnpslq` und ist jetzt in diesem Branch.

## Planung
Für alle 26 offenen Punkte gibt es eine Reihenfolge und einen Sprint: `docs/plan/11-umsetzung-sprints.md` §3.1. Neu sind 19 Sprintdateien
(`Z23` bis `Z38`, `ZD`, `ZQ2`, `ZW`), davon Z23 und Z24 fein ausgearbeitet. Neue Lücke: LR-94 (Rundgang).

## Prüfungen
- `pnpm verify:kurz` grün: 2.293 Unit-Tests in 278 Dateien, Lint, Typecheck, Build.
- `pnpm e2e:kurz` grün: 330 Tests in 7,9 Minuten.
