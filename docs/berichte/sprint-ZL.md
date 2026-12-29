# Sprint ZL – Alle Bundesländer

28.12.2026, Branch `claude/sleepy-darwin-8mrsaf`. Plan: `docs/plan/sprints/ZL.md`. Auftrag von Henrik vom selben Tag.

## Ergebnis
- **60 statt 23 Regionen, alle 16 Länder.** Neu sind 37 Regionen von Kiel bis München (R24 bis R60). Grunderwerbsteuer und Mietpreisbremse gab es für alle Länder schon.
- **Preise und Mieten aus einer Quelle.** Grundlage ist die durchschnittliche Miete im Bestand aus dem Zensus 2022, für alle 400 Kreise. Daraus folgen Angebotsmiete und
  Kaufpreis mit zwei geschätzten Faktoren je Lageklasse. Der Rechenweg steht im Regionsprofil.
- **Bestandswohnungen kosten nicht mehr den Neubaupreis.** Betroffen waren Köln, Düsseldorf, Münster, Bonn und Dortmund. Köln: 4.941 € statt 6.490 € je m², dafür 15,96 € statt
  10,93 € Angebotsmiete. Der Kaufpreisfaktor sinkt von rund 50 auf 26.
- **Laufende Spiele behalten ihre Preise.** Neue Spiele merken sich die Fassung der Welt. Ein Test zeigt: Mit den alten Regionen und Werten kommt derselbe Hash heraus wie vorher.
- **Bayern kennt keine Baulasten.** Dort gibt es den Mangel nicht, Exposé und Unterlagen nennen nur das Grundbuch. Das Dokument heißt jetzt überall „Grundbuch und Lasten“.
- **Oberfläche:** Regionsauswahl nach Ländern gruppiert, im Markt lässt sich ein ganzes Land wählen (`region=land-BY`). Die Karte unter „Regionen“ färbt Kreise nach Miete ein, die
  Tabelle sortiert danach. Das Regionsprofil steht zweispaltig neben der Karte. Große Zahlen im Markt haben Tausenderpunkte.

## Gemessen
Mit 60 Regionen dauert ein Monatsschritt 11,7 ms, der Spielstand ist nach einem Jahr 1,07 MB groß. Mit 23 Regionen waren es 9,1 ms und 0,47 MB.

## Prüfungen
- `pnpm verify`: grün, 2.560 Tests in 316 Dateien (Stand `4a323df`, zusammen mit ZP).
- `pnpm e2e`: 389 grün, 17 je nach Gerät übersprungen. Im ersten vollen Lauf waren zwei Tests in `lange-listen.spec.ts` rot, weil sie Zahlen ohne Tausenderpunkt erwarteten. Mit
  mehr Regionen gibt es mehr als 1.000 Angebote. Die Erwartung ist angepasst, die Seite war richtig.

## Abnahme für Henrik
1. Neues Spiel starten: Die Startregion lässt sich nach Bundesland wählen, alle 16 Länder stehen zur Wahl.
2. Im Markt „Bayern“ wählen und ein Exposé öffnen: Die Grunderwerbsteuer im Kalkulator beträgt 3,5 %.
3. Ein altes Spiel laden und einen Monat weiterspielen: Die Preise in deinen bisherigen Regionen springen nicht, die neuen Regionen kommen dazu.

## Offen
- LR-63, LR-74: Die Faktoren für Lageklasse B bis D sind angenommen. Eine Eichung bräuchte Angebotsmieten je Kreis mit freier Lizenz.
- Grundsteuermodelle der Länder und Landesförderung fehlen, historische Szenarien bleiben in Niedersachsen, Bremen und Nordrhein-Westfalen.
- Die Texte zu den neuen Regionen (Archetyp, Lageklasse) sind eine Spielzuordnung, kein geprüfter Befund.
