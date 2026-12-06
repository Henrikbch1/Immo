# Sprint Z10 Bewirtschaftung II: Betriebskosten und WEG

Umsetzung in einer Sonnet-Sitzung (Branch `claude/wonderful-pascal-7xoeww`), Plan `docs/plan/sprints/Z10.md`
(Ergebnis von T0 dort am Ende der Aufgaben), je Block ein Commit `Z10: …`.

## Stand

| Block | Stand | Commit |
|---|---|---|
| T0 Plan verfeinern | fertig (Abschnitt „T0-Ergebnis“ in `Z10.md`) | `ecf342b` |
| T1 BetrKV-Katalog und Prüfkette | fertig: `betriebskosten/{typen,parameter,katalog,pruefkette}.ts`, Tabellentests je Stufe, Property | siehe `git log` |
| T2 Heizkosten und CO₂ | fertig: `co2.ts`, `heizkosten.ts`, Golden aus 12 §2.5 (99,50 €), Schwellen, Sonderfälle, Erklär-Karte | siehe `git log` |
| T4 WEG: Hausgeld, Wirtschaftsplan, Rücklage, Übersetzung | fertig (vor T3 umgesetzt, weil die Abrechnung die Buchungen je `betrkvNr` liest): `weg/{typen,parameter,hausgeld,engine}.ts`, Übersetzer in `hausgeld.ts` (statt eigener `uebersetzung.ts`); Schema 6 (`weg`, `abrechnungen`); neue Buchungsarten `HAUSGELD_SPITZE`, `GRUNDSTEUER`, `SONDERUMLAGE`, `NKA_SALDO`, Buchungsfeld `betrkvNr`; Strom `WEG` und `OPEX`. Golden-Hash der migrierten Fixture geändert, Ursache: neue Felder `weg`, `abrechnungen`, `schemaVersion` 6 | siehe `git log` |
| T3 Nebenkostenabrechnung | fertig: `abrechnung.ts` (Berechnung, Fehlerwurf je Position), `select.ts` (Kosten nur aus dem Journal, Leerstand beim Eigentümer), `befehle.ts` (nkaErstellen, nkaVersenden, vorauszahlungAnpassen), `engine.ts` (A03 Grundsteuer, B15 Abrechnungslauf, Fristen, Entdeckung); Tests `abrechnung.test.ts` (Property Summenerhaltung, INV-26, INV-36, INV-04); Texte der neuen Codes in `spiel/texte.ts` | siehe `git log` |
| T5 Eigentümerversammlung | fertig: `weg/versammlung.ts` (A09: Einladung mit Folgenvorschau, Abstimmung nach Profil und Rücklage, Sonderumlage fällig und gebucht), `weg/beschluss.ts` (Befehl `wegAbstimmen`), Standardfolge ohne Stimme, Ergebnis erst auf der Versammlung (INV-09), Vorschau ohne Zustandsänderung (INV-08); neue Parameter `weg.npc.zustimmung.*` (GESCHÄTZT, LR-43); Texte der WEG-Codes | siehe `git log` |
| T6 Abrechnungs-Seite | fertig: `seiten/abrechnung/*` (Route `/spiel/$spielId/bestand/$objektId/abrechnung/$jahr`; Tabelle je Einheit, Wasserfall mit Tabellen-Umschalter, Positionen mit Prüfergebnis und Regelverweis, WEG-Abrechnung gegen Plan mit Markierung über 10 %, Erstellen über O-04, Versand vormerken, Vorauszahlung anpassen); versteckte Fehler nie in der Sicht (INV-09, Test); Link aus den NKA-Nachrichten; NKA-Nachrichten tragen `objektId` | siehe `git log` |
| T7 WEG-Bereich | fertig: `seiten/weg/*` (Hausgeld-Übersetzer mit ja oder nein und Begründung je Position, Rücklage gesamt und anteilig getrennt von der Instandhaltungsreserve, Wirtschaftsplan, Versammlung mit Tagesordnung und Abstimmung über O-04 mit Folgen, Beschlusssammlung, Jahresabrechnungen); Reiter „Kosten und Instandhaltung“ live, Route `/spiel/$spielId/bestand/$objektId/weg`; Ergebnis vor der Versammlung nie in der Sicht (INV-09, Test); Bauteilplan bleibt Z11 | siehe `git log` |
