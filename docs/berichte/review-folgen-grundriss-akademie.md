# Review: Folgen, Grundriss und Akademie (27.12.2026)

Abschlussreview der drei Arbeiten, die noch keins hatten, und Planung aller offenen Punkte. Branch `claude/cool-cannon-7u014j`,
Grundlage `main` (`95b192e`), danach mit `claude/portfolio-broschuere` zusammengeführt (Rundgang und fünf Features vom selben Tag, PR 5 bis 10).

| Arbeit | Umfang | Ergebnis |
|---|---|---|
| Folgen (ZF) | `8abb2f9..89d9a94` | ein Fehler, behoben |
| Grundriss, Karte, Hausansicht (ADR 0014) | `cfa8291..9977ab3` | kein Fehler, eine kleine Ungenauigkeit |
| Akademie, Lektionen 24 bis 34, Übung „Schnitt erkennen“ | `012ffb3..7c35511` | kein Fehler |

## Behoben
**Der Bauteilplan verriet verdeckte Mängel (INV-09), in zwei Formen.**
1. Bei einer verdeckten Sonderumlage standen am Dach 16.364,59 € statt 2.042,00 € und 30 statt 50 Jahre Lebensdauer, während der Überblick
   „Du kennst keinen Mangel“ sagte (Commit `b016e64`).
2. Seit dem Rundgang (ZR) verlängert der Kern die Lebensdauer alter Bauteile, die noch halten. Der Plan hätte diese längere Dauer gezeigt, ein Dach am
   Ende dagegen die übliche: Der Unterschied verriet den Mangel wieder. Aufgefallen beim Zusammenführen.

`bauteilSichten` zeigt Lebensdauer und Kosten jetzt immer aus der Registry, außer du kennst den Mangel. Zwei Tests, beide erst rot. Betroffen
waren Instandhaltung und Portfolio. Die Käuferbroschüre nennt nur Einbaujahre.

## Geprüft ohne Befund
- **Folgen:** Doppelzählung von Mangelkosten im Wertzuwachs (INV-20), alte Spielstände ohne `Objekt.maengel`, Abschluss von Szenario und Challenge,
  Verhandlung nur mit belegten Mängeln, Sicht der Bank.
- **Grundriss:** 6.000 zufällige Wohnungen von 20 bis 220 m² und 1.200 Häuser: keine Überlappung, kein Raum ohne Zugang oder Fenster, keine Möbel in Wänden.
  Wohnungen ab etwa 200 m² brechen ab, der Generator liefert höchstens 173 m².
- **Akademie:** jedes Suchbild hat genau eine Lösung (der Test misst an der Zeichnung nach), Quellen und „geschätzt“ stimmen mit den Texten überein.

- **Features vom 27.12. (nach dem Zusammenführen gelesen):** Rechenwege der Übungen Angebote, Mieterhöhung, Energieausweis und Nebenkosten, der Rechner mit
  eigenen Zahlen, Vermögensbalken und Käuferbroschüre: kein Befund. Der Rundgang selbst hatte ein eigenes Review (`sprint-ZR.md`), hier nur
  Aufdeckung, Kostenrahmen und Sicht gegen INV-09 geprüft.

## Nicht behoben, eingeplant
| Befund | Sprint |
|---|---|
| Die Feuchte-Sanierung zählt zur 15-%-Grenze, die Oberfläche sagt es nicht | ZQ2 T10 |
| 3 von 6.000 Wohnungen weichen mehr als 0,5 m² von der Fläche ab (höchstens rund 1,3 m²) | Z28 T7 |
| Bank und Finanzierungsanfrage widersprechen sich beim Kreditvermittler | Z24 T3 |

## Testkorrektur
Der E2E-Test zur geerbten Wohnung schlug in rund 3 % der Spiele fehl, weil der Seed zufällig war. Die Korrektur (fester Seed, auch PR 4) ist in
diesem Branch.

## Planung
Von den 26 offenen Punkten sind Aussehen, Besichtigung, Rundgang und dieses Review erledigt. Für die übrigen gibt es eine Reihenfolge und einen
Sprint oder eine Aufgabe für Henrik: `docs/plan/11-umsetzung-sprints.md` §3.1. Neu sind 18 Sprintdateien (`Z24` bis `Z38`, `ZD`, `ZQ2`, `ZW`),
davon Z24 fein ausgearbeitet. Ein eigener Plan für den Rundgang ist entfallen, weil parallel ZR entstand.

## Prüfungen (zusammengeführter Stand)
- Lint, Typprüfung, 2.368 Unit-Tests in 295 Dateien und Build grün.
- E2E: 361 bestanden, 15 übersprungen (wie im Lauf zu ZR), 0 rot, 6,5 Minuten.

## Nachtrag 28.12.2026: zweite Prüfung, vier Punkte behoben
| Befund | Korrektur |
|---|---|
| Im Mehrfamilienhaus ging ein alter Mietrückstand auf dich über und zählte bei der Kündigung mit, die Nachricht sagte das Gegenteil | Fällige Mieten bleiben beim Verkäufer (§ 566 BGB), wie bei der Wohnung; der Mieter zahlt weiter schlechter |
| Zwei Gemeinschaften mit Versammlung im selben Monat: Einladung, Ergebnis und Fälligkeit der einen überschrieben die der anderen | Nachrichtenschlüssel mit Kennung der Gemeinschaft |
| „Mit meinen Zahlen rechnen“: Der Regler zeigte den Rand seiner Spanne, die Rechnung nahm den eigenen Wert | Die Spanne schließt den eigenen Wert ein, angezeigt wird der Wert der Rechnung |
| „In die Küche kommst du nur durch …“ stand unter „Spricht dafür“, „Das Bad hat ein Fenster“ unter „Spricht dagegen“ | Die Seite folgt aus dem Satz; eine Küche am Wohnzimmer wird nicht genannt; bei mehreren gefangenen Räumen steht der, der am meisten stört |

Kein Golden und kein Determinismus-Hash hat sich geändert.
