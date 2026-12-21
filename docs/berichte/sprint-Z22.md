# Sprint Z22 – Profi I: Rechtsform-Vergleich und Neubau-AfA (P7, erster Teil)

Sitzung 21.12.2026, Branch `claude/fervent-feynman-ln4uih`. Vorher: zweiter Review Z21 (`claude/zen-johnson-qzfba7`)
per Fast-Forward nach `main` gebracht (`f8ee81b`, `pnpm verify` grün). Z22 war im Plan nur als „P7, Details später“
angelegt; der Sprintplan `docs/plan/sprints/Z22.md` entstand in dieser Sitzung (Detailgrad fein).

## Stand

| Block | Commit | Abweichung |
|---|---|---|
| Plan und Primärprüfung | `docs(Z22): Sprintplan und Primärprüfung Rechtsform, Neubau-AfA` | Gesetzestexte von `gesetze-im-internet.de` am 21.12.2026 (KStG, SolZG, GewStG, EStG §§ 7, 7a, 7b, 20, 32d, KStG § 8b) in `docs/research/26-…`. Befund: Körperschaftsteuer sinkt ab 2028 jährlich um einen Punkt auf 10 % ab 2032 (§ 23 KStG); die Vault-Quellen nennen nur 15 % |
| T1 Parameter | `Z22: Parameter Rechtsform und Neubau-AfA` | Neue Gruppe `steuer/strukturParameter.ts` (30 Parameter): 26 BELEGT, Hebesatz-Vorgabe DESIGN, Strukturkosten GESCHÄTZT mit neuer Lücke LR-88 |
| T2 Rechtsform-Vergleich | `Z22: Rechtsform-Vergleich im Kern` | `vergleicheRechtsformen`: Privat (Mehrsteuer nach Tarif plus Soli mit Freigrenze und Milderungszone), GmbH, Holding mit GmbH. Bei der Holding bleibt das Geld in der Holding (kein zweiter Ausschüttungsregler). 9 Golden- und 2 Property-Tests |
| T3 Neubau-AfA | `Z22: Neubau-AfA degressiv und Sonder-AfA` | `neubauAfaPlan`: zusätzlich § 7a Abs. 9 (lineare AfA nach der Sonder-AfA vom Restwert über die Restnutzungsdauer) und § 7a Abs. 4 geprüft; § 7b Abs. 1 erlaubt die Kombination mit § 7 Abs. 5a ausdrücklich |
| T4 Rechner Privat oder GmbH | `Z22: Rechner Privat oder GmbH` | Route `/rechner/rechtsform`, Einstieg auf Start und unter Finanzen. Tabelle statt Kacheln, jede Steuer öffnet die Erklär-Karte, Zeile „am meisten“ als Wort. Texte für alle neuen Kennzahlen im Registry-Test |
| T5 Rechner Neubau-AfA | `Z22: Rechner Neubau-AfA` | Route `/rechner/neubau-afa`, Einstieg auf Start. Plan über 40 Jahre, damit der Wechselzeitpunkt sichtbar wird; Tabelle zeigt zehn Jahre |
| Darstellung | `Z22: Rechner Rechtsform und Neubau-AfA, Darstellung nachgezogen` | Nach Screenshots (Desktop, Handy): Zeilenköpfe linksbündig, Listenpunkte, `Scrollbereich` für breite Tabellen |
| T6 Glossar und Lektion | `Z22: Glossar und Lektion Rechtsform` | 6 Begriffe, Lektion 23 mit neuer Kernrechnung `RECHTSFORM` und zwei neuen Fallfeldern (`ueberschussJahr`, `einkommenJahr`, Beispielwerte DESIGN). Prozentwerte im Fließtext über `formatProzentAusBp` aus den Parametern, weil Biome „5 %“ über den Zeilenumbruch trennte |
| T7 Übertrag Bauzins-Band | `Z22: Übertrag flaky Property-Test Bauzins-Band` | Ursache: AR(1)-Pfad ohne Boden, Grenze 100 bp zu eng. Messung über 2.000 Seeds je 480 Monate: Minimum 109 bp, Median der Minima 269 bp, nie über 1.000 bp. Neue Grenze 50 bp, begründet mit dem Tief der Bundesbank-Reihe (111 bp, 12/2020); Modell unverändert, kein Hash betroffen |
| T7 Übertrag LR-87 | `Z22: Übertrag LR-87 Zustimmungsfrist § 558b BGB` | Überlegungs- und Klagefrist am Gesetzestext geprüft, Text der Challenge C3 präzisiert. Die Vault-Notiz [[Mieterhoehung]] ist noch zu ergänzen (IC-Repo, nicht in dieser Sitzung) |
| Fachprüfung | `Z22: Befunde der Fachprüfung` | `fach-pruefer` (18 Befunde, Rechenregeln bestätigt): eingearbeitet 1 bis 4, 6, 7, 9, 10, 15, 18 (Holding-Vergleich offen gekennzeichnet, „immer steuerpflichtig“ und „oft Bürgschaft“ entschärft, 1,2 bis 1,5 %, Steuerjahr-Hinweis, Kürzungsgrenzen, Vereinfachung ohne einfache Kürzung, Erklär-Karte „Mehr als nur linear“, De-minimis nach § 7b Abs. 5 aus dem Gesetzestext). Offen: 5, 8, 17 (Vault-Rückfluss), 11 (Beteiligungsquote nicht als Eingabe, nur Hinweis), 12 (ungenutzte Parameter `beginnAb/Bis`, `vermietungJahre`: Texte noch als Literal), 13, 16 |
| E2E | `Z22: E2E und A11y für die neuen Rechner, Lektionszahl 23` | Beide Rechner in `a11y.spec.ts` (axe) und im Design-Inventar |

