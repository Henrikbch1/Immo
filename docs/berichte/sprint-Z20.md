# Sprint Z20 – Lernen III: Akademie, Mentor v1, Kauf-Review und Schattenrechnung

Status: **umgesetzt, Opus-Abschlussreview offen** (15.12.2026, Branch `claude/vigilant-albattani-fbrggf`, Start auf `main` mit Z19 und Opus-Review).

## Stand

| Block | Commit | Abweichung |
|---|---|---|
| T0 Plan verfeinert | `docs(Z20): Plan verfeinert` | Entscheidungen in `docs/plan/sprints/Z20.md` „T0 Verfeinerung“ |
| Offen aus Z19 | `Z20: Grunderwerbsteuer im Kalkulator zum Spielmonat` | nur mit Spielobjekt; der freie Rechner nimmt den aktuellen Satz |
| T1 Glossar als Daten | `Z20: Glossar als Daten` | 67 Begriffe, Quelle je Eintrag aus dem lokalen Vault (`../IC/vault`, Mietkaution aus Branch `epic-dijkstra`); Prüfung durch `fach-pruefer` am Sprint-Ende |
| T2 Glossar und verlinkte Begriffe | `Z20: Glossar und verlinkte Begriffe` | Verlinkung über `<Begriff>` auf 13 Seiten und über Kennzahl→Begriff in jeder Erklär-Karte; 9 Begriffe ohne Seite (`texte/fachbegriffe.ts` `OFFEN`), 12 nur in Lektionen; „In Erklär-Karte öffnen“ rechnet am Beispielobjekt |
| T3 bis T5 Lektionen | `Z20: Akademie, Lektionsspieler und 22 Lektionen` | Format und Spieler in einem Block; Rechnungen nur über eine feste Liste von Kernfunktionen (`lektion/rechnungen.ts`), neue Kernfunktion `eigenkapitalrendite`; Kapitel K1 bis K5 verweisen auf passende Lektionen; Pflichtprüfung „alle Begriffe verlinkt“ zählt Lektionen mit, nur 9 Begriffe offen. Befund: Property-Test Makro-Band (Bauzins ≥ 100 bp) schlug einmal mit Seed `bf1b2cf0` fehl (85 bp), vorbestehend, nicht geändert |
| T6 Mentor v1 | `Z20: Mentor v1 mit Regeln und Dämpfung` | Texte, Kontext je Bereich und Dämpfungszahlen (DESIGN) im Content-Paket `daten/mentor/`; Regeln lesen nur eine `MentorLage` aus Projektionen; höchstens drei verschiedene Themen je Spielmonat, ein gezeigtes bleibt bis „Später“ (eine strengere Regel „einmal je Monat“ ließ die Karte auf der Startseite verbrauchen, im E2E gefunden); „Kauf ohne Reserve“ nutzt die eigene Reserveschwelle der Finanzen statt eines neuen Parameters |
| T7 Mentor-Panel | `Z20: Mentor-Panel` | Panel ab 600 px fest am rechten Rand, der Inhalt rückt zur Seite (verdeckt nie ein Feld); unter 600 px im Fluss über dem Inhalt statt Bottom Sheet (Streichliste des Sprints); Mentor-Schalter und ausgeblendete Themen in den Einstellungen; Glossar-Suche als gemeinsame Komponente |
| T8 Kauf-Review und Schattenrechnung im Kern | `Z20: Kauf-Review und Schattenrechnung` | Schattenrechnung vergleicht nur Zinsbindungen: eine höhere Tilgung spart immer Zinsen und wäre sonst stets die „stärkste Alternative“ (Tilgung als Zielkonflikt in Lektion 15); damit ist „ja“ nur bei inverser Zinsstruktur möglich, „nein“ bei fünf Jahren Bindung, sonst „teilweise“. Ursachen-Art (Entscheidung, Pech, Glück, Markt) als Projektion; `tagebuch` und `einstellungen.annahmen` optional im Spielstand ohne neue Version; Parameter `debrief.schatten.anzahl` und `debrief.schatten.horizont` (DESIGN); `review.abweichung.schwelle` gab es schon |
| T9 Kauf-Review, Schattenrechnung und Archiv | `Z20: Kauf-Review, Schattenrechnung und Archiv` | Ursache als Wort mit Icon; „Annahmen übernehmen“ mit Tabelle bisher und künftig (Mietausfall aus Leerstandsmonaten, nicht umlagefähige Kosten je m²), wirkt auf Vorbelegung und Mietausfall im Kalkulator; die Notiz beim Abschluss geht zusätzlich ins Tagebuch; Schattenrechnung als Tabelle auf Debrief-Karte 3 unter dem Raster (kein Diagramm: zwei Spalten, fünf Zahlen); Archiv mit Suche unter `/spiel/$spielId/debrief/archiv`, verlinkt aus dem Debrief. Steuer und Wert fehlen im Review weiter (Ist-Daten erst nach dem Jahresabschluss) |
| T10 E2E | `Z20: E2E Akademie, Mentor und Kauf-Review` | `e2e/akademie.spec.ts` mit sechs Fällen je Desktop und Handy: Begriff im Kalkulator, Glossarsuche, Lektion per Tastatur hell und dunkel, Mentor bei nahem Bindungsende, Profi ohne Karte, Tagebuchnotiz im Archiv; axe auf Glossar, Akademie, Lektion, Panel und Archiv. Die Suche prüft „NKA“ statt „LTV“ (siehe Fachprüfung). Voller Lauf 240 grün |
| Fachprüfung | `Z20: Lerntexte nach Fachprüfung` | `fach-pruefer` (Sonnet) über Glossar, 22 Lektionen, Mentor-Texte und Schattenrechnung: keine falschen Paragraphen, Fristen oder Prozentwerte, keine Beratung. Korrigiert: Verallgemeinerungen ohne Beleg (l07 Zinsniveau, l13 „unter dem Marktwert“, l14 und Portfoliobetrachtung mit „laut Quelle, kann“, l17, l18 Standortindikatoren aus dem Vault, l19 und Übersanierung, l22 ohne Schwelle und ohne „oft Bürgschaft“, Regulierungsrisiko „Solaranlage“ statt „Dämmung“, Instandhaltungsreserve ohne II. BV als Rechtsgrundlage). „LTV“ ist kein Synonym des Beleihungsauslaufs (Vault: LTV bezieht sich auf den Marktwert), daher prüfen Tests die Abkürzung „NKA“. Neue optionale Felder: `status` (ABGELEITET, GESCHÄTZT) und `quelleUndatiert` im Glossar, `undatiert` an der Quelle von Lektion und Mentor-Thema; angezeigt als „Vault-Eintrag 09/2026, Quelle undatiert“. Befund zur Mietkaution war falsch: die Notiz liegt auf dem IC-Branch `claude/epic-dijkstra-4yftbi`, noch nicht auf `main` des Vaults. Rest in LR-86 |

