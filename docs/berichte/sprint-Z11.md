# Sprint Z11 Bewirtschaftung III: Gebäude, Versicherung, Ereignissystem

Umsetzung in einer Sonnet-Sitzung (Branch `ccr-f79ea5d9-5ef9cn`), Plan `docs/plan/sprints/Z11.md` (Ergebnis von T0 dort am
Ende der Aufgaben), je Block ein Commit `Z11: …`.

## Stand

| Block | Stand | Commit |
|---|---|---|
| T0 Plan verfeinern | fertig (Abschnitt „T0-Ergebnis“ in `Z11.md`) | siehe `git log` |
| T1 Bauteile, Alterung, Hazard | fertig: `gebaeude/{typen,parameter,bauteile,hazard,select,erklaerung,engine}.ts`, Schema 7 (`gebaeude`, `projekte`, `versicherung`, `ereignisse`), Strom `BUILDING`; Heizungsausfall mindert die Miete (`minderungBp` in A02); WEG-Sonderumlage und Rücklagen-Soll lesen den Bauteilplan, Gemeinschaftseigentum wird aus der Rücklage oder per Sonderumlage erneuert. Golden-Hash der migrierten Fixture geändert, Ursache: die neuen Felder und `schemaVersion` 7 | siehe `git log` |
| T3 Versicherungen und Schäden | fertig: `versicherung/{typen,parameter,deckung,schaden,select,erklaerung,befehle,engine}.ts`, Strom `INSURANCE`, Buchungsarten `VERSICHERUNG_PRAEMIE`, `VERSICHERUNG_LEISTUNG`, `INSTANDHALTUNG`, `MODERNISIERUNG`, `FOERDERZUSCHUSS`; Befehle `policeAbschliessen`, `policeKuendigen`, `leerstandMelden`, `schadenMelden`, `schadenSelbstTragen`; Nr. 13 nur mit Police | siehe `git log` |

## Abweichungen

- `building.archetypen.co2` entfällt: die Archetypen stehen seit Z10 als `opex.co2.archetyp.*` in der Registry, T1 prüft sie nur gegen die Stufen.
- Die Police der WEG (Gebäude) entsteht beim ersten Monat im Bestand mit Prämie im Hausgeld (`ueberWeg`), du kannst sie nicht kündigen.
- Dach und Leitungen behebt die Gemeinschaft im Folgemonat (Notreparatur); die Heizung wartet auf deine Entscheidung (Mietminderung läuft).
