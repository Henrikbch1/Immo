# Sprint Z21 – Lernen IV: Challenges, Ziele, Jahresbericht, Usability-Test 2 und Meilenstein M-E

## Stand

| Block | Commit | Abweichung |
|---|---|---|
| Vorlauf | Merge `claude/vigilant-albattani-fbrggf` (Z20) | Opus-Review Z20 stand aus; das Abschlussreview dieses Sprints deckt Z20 mit ab |
| T0 Plan verfeinern | `docs(Z21): Plan verfeinert` | Themen: die fünf Vorschläge (keine Rückmeldung); Festlegungen in `sprints/Z21.md` „T0“ |
| T1 Meilensteine und Nettovermögen | `Z21: Meilensteine P5 und P6, Nettovermögen` | M1 bis M10, M12, M14, M15 im neuen Schritt A14 (`wertungEngine`), gespeichert als `wertung.meilensteine` ohne neue Schema-Version; M7 vereinfacht (DESIGN); Auszeichnungen abgeleitet, nicht gespeichert; kein Hash-Schnappschuss änderte sich |
| T2 Bewertungsraster und Szenario-Bewertung | `Z21: Bewertungsraster und Szenario-Bewertung` | Raster aus dem Jahresbericht (Z12) nach `wertung/raster.ts` gezogen, für jeden Zeitraum, je Kategorie eine Kennzahl; Debrief Karte 4 zeigte das volle Raster schon. Szenarioformat mit optionalem `bewertung.raster` (H2, H4 gesetzt; Golden-Hash H4 neu, Ursache Szenariodatei). Anzeige am Szenario- und Kapitelende folgt mit T7 |
| T3 Ziele mit Vorlagen und Prognose | `Z21: Ziele mit Vorlagen und Prognose-Band` | Befehle `zielSetzen`, `zielAendern` (ändern, aufgeben) mit Verlauf in `wertung.zielVerlauf`; Vorlagen in `@immo/content` `daten/ziele/vorlagen.json`. Prognose als Generator über eigene Pfade (`monatsSchritt` mit Seed-Varianten wie `stresspfad`), Basisannahme „keine weiteren Befehle“, höchstens 36 Monate; „Stresstest bestanden“ nutzt die Voreinstellung Zins plus 2 Prozentpunkte aus Z17 |
| T5 Challenge-Format, Ironman | `Z21: Challenge-Format mit festem Seed und Ironman` | Lauf in `meta.challenge` (optional, keine Schema-Version), Bedingungen beim Start kopiert, Ausgang in A14 festgehalten (später erfüllte Bedingungen zählen nicht). Haltebedingungen `KONTO_NIE_NEGATIV`, `OBJEKT_GEHALTEN` erst nach der Frist erfüllt, verletzt sofort. Vier neue Musteraktionen für Vorlauf und Musterlösungen |
| T6 Fünf Challenges | `Z21: Fünf Challenges` | C1 bis C5 mit eigenen Szenarien (fester Seed), C3 bis C5 mit Vorlauf K2. C2 erhöht den Bauzins per Szenario-Override (SET), C4 setzt die Lebenshaltung im Vorlauf hoch. C5 ohne Ironman (kurz, Gutachten als Lernziel). Replay-Test in der Welt der App |
| Fachprüfung Challenges | `Z21: Challenge-Texte nach Fachprüfung, LR-87` | 15 Befunde des `fach-pruefer` eingearbeitet: Wikilinks auf echte Notizen (Beleihungsgrenze, Kalkulatorischer Stresszins), Mieterhöhung „grundsätzlich ab Beginn des dritten Kalendermonats“, Spekulationsfrist „kann steuerbar sein“, Nutzen-Lasten-Wechsel ohne Eigentumsbehauptung, Auswahlregel C2 als Annahme. Lücken in LR-87 |
| T7 Challenges in der Oberfläche | `Z21: Challenges und Vergleich mit Musterlösung` | Routen `/challenges`, `/challenges/$id`, `/challenges/$id/ergebnis` (außerhalb des Spiels wie Lernpfad). Banner im Spiel mit Aufgabe und Frist. Vergleich: drei echte Tabellen (Entscheidungen zweispaltig, Kennzahlen mit Unterschied, Raster), Musterlösung läuft dafür mit gleichem Seed neu. Bestwert im Gerät (`immo.challenges`). Store sperrt Checkpoint-Rücksprung im Ironman |
| T4 Ziele, Meilensteine, Statistiken | `Z21: Ziele, Meilensteine und Statistiken` | Route `/spiel/$spielId/ziele` statt `seiten/ziele/{ZielKarte,Meilensteine,Statistiken}.tsx` als eine Datei mit Ansichtsmodell. Prognose und Stresstest nur auf Knopfdruck (kein Worker, T0). Cockpit-Block zeigt das erste Ziel mit Link |
| T8 Dein Investmentjahr | `Z21: Jahresbericht Dein Investmentjahr` | Der Bericht aus Z12 trug den Titel schon; ergänzt um Meilensteine des Jahres und Lernfortschritt. Test Wasserfall gleich Vermögensänderung in der Ansicht (der Kern hatte ihn schon) |
| T9 E2E M-E, Usability-Test 2, Inventar | `Z21: E2E M-E, Usability-Test 2 vorbereitet, Design-Inventar` | `m-e.spec.ts`: Lernpfad K1 bis K5 über den Test-Hook, Challenge C1 mit Vergleich, Ziel aus Vorlage, Jahreswechsel mit „Dein Investmentjahr“, Speichern und Laden mit gleichem Hash. Leitfaden und Protokoll für Test 2 (A6 bis A8, Stoppuhr für die erste Kaufentscheidung). Kein lokaler Messmodus (Schritt 3 gestrichen). Inventar mit Screenshot-Spezifikation `e2e/inventar.spec.ts` (nur mit `INVENTAR=1`) |
| UX-Prüfung | `Z21: Befunde der UX-Prüfung`, `Z21: Reserve-Auszeichnung ohne Serie, …` | `ux-reviewer`: keine kritischen oder schweren Befunde, keine Manipulationsmuster. Behoben: Auszeichnung „Reserve gehalten“ zählt Monate insgesamt statt in Folge (keine Serie), Prognose-Satz „bei X bis Y“, Cockpit ohne doppelten Vorsatz, offene Meilensteine eingeklappt, Ironman-Erklärung per `aria-describedby`, Satz bei gleicher Entscheidungsfolge, Lernfortschritt ohne Nullzeilen. Vergleichstabellen nutzen jetzt den vorhandenen `Scrollbereich` (Lint verbot die eigene Region). Rest im Inventar |
| T10 Mutationstest und Abdeckung | `Z21: gezielte Tests der Challenge-Bedingungen, …`, `Z21: Meilenstein M-E, Mutationstest und Abdeckung` | Stryker nur über `challenge/` (`logik.ts`, `select.ts`): 47,7 % → 88,0 % nach gezielten Tests (`select.ts` 100 %). Der Lauf über `wertung` und `challenge` zusammen (2427 Mutanten, Schätzung 5,6 Stunden) wurde abgebrochen; `szenario`, `makro`, `regeln` nicht gelaufen. Abdeckung: neue Tests für Ziele-Ansicht, Challenge-Banner und Ansichtshelfer |