## Kennzahlen

- `pnpm verify:kurz` grün: 2067 Unit-Tests in 249 Dateien (vorher 2037 in 244), Lint, Typecheck, Build.
- `pnpm e2e:kurz` grün: 272 Tests in 7,4 Minuten (vorher 264).
- Parameter: 30 neu, davon 26 BELEGT (Primärquelle Gesetz), 1 DESIGN, 3 GESCHÄTZT (LR-88); dazu 2 Beispielwerte der Lektion (DESIGN, im Web).
- Inhalt: 6 Glossarbegriffe (73 gesamt), Lektion 23 (23 gesamt), 2 Rechner.

## Abweichungen vom Plan

- Holding: Der Plan ließ offen, ob die Holding an dich weiterleitet. Umgesetzt: Die Ausschüttung der GmbH geht an die
  Holding und bleibt dort; der Weg zu dir wäre wie bei der GmbH (Text im Kern und im Rechner).
- Kern-Rundung: Steuern werden kaufmännisch auf Cent gerundet statt abgeschnitten (`Kennzahl` kennt keine Abrundung
  auf Cent); Abweichung höchstens ein halber Cent je Betrag.
- K10 als spielbares Kapitel und GmbH als Rechtsträger im Spielstand sind nicht dabei (siehe Sprintplan „Nicht dabei“).

## Befunde und offene Punkte

- LR-88 (neu): Strukturkosten von GmbH und Holding und Grunderwerbsteuer beim Einbringen sind nicht belegt.
- LR-26 ist für die Rechner geschlossen (Gesetzestext); §§ 7h, 7i, 10f fehlen weiter.
- IC-Vault: Notizen [[Vermoegensverwaltende-GmbH]] und [[Beteiligungsprivileg]] nennen 15 % Körperschaftsteuer ohne
  die Absenkung ab 2028 (§ 23 KStG); [[Mieterhoehung]] ohne Fristen des § 558b BGB. Vorschlag für das Recherche-Backlog.
- Weiter offen aus früheren Sprints: Mutationstest `wertung`, `szenario`, `makro`, `regeln` (außerhalb einer Sitzung),
  Usability-Test 2 (Henrik), LR-86, restliche Teile von LR-87, Einstiegsbundle über Budget (ZQ T9), ZD Design-Durchgang.

## Nächster Sprint

ZD (Design-Durchgang, Inventar enthält jetzt auch die zwei neuen Rechner) oder Z23 (P7 Teil 2: GmbH als Rechtsträger im
Spielstand mit Gründung, getrennten Kassen und Bürgschaft, Meilenstein M13; danach Aufteilung, Modernisierung mit
GModG/BEG, Off-Market, Gemeinde-Karte).

## Opus-Abschlussreview (21.12.2026)

Code-Review über `321d00e..80311cf` auf Branch `claude/dreamy-meitner-qnj4i2`. Acht Befunde, alle behoben:

1. Lektion 23 nannte „65 m² in Bremen“ oder das eigene Objekt als Grundlage, rechnete aber mit festen Beispielwerten.
   Sie nennt jetzt Überschuss und Einkommen und bietet „Mit meinen Zahlen rechnen“ nicht mehr an.
2. De-minimis bei der Sonder-AfA: gilt nach § 7b Abs. 5 Satz 2 EStG (Bauantrag ab 2023) nur bei Einkünften nach §§ 13, 15
   und 18, nicht bei privater Vermietung. Text und research/26 §7 berichtigt (Befund der Fachprüfung war zu weit gefasst).
3. Rückgängigmachung bei Verkauf nur, wenn der Gewinn nicht besteuert wird (§ 7b Abs. 4 Nr. 2 EStG).
4. Erklär-Karte Gewerbesteuer: 0 € ohne Kürzung wurde mit der Kürzung begründet.
5. Verlustfall: eigener Satz für die Steuerersparnis, Belastung „entfällt“ statt 0,0 %.
6. Steuerjahr und Baujahr (Kalkulator) bekamen beim Tippen einen Tausenderpunkt; `Zahlenfeld` hat jetzt `jahreszahl`.
7. Akademie nannte 22 und 23 Lektionen im selben Absatz.
8. Der Schätz-Hinweis der GmbH-Kosten ging bei Körperschaftsteuer, Gewerbesteuer und den Steuern der Holding verloren.

Geprüft ohne Befund: AfA-Verläufe über 40 Jahre (Start Januar, Juli, Dezember, mit und ohne Sonder-AfA enden bei Restwert 0)
und §§ 7 Abs. 5a, 7a Abs. 9, 7b EStG sowie § 4 SolZG am Gesetzestext. KStG und GewStG waren in dieser Sitzung nicht
abrufbar; dort gilt die Primärprüfung aus research/26. `pnpm verify:kurz` grün mit 2072 Tests.
E2E grün: 272 bestanden, 6 übersprungen, 4,1 Minuten mit vier Workern.
