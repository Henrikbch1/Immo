# Sprint Z9 Bewirtschaftung I: Mieter-Automat und Mieterhöhung

Umsetzung in einer Sonnet-Sitzung (Branch `ccr-3258ec47-qm9tgb`), Plan `docs/plan/sprints/Z09.md`, je Block ein Commit `Z09: …`.
Nach Anweisung: Blöcke mit Unklarheiten werden ausgelassen und unter „Rückfragen“ gesammelt.

## Stand

| Block | Stand | Commit |
|---|---|---|
| T0 Plan verfeinern | Stand erfasst (siehe „Befunde T0“), keine Planänderung nötig | – |
| T1 Regel-Auflöser, Mietrechtsregeln in der Welt | fertig | `ee4eaa5` |
| T2 Zahlungswurf, Mahnwesen, Eskalation | Kern fertig (Befehle, A02, E-01/E-02, Tests); Nachrichten-Texte ja, Posteingang-Optionen als Knöpfe folgen mit T6 | siehe `git log` |
| T3 Lebenszyklus: Kündigung, Auszug, Leerstand, Kaution | Kern fertig (Fluktuation, Räumung, Auszug, Kautionsabrechnung, Zustandstabelle) | selber Commit wie T2 |
| T4 Mieterhöhung § 558, Index, Staffel | Kern fertig (Prüfung, Befehle, Zustimmungswurf, Klage, Staffel in B06, Tests). Index-Pfad nur als Formel und gesperrter Weg, siehe Rückfragen | siehe `git log` |
| T5 Mietpreisbremse beim Inserat | Kern fertig: `mietgrenze` liest die Bremse aus dem Regel-Auflöser im Spielmonat (Zeitraum der Verordnung), Ausnahme Modernisierung, Staffelprüfung, Tests. Die Inserat-Seite (S-23) zeigt Quelle und Konfliktfeld noch nicht: Oberfläche folgt | siehe `git log` |

## Befunde T0
- `vermietung/` aus Z8 hat `engine.ts` (A02 Mieteingang, A06 Bewerber, B06 Übergang), `zahlung.ts` (Wurf), `vertrag.ts`, `uebernahme.ts`.
  Es gibt keinen Mahn- oder Kündigungsweg, `EinheitStatus` kennt nur bis `AKTIV`; `Mietvertrag.unter` ist `REGULAER | VERZUG`.
- `regeln/` und Mieterhöhung existierten nicht. `Posteingang.tsx` und `RegionProfil.tsx` sind noch nicht zerlegt.
- **Fehler aus Z8 gefunden und behoben:** Referenzregionen kreisfreier Städte haben eine 5-stellige ARS (`04011`), die Regeln führen
  die 12-stellige Gemeinde (`040110000000`). Die Datenfunktion fand deshalb für Stadt Bremen, Köln, Düsseldorf, Münster … keine
  Landesregel (Bremen: Kappung 20 % statt 15 %, keine Mietpreisbremse). Die Brücke `apps/web/src/spiel/regeln.ts` ergänzt für
  kreisfreie Städte den 5-stelligen Präfix. `mietpreisbremseAus` nutzt jetzt dieselbe Zuordnung.

## Abweichungen
- `Welt` bekommt optional `regeln` und `bundesregeln`. Der Hash ist weiter `pruefsumme(regionen)`, solange keine Regeln da sind; mit Regeln
  ist er `pruefsumme({regionen, regeln, bundesregeln})`. Die Hash-Prüfung in `welt.test.ts` wurde angepasst. `meta.weltHash` wird nicht
  gegen gespeicherte Spielstände geprüft (Z6), alte Stände laden unverändert.

- **Kein neues Schema:** Neue Felder an `Mietvertrag` (`stufe`, `stufeSeit`, `stundung`, `kuendigung`, `minderungBp`, `ende`) sind optional, bestehende Spielstände laden unverändert. Schemaversion bleibt 4.
- **Ursache `UNFAEHIG`/`UNWILLIG`** wird aus `zahlungsfaehigkeitBp` abgeleitet (Parameter `lease.eskalation.faehigkeitSchwelle`, DESIGN) statt als eigenes verdecktes Feld gespeichert.
- **Kündigung wegen Verzug** verlangt den Mindestrückstand (zwei Monatsmieten, GESCHÄTZT), aber keine vorherige Abmahnung (Plan 12 §1.5 nennt „Mahnung, Abmahnung, Kündigung“ als Pfad; § 543 BGB braucht keine Abmahnung).
- **Leerstandsdauer** entsteht aus dem Bewerberzustrom (Z8, Miete zu Markt und Leerstand der Region); es gibt deshalb keinen Parameter `lease.leerstand.dauer.*`.
- **`AUSZUG`** ist ein Übergangszustand im selben A06-Schritt; danach ist die Einheit `LEER_HERRICHTUNG` mit `vormieteCent`.
- Neue Buchungsart `RECHTSKOSTEN_MIETER` (nicht umlagefähig), erscheint im Giro-Herleitungsposten „Vermietungskosten“.
- Monatsbericht-Test (Z8) angepasst: Mietrückgang kann jetzt auch ein Auszug sein.

- **E2E-Stand nach T5:** `pnpm e2e:kurz` 116 bestanden; ein axe-Treffer (color-contrast im Abreißkalender, dunkel, Exposé-Route) trat einmal auf und war im Einzellauf nicht reproduzierbar (Animation). Beobachten.

## Rückfragen
1. **VPI-Niveau fehlt im Makrozustand** (`makro/typen.ts` hat nur `vpiJahresrateBp`, keinen Indexstand). Die Indexformel ist umgesetzt und als Golden getestet (756,06 €), aber
   ein Indexvertrag lässt sich im Spiel noch nicht anpassen (`INDEX_557B` hat den Grund `VPI_FEHLT`). Soll das Makromodell ein VPI-Niveau mitführen? Das ändert den Makro-Zustand und damit Hashes.
2. **Vergleichsmiete** ist weiter die Marktmiete der Region (Z8-Vereinfachung, GESCHÄTZT), kein Mietspiegel. Reicht das für die Anzeige „geschätzt“ im Zahlenstrahl?
3. **Mietvertragsarten Staffel und Index** lassen sich im Vertragsdialog noch nicht wählen (Z8-Dialog kennt nur Standard). Soll der Dialog das in Z9 bekommen, oder reichen Test-Spielstände?
