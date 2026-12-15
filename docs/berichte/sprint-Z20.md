# Sprint Z20 – Lernen III: Akademie, Mentor v1, Kauf-Review und Schattenrechnung

Status: **in Umsetzung** (15.12.2026, Branch `claude/vigilant-albattani-fbrggf`, Start auf `main` mit Z19 und Opus-Review).

## Stand

| Block | Commit | Abweichung |
|---|---|---|
| T0 Plan verfeinert | `docs(Z20): Plan verfeinert` | Entscheidungen in `docs/plan/sprints/Z20.md` „T0 Verfeinerung“ |
| Offen aus Z19 | `Z20: Grunderwerbsteuer im Kalkulator zum Spielmonat` | nur mit Spielobjekt; der freie Rechner nimmt den aktuellen Satz |
| T1 Glossar als Daten | `Z20: Glossar als Daten` | 67 Begriffe, Quelle je Eintrag aus dem lokalen Vault (`../IC/vault`, Mietkaution aus Branch `epic-dijkstra`); Prüfung durch `fach-pruefer` am Sprint-Ende |
| T2 Glossar und verlinkte Begriffe | `Z20: Glossar und verlinkte Begriffe` | Verlinkung über `<Begriff>` auf 13 Seiten und über Kennzahl→Begriff in jeder Erklär-Karte; 9 Begriffe ohne Seite (`texte/fachbegriffe.ts` `OFFEN`), 12 nur in Lektionen; „In Erklär-Karte öffnen“ rechnet am Beispielobjekt |
| T3 bis T5 Lektionen | `Z20: Akademie, Lektionsspieler und 22 Lektionen` | Format und Spieler in einem Block; Rechnungen nur über eine feste Liste von Kernfunktionen (`lektion/rechnungen.ts`), neue Kernfunktion `eigenkapitalrendite`; Kapitel K1 bis K5 verweisen auf passende Lektionen; Pflichtprüfung „alle Begriffe verlinkt“ zählt Lektionen mit, nur 9 Begriffe offen. Befund: Property-Test Makro-Band (Bauzins ≥ 100 bp) schlug einmal mit Seed `bf1b2cf0` fehl (85 bp), vorbestehend, nicht geändert |
| T6 Mentor v1 | `Z20: Mentor v1 mit Regeln und Dämpfung` | Texte, Kontext je Bereich und Dämpfungszahlen (DESIGN) im Content-Paket `daten/mentor/`; Regeln lesen nur eine `MentorLage` aus Projektionen; jedes Thema höchstens einmal je Spielmonat (strenger als „drei je Monat“); „Kauf ohne Reserve“ nutzt die eigene Reserveschwelle der Finanzen statt eines neuen Parameters |
| T7 Mentor-Panel | `Z20: Mentor-Panel` | Panel ab 600 px fest am rechten Rand, der Inhalt rückt zur Seite (verdeckt nie ein Feld); unter 600 px im Fluss über dem Inhalt statt Bottom Sheet (Streichliste des Sprints); Mentor-Schalter und ausgeblendete Themen in den Einstellungen; Glossar-Suche als gemeinsame Komponente |
| T8 Kauf-Review und Schattenrechnung im Kern | `Z20: Kauf-Review und Schattenrechnung` | Schattenrechnung vergleicht nur Zinsbindungen: eine höhere Tilgung spart immer Zinsen und wäre sonst stets die „stärkste Alternative“ (Tilgung als Zielkonflikt in Lektion 15); damit ist „ja“ nur bei inverser Zinsstruktur möglich, „nein“ bei fünf Jahren Bindung, sonst „teilweise“. Ursachen-Art (Entscheidung, Pech, Glück, Markt) als Projektion; `tagebuch` und `einstellungen.annahmen` optional im Spielstand ohne neue Version; Parameter `debrief.schatten.anzahl` und `debrief.schatten.horizont` (DESIGN); `review.abweichung.schwelle` gab es schon |