## Kennzahlen

- `pnpm verify:kurz` grün: Lint, Typecheck, 2033 Unit-Tests in 244 Dateien, Build.
- `pnpm e2e:kurz` grün: 264 Tests in 5,9 Minuten (Desktop und Handy), davon neu `m-e.spec.ts` und axe für drei Routen. Inventar: 44 Screenshots je Modus (hell, dunkel).
- Inhalt: 5 Challenges mit eigenen Szenarien und Musterlösungen, 13 Meilensteine (M1 bis M10, M12, M14, M15), 4 Auszeichnungen,
  Zielvorlagen in `daten/ziele/vorlagen.json`, 1 neue Lücke (LR-87).

## Abweichungen vom Plan

- Ziele-Seite als `Ziele.tsx` mit `ansicht.ts` und `texte.ts` statt `ZielKarte`, `Meilensteine`, `Statistiken` als eigene Dateien (T4).
- Prognose und Stresstest nur auf Knopfdruck im Hauptthread, kein Worker (T0).
- Kein lokaler Messmodus für die Zeit bis zur ersten Kaufentscheidung; die Stoppuhr steht im Protokoll (T9 Schritt 3, gestrichen).
- Mutationstest nur über `challenge/`; `wertung`, `szenario`, `makro` (Replay) und `regeln` sind nicht gelaufen (Laufzeit im
  `inPlace`-Modus, siehe offene Punkte).
