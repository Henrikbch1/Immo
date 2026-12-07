# Sprint Z11 Bewirtschaftung III: Gebäude, Versicherung, Ereignissystem

Umsetzung in einer Sonnet-Sitzung (Branch `ccr-f79ea5d9-5ef9cn`), Plan `docs/plan/sprints/Z11.md` (Ergebnis von T0 dort am
Ende der Aufgaben), je Block ein Commit `Z11: …`.

## Stand

| Block | Stand | Commit |
|---|---|---|
| T0 Plan verfeinern | fertig (Abschnitt „T0-Ergebnis“ in `Z11.md`) | siehe `git log` |
| T1 Bauteile, Alterung, Hazard | fertig: `gebaeude/{typen,parameter,bauteile,hazard,select,erklaerung,engine}.ts`, Schema 7 (`gebaeude`, `projekte`, `versicherung`, `ereignisse`), Strom `BUILDING`; Heizungsausfall mindert die Miete (`minderungBp` in A02); WEG-Sonderumlage und Rücklagen-Soll lesen den Bauteilplan, Gemeinschaftseigentum wird aus der Rücklage oder per Sonderumlage erneuert. Golden-Hash der migrierten Fixture geändert, Ursache: die neuen Felder und `schemaVersion` 7 | siehe `git log` |
| T3 Versicherungen und Schäden | fertig: `versicherung/{typen,parameter,deckung,schaden,select,erklaerung,befehle,engine}.ts`, Strom `INSURANCE`, Buchungsarten `VERSICHERUNG_PRAEMIE`, `VERSICHERUNG_LEISTUNG`, `INSTANDHALTUNG`, `MODERNISIERUNG`, `FOERDERZUSCHUSS`; Befehle `policeAbschliessen`, `policeKuendigen`, `leerstandMelden`, `schadenMelden`, `schadenSelbstTragen`; Nr. 13 nur mit Police | siehe `git log` |
| T2 Maßnahmen, Projekte, Umlage § 559 | fertig: `gebaeude/{massnahmen,projekte,umlage559,umlageProjekt,befehle,parameterProjekt}.ts`; Befehle `massnahmePlanen`, `angeboteEinholen`, `beauftragen`, `umlageErklaeren`, `bauteilNotreparatur`; Projektzustände `GEPLANT` bis `ABGENOMMEN` mit Abschlägen, verdeckten Mehrkosten (Wurf beim Baubeginn), Mietminderung im Bau, Förderzuschuss Heizung, Ankündigung (§ 555c). § 559 (8 %, Kappung 3 und 2 EUR je m²), § 559e, § 559c (Sperre fünf Jahre), § 559d als reine Rechnung mit Goldens; Weg `MODERNISIERUNG_559` in `pruefeErhoehung` freigeschaltet, Wirkung als einseitige Erklärung (B06) ohne Sperre nach § 558; INV-20 als Property (`wertzuwachsCent`) | siehe `git log` |
| T4 Ereigniskatalog: Schema, Linter, Lader | fertig: `packages/data/src/ereignisse/{schema,linter,lader}.ts`, Katalogdateien `katalog/<kategorie>.json` (Beispiele E-01 und E-22), Tests je Linterregel in `test/ereignisse.test.ts`. Bedingungen als strukturierte Ausdrücke (`gleich`, `mindestens`, `hoechstens`, `und`, `oder`, `nicht`), Befehle, Felder, Textschlüssel und Parameter kommen als `LintKontext` herein. Katalog-Hash: fließt über die Welt in `welt.hash` (T5), nicht in `paket.ts` (der Katalog liegt nicht im Vault-Export) | siehe `git log` |
| T5 Ereignis-Engine | fertig: `ereignisse/{typen,parameter,felder,bedingung,ausloeser,select,engine}.ts` (A10), `befehle/{argumente,ereignisBefehl,standardfolge}.ts` (`BEFEHL_ARGUMENTE`, Katalogbefehl, A11 führt die Standardfolge aus), `Welt.ereignisse` im Welt-Hash (nur mit Katalog), Nachrichtencode `EREIGNIS`, Strom `EVENTS`. Properties: Fristablauf ergibt die Standardfolge samt Wirkung, Dichte skaliert nur Raten, Vorschau ohne Zufall, Determinismus und Katalogreihenfolge, Kette, `stoppt`/Frist; Schichtregel `ereignisse/` ohne `befehle/` als Prüfung in `tools/check-sim-core.mjs` (kein dependency-cruiser im Repo) | siehe `git log` |

## Abweichungen

- `building.archetypen.co2` entfällt: die Archetypen stehen seit Z10 als `opex.co2.archetyp.*` in der Registry, T1 prüft sie nur gegen die Stufen.
- Die Police der WEG (Gebäude) entsteht beim ersten Monat im Bestand mit Prämie im Hausgeld (`ueberWeg`), du kannst sie nicht kündigen.
- Dach und Leitungen behebt die Gemeinschaft im Folgemonat (Notreparatur); die Heizung wartet auf deine Entscheidung (Mietminderung läuft).
- Die Heizung ist im Spiel Sondereigentum (Therme der Wohnung), damit du den Tausch selbst entscheidest (E-26); Dach, Fassade, Fenster und Leitungen bleiben Gemeinschaftseigentum und werden von der WEG beschlossen. Eine Umlage nach Gemeinschaftsmaßnahmen (Sonderumlage als Modernisierung) ist nicht Teil von Z11.
- Die Solarpflicht bei Dachsanierung (T2 Schritt 1) entfällt: das Dach ist Gemeinschaftseigentum, und `REGEL_THEMEN` kennt kein Thema Solar. Das Thema kommt mit dem Katalog (T6) als Ereignis, Stichtage in LR-45 (GModG) und L-28.
- Duldung (§ 555d) wird nicht gewürfelt: Eine angekündigte Modernisierung läuft nach drei Monaten an. § 559d (Beginn später als zwölf Monate nach dem angekündigten Beginn) steht als `pflichtverletzungVermutet` bereit und speist Ereignis E-40 in T6.
- Die Minderung während der Bauzeit ist vereinfacht (innen 50 %, außen 15 %), der Ausschluss bei energetischer Modernisierung (§ 536 Abs. 1a BGB) fehlt (LR-43).
- Ereignis-Engine und Standardfolge sind zwei Schritte (A10 in `ereignisse/`, A11 in `befehle/`), weil die Schichtregel `ereignisse/` den Import von `befehle/` verbietet; A10 markiert, A11 führt aus.
- Die Frist eines Katalog-Ereignisses zählt ab dem Monat, in dem du es siehst (Frist 1 heißt: ein Monat zum Entscheiden). Externe Ereignisse (`EXTERN`) behalten die Frist und Standardfolge der Automaten aus Z7 bis Z10; der Katalog liefert dort Text, Optionen und Befehle.
- `events.dichte.<Schwierigkeit>` ist als Parameter da, die Schwierigkeit selbst gibt es im Spielstand noch nicht (kommt mit den Einstellungen in Z13); die Engine rechnet mit `NORMAL`.
