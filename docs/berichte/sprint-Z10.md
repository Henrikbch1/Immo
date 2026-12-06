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
| T8 Kalender Demnächst | fertig: `projektion/fristen.ts` (Fristen aus Abrechnung, Vorauszahlung, WEG, Mieterhöhung/Staffel/Auszug, Darlehen, Regelstichtage; bekannt gegen noch nicht sicher; jede Frist genau einmal, Test AK-S40-1), `seiten/kalender/*` (Liste nach Monaten als Standard, Filter Art und Objekt in der URL, „Zum Vorgang“), Route `/spiel/$spielId/kalender`; Links aus Cockpit und Mieterhöhungs-Assistent. Zeitachse entfällt (laut Sprint optional, Liste ist gleichwertig); „Erinnerung als Stopp-Regel“ entfällt (keine Stopp-Regeln im Kern, T0) | siehe `git log` |
| T9 E2E Abrechnungsjahr und Sonderumlage | fertig: `e2e/abrechnung.spec.ts` (Weiter bis Jahreswechsel, Abrechnung erstellen und versenden, Kalender mit Abrechnungsfrist und Versammlung, Stimme abgeben, Sonderumlage nicht in der Mieterabrechnung), Fixture `standVorJahreswechsel` in `bestandStand.ts`, axe hell und dunkel für Abrechnung, WEG, Kalender und Dialog in `a11y.spec.ts`. Befund aus axe: breite Tabellen brauchen einen fokussierbaren Scrollbereich, neu `komponenten/Scrollbereich.tsx` | siehe `git log` |

## Abweichungen

- Zeitachse im Kalender und „Erinnerung als Stopp-Regel“ entfallen (T8): Liste nach Monaten ist gleichwertig, der Kern kennt keine Stopp-Regeln.
- Routen der Seiten liegen unter `/spiel/$spielId/bestand/$objektId/{abrechnung/$jahr,weg}` statt `/objekt/...`, passend zu den bestehenden Bestandsrouten.
- Einladung zur Versammlung hält „Weiter“ an (`stoppt`) und verfällt einen Monat nach der Versammlung (B08); ohne Stimme gilt keine Stimme von dir.

## Abschluss

- `pnpm verify:kurz` grün (123 Testdateien, 1061 Tests), `pnpm e2e:kurz` grün (135 Tests, Desktop und Handy, axe hell und dunkel).
- axe-Befunde der neuen Seiten behoben: fokussierbarer Scrollbereich (`komponenten/Scrollbereich.tsx`), E2E wartet auf das Ende der Abreiß-Animation (`naechsterMonat`).

### Review durch `ux-reviewer` (Sonnet)

Behoben: Seitenscroll bei 320 px (H1 mit `wrap-anywhere`, E2E-Test), rohe Vault-Verweise und interne Quellennotation aus den Regelzeilen entfernt, Floskel im Dialog „Abrechnung erstellen“ ersetzt.
Offen (Zielsprint Z13, Design-Durchgang): Erklär-Karte an Saldo, Hausgeld und Rücklage (O-01); sichtbarer Scroll-Hinweis an breiten Tabellen; Begründung je gekürzter Position (Heizung, Hauswart); Y-Achsenlabels im Wasserfall werden links abgeschnitten; Objektname statt „O1“ und „E1“; Rundungsdifferenz 87 € gegen 88 € in der Hausgeld-Zeile; Cent in den Abweichungen; doppelter Infobanner nach dem Monatsabschluss.

### Review durch `fach-pruefer` (Sonnet), gegen den IC-Vault

Behoben:
- `weg.stimmrecht` auf Kopfprinzip (0) laut Plan 10 D1, Texte zum Stimmgewicht neutral; Status DESIGN, Quelle ohne Vault-Beleg.
- `opex.kuerzung.co2` ABGELEITET mit Konflikthinweis L-39 (a), der Hinweis an `opex.kuerzung.hkv` entfernt (15 % belegt).
- `opex.hauswart.abzug` ABGELEITET; Quelle der Einwendungsfrist auf § 556 Abs. 3 S. 5 BGB korrigiert.
- Texte: CO₂-Teilung nur für neu eingebaute Anlagen, Rauchmelder-Miete mit Quelle statt „Vereinfachung“, Widerspruch ohne Rechtsberatungskosten, „in der Regel“ bei der Nachforderungsfrist, Fernablesung als Kürzungsrecht des Mieters.
- LR-32, LR-36, LR-42, LR-43, LR-45 in `docs/plan/02-simulationsmodell.md` mit „Z10-Stand“ nachgeführt.

Offen (Zielsprint Z11 oder Opus-Review):
- ADR 0009: Abrechnungsfrist `select.ts` (Literal 12, Kalenderjahr) liest `opex.fristen.abrechnung` nicht; Literale 0.1 und 0.5 in `abrechnung.ts` statt `opex.fehler.erfahrung.je`; `opex.fristen.pruefung`, `verjaehrung`, `kuerzung.verbrauchsinfo` nur dokumentierend.
- `pruefkette.ts` akzeptiert die Schlüssel FLAECHE und MEA immer (Mietvertragsschlüssel geht vor); CO₂-Kürzung vergleicht `periodeEnde >= 202701` (Randfall Januar 2027).
- `opex.co2.preis.2027` ohne Vault-Beleg, Preise 2023 bis 2025 für frühe Startjahre nicht genutzt.
- `weg.npc.zustimmung.*` besser DESIGN statt GESCHÄTZT; der Satz zur Vorauszahlung „gilt ab dem nächsten Monat“ ist Spielregel.