## Kennzahlen

- `pnpm verify:kurz` grün: Lint, Typecheck, 1947 Unit-Tests vor der Fachprüfung (danach erneut grün), Build.
- `pnpm e2e:kurz` grün: 240 Tests (6,7 Minuten), davon 12 neu in `akademie.spec.ts`.
- Inhalt: 67 Glossarbegriffe, 22 Lektionen, 4 Mentor-Themen mit Kontext für 6 Bereiche, 2 neue Parameter (DESIGN).

## Abweichungen vom Plan

- Schattenrechnung vergleicht nur Zinsbindungen, keine Tilgungsvarianten (T8).
- Mentor-Panel unter 600 px im Fluss statt als Bottom Sheet (T7, Streichliste).
- Kauf-Review ohne Steuer- und Wertvergleich; Ist-Daten erst nach dem Jahresabschluss (T9).
- Dämpfung: höchstens drei verschiedene Themen je Monat statt „jedes Thema einmal je Monat“ (T6, E2E-Befund).
- Glossarsuche: Beispiel „NKA“ statt „LTV“ (03 S-34), weil der Vault LTV vom Beleihungsauslauf trennt.

## Befunde und offene Punkte

- Flaky Property-Test `packages/sim-core/src/makro/makro.test.ts` „Band: Bauzins … [100,1200] bp“: einmal rot mit Seed `bf1b2cf0` (85 bp), Wiederholung grün. Nicht in Z20 geändert, Zielsprint ZQ.
- LR-86: Mietkaution erst nach Merge des IC-Branches belegt; viele Vault-Notizen ohne Stand der Quelle; Mindestrendite der Bank nur aus einer Quelle von 2021.
- `code-review`, `simplify` und `ux-reviewer` über den ganzen Sprint-Diff stehen für das Opus-Abschlussreview aus (`sprints/README.md` §3). Panel und Lektion wurden in der Sitzung per Screenshot geprüft, axe läuft im E2E.

## Nächster Sprint

Z21 (Challenges und Ziele), danach der Design-Durchgang über die ganze Oberfläche.