- Web-Abdeckung der Zweige 61,5 % liegt 0,3 Punkte unter M-D (61,8 %); Schwelle 61 % gehalten, wie in T0 festgelegt (keine Anhebung).
  Die neuen Seiten tragen den Rückgang, weil Ziele und Vergleich viele Zustände nur im E2E zeigen.
- M7 vereinfacht (DESIGN, T1); Auszeichnungen werden abgeleitet, nicht gespeichert.

## Meilensteinbericht M-E (Vorher M-D, Nachher Z21)

| Kennzahl | M-D (Z17) | M-E (Z21) |
|---|---|---|
| Tests (Vitest) | 1 726 in 198 Dateien | 2 033 in 244 Dateien |
| Abdeckung Web Zeilen / Zweige | 73,0 % / 61,8 % | 73,5 % / 61,5 % (Schwelle 72 / 61, Obergrenze 75) |
| Abdeckung sim-core Zeilen / Zweige | 96,7 % / 85,6 % | 97,1 % / 86,2 % |
| Abdeckung content Zeilen / Zweige | nicht gemessen | 96,0 % / 77,3 % |
| Mutationswert | nicht ermittelt (Lauf abgebrochen) | `challenge/` 88,0 % (vor den gezielten Tests 47,7 %); übrige Ordner nicht gelaufen |
| E2E (Playwright, Desktop und Handy) | 198 grün | 264 grün in 5,9 Minuten |
| axe | 0 schwere Befunde für `/labor`, `/krise`, Banner | 0 Befunde für `/challenges`, `/challenges/C2`, `/spiel/aktuell/ziele` (hell und dunkel), dazu alle bisherigen Routen |

M-D hatte keinen Mutationswert; der Vergleich „nicht schlechter als M-D“ ist daher nur gegen M-C (74,7 % auf `dienstleister`)
möglich, und den übertrifft `challenge/` deutlich. Für einen Gesamtwert braucht es einen Lauf außerhalb einer Sitzung.

## Befunde und offene Punkte

- **Mutationstest:** `wertung/` (1358 Mutanten in den Z21-Dateien) und `szenario`, `makro`, `regeln` brauchen einen Lauf außerhalb
  einer Sitzung (Nightly oder eigener Rechner), danach überlebende Mutanten gezielt töten. Zielsprint ZQ.
- **Design-Inventar:** `docs/qa/design-inventar.md` listet Screens und offene Befunde für ZD; die Screenshots erzeugt
  `e2e/inventar.spec.ts` lokal.
- LR-87: offene Belege zu den Challenge-Texten (Prolongation, Umschuldung und Forward, Überlegungsfrist nach § 558b BGB, Vorfälligkeitsentschädigung, Gutachterhonorar, Gegenangebot der Bank).
- Usability-Test 2 ist vorbereitet, aber nicht durchgeführt; Henrik führt ihn mit dem Leitfaden durch.
- Übertrag aus Z20: flaky Property-Test Bauzins-Band (ZQ), LR-86.

## Nächster Sprint

ZD: Design-Durchgang über die ganze Oberfläche (Inventar aus T9).
