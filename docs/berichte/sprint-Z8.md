# Sprint Z8 Spiel IV: Vermietung, Monatsbericht, Speichern, Onboarding (Meilenstein M-B)

Umsetzung in einer Sonnet-Sitzung (Branch `claude/pensive-maxwell-eax4yn`), Plan `docs/plan/sprints/Z08.md`, je Aufgabe ein Commit
`Z08: …` (siehe `git log`). Dieser Bericht ist der Meilensteinbericht M-B. Opus-Abschlussreview, `fach-pruefer` und `ux-reviewer`
stehen noch aus (eigene Sitzung, siehe „Offen“).

## Kennzahlen (Stand Sprint-Ende)

| Kennzahl | Wert |
|---|---|
| `pnpm verify:kurz` | grün, 97 Testdateien, 844 Tests |
| `pnpm e2e:kurz` | grün, 115 bestanden (Desktop und Handy) |
| axe (WCAG 2.2 AA, hell und dunkel) | 0 schwere oder kritische Befunde, alle Routen inkl. Bestand, Review, Bericht, Spielstände |
| Abdeckung sim-core | 97,1 % Zeilen, 85,9 % Zweige (Schwelle 95 / 84) |
| Abdeckung Web | 64,8 % Zeilen, 55,6 % Zweige (Schwelle 64 / 55); Plan war 65 / 55, Zeilenziel um 0,2 Punkte knapp verfehlt |
| Abdeckung gesamt | 79,6 % Zeilen, 67,2 % Zweige |
| Mutation `src/buch/*.ts` (Stryker, einmal gelaufen) | 61,8 % gesamt, 78,8 % der abgedeckten Mutanten; `arten.ts` 100 %, `konto.ts` 42,2 % |
| Mutation `bank/`, `akquise/`, `vermietung/`, `kalkulation/` | nicht gelaufen (Zeit), Aufruf `pnpm mutation` |
| Spielstand-Schema | 4 (Fixtures v1 bis v4 laden), Datei `.immosave` mit zod und Prüfsumme |
| Usability-Test 1 | Aufgabenblatt `docs/qa/usability/test-1.md` (A1 bis A5), Durchführung offen |

## Stand je Block

| Block | Stand |
|---|---|
| T1 bis T5 Vermietung, Mieteingang, Kaution (Treuhand), Hausgeld, Monatsbericht, Liquidität | fertig |
| T6 Erklär-Karten auf allen Kennzahlen, Kauf-Review | fertig |
| T7 Speichern: `.immosave`, Keyframes, Replay | fertig |
| T8 Spielstände: speichern, exportieren, importieren, Papierkorb | fertig |
| T9 Onboarding K2 „Die erste Wohnung, geführt“ mit Coachmarks und Musterprüfung | fertig (Abweichungen unten) |
| T10 Qualitätstor: axe, Tastatur (`e2e/tastatur.spec.ts`), Meilenstein (`e2e/meilenstein-b.spec.ts`), Abdeckungsschwellen, Mutation, App-Icons, kursives Fira | fertig |
| T11 Abschluss | Bericht, STATUS, Sprintzähler; Reviews offen |

## Echte Fehler, die das Qualitätstor gefunden hat
- **Sprunglink „Zum Inhalt springen“** setzte `#inhalt` in die Adresse. Mit Hash-History ersetzt das die Route. Jetzt nur Fokus auf `<main>`.
- **Einstellungen, Löschfrage „Abbrechen“** gab den Fokus nicht an „Spiel löschen“ zurück (Knopf war während der Frage nicht im DOM). Fokus jetzt nach dem Neuaufbau.
- **Stryker** liest die tsconfig über `ts.parseConfigFileTextToJson`, das unter TypeScript 7 fehlt. Läuft nur mit `inPlace: true` (Stryker stellt die Dateien wieder her; nur mit sauberem Arbeitsstand starten).

## Abweichungen vom Plan
- Bericht-Toast bei auffälligem Monat: nur Link. Prognoseband und Anschlussfinanzierung im Bericht: Leerzustand bis Z15.
- Kontoauszug paginiert statt virtualisiert. RestschuldDiagramm liest nicht die Zeitreihe.
- Erklär-Karte O-01 (Popover, Heften) nicht umgebaut, Karte als Dialog.
- `.size-limit.json` existiert nicht (Bundle-Budget weiter offen, ZQ T9).
- Keyframes liegen im Store, nicht als A15-Pipeline-Schritt. `ImportGrund` um `REGELSTAND` erweitert. Autosave ist nicht löschbar.
- K2: kein Suchauftrag und keine `K2_START`-Nachricht; Fortschritt in `localStorage` statt der Befehle `szenarioFortschritt` und `coachmarkGesehen` (kein Schema 5).
- Rückgängig nach Neuladen nur auf Service- und Store-Ebene getestet (Monatsanfang im Envelope), nicht im E2E.
- Visuelle Regression (T10 Schritt 5) laut Risikotabelle gestrichen.
- Z7-Reste weiter offen: Haushalt in der Anfrage editierbar, „Vergleichen“ in der Merkliste.
- Der E2E zum Meilenstein nutzt einen injizierten Stand (`bestandStand.ts`) statt des ganzen Kaufwegs; der Kaufweg ist in `kauf.spec.ts`, Vermietung in `vermietung.spec.ts`, Export und Import mit gleicher Prüfsumme in `speichern.spec.ts`, Summe des Monatsberichts in `monatsbericht.spec.ts`.

## Offen für die Opus-Sitzung
- `code-review` und `simplify` über den Sprint; `fach-pruefer` über `lease.*`, `weg.*`, `review.*`, `szenario.*` und die Mieter- und Rechtstexte; `ux-reviewer` über S-03, S-07, S-21, S-23, S-27, S-28, S-42, O-01, K2.
- Mutation für `bank/`, `akquise/`, `vermietung/` laufen lassen, überlebende Mutanten beheben oder begründen; `konto.ts` mit 42 % ist der erste Kandidat.
- Lücken-Register LR-36, LR-37, LR-39, LR-41, LR-42 nachführen (Parameter sind als GESCHÄTZT markiert, Einträge stehen in `docs/plan/02-…`).
- Usability-Test 1 mit Testpersonen durchführen.
