# Design-Inventar für den Design-Durchgang ZD

Stand: 15.12.2026 (Sprint Z21) · Grundlage: ADR 0012 (Katasterpapier, Register, Abreißkalender, Fira Sans),
`docs/plan/03-ux-ui.md` §2.0 und §7.1.

## Screenshots

Erzeugen (nicht im Repo, landen je Gerät in `.logs/inventar/desktop/{hell,dunkel}/` und `.logs/inventar/handy/{hell,dunkel}/`):

```bash
INVENTAR=1 pnpm --filter @immo/web exec playwright test e2e/inventar.spec.ts --trace off
```

Die Spezifikation `apps/web/e2e/inventar.spec.ts` besucht alle Routen aus `src/router.tsx` ohne Parameter, dazu je ein
Beispiel für Kapitel, Szenario, Challenge, Glossarbegriff und Lektion, den Vergleich einer abgeschlossenen Challenge und
alle Spielbereiche mit einem Stand nach dem ersten Jahreswechsel (Abschluss, Steuern, Bericht, Rückblick haben Inhalt).
Routen mit Objekt-, Angebots- oder Darlehens-ID (Exposé, Kauf-Tracker, Objekt, Einheit, WEG, Abrechnung, Verkauf, Anschluss)
prüfen die fachlichen E2E-Läufe mit echten Ständen; für ZD reicht dort je ein Screenshot aus diesen Läufen.

## Screens nach Bereich

| Bereich | Routen | Seit | Offene Befunde |
|---|---|---|---|
| Start, Neues Spiel, Spielstände | `/`, `/neu`, `/spielstaende` | Z1, Z9 | |
| Einstellungen, Quellen, Daten, Regionen | `/einstellungen`, `/quellen`, `/daten`, `/regionen` | Z1 bis Z3 | |
| Rechner | `/rechner/darlehen`, `/rechner/kalkulator` | Z4, Z7 | |
| Lernen | `/akademie`, `/lernpfad…`, `/szenarien…`, `/challenges…`, `/glossar…`, `/lektion/$id` | Z18 bis Z21 | siehe unten |
| Cockpit und Post | `cockpit`, `post` | Z5, Z6 | Ziel-Block neu in Z21 |
| Markt und Kauf | `markt…`, `markt/kaeufe…`, Musterprüfung | Z7, Z9 | |
| Finanzen und Bank | `finanzen…`, `bank`, Kredit, Anschluss | Z8, Z16 | |
| Bestand | `bestand…`, `portfolio`, Einheit, WEG, Instandhaltung, Abrechnung, Verkauf, Review | Z10 bis Z15, Z20 | |
| Jahr | `kalender`, `chronik`, `jahresabschluss`, `steuern`, `jahresbericht`, `debrief…` | Z11, Z12 | Investmentjahr erweitert in Z21 |
| Krise und Labor | `krise`, `labor` | Z17 | |
| Ziele | `ziele` | Z21 | siehe unten |

## Offene `ux-reviewer`-Befunde (Z21)

Befunde aus dem Review der neuen Screens am Ende von Z21; behobene sind im Sprintbericht genannt, hier stehen nur die
für ZD offenen.

| Screen | Befund | Schwere |
|---|---|---|
| Ziele | Fortschrittsbalken nennt den Wert nur im Text darüber; Eingabefelder der Vorlagen sind auf dem Handy breiter als nötig | gering |
| Ziele | Offene Meilensteine stehen eingeklappt in einer Liste; im Design-Durchgang als Register-Seite prüfen | gering |
| Ziele | „Sorgfalt“: erreichte Auszeichnung zeigt „erreicht“ unter dem Text, offene „0 von 3“ rechts; eine Spalte für beide | gering |
| Challenges | Titelzeile der Karten hat eine feste Mindesthöhe; bei langen Titeln auf dem Handy prüfen | gering |

Weitere Screens wurden in Z21 nicht neu geprüft; ihre Befunde stehen in den Sprintberichten Z5 bis Z20 unter
„Befunde und offene Punkte“.
