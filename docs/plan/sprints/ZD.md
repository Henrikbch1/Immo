# ZD – Design-Durchgang über die ganze Oberfläche

**Ziel:** Jede Seite sieht aus, als käme sie aus einer Hand, liest sich ruhig auf Handy und Desktop, und die liegen gebliebenen UX-Befunde sind weg.

**Punkte der offenen Liste:** 11, dazu 1 (Aussehen von Grundriss und Karte) und die UX-Reste aus Z13 bis Z21.
**Vorbedingungen:** Z23 bis Z27 (sonst doppelte Arbeit an neuen Seiten). Besser nach Usability-Test 2 (Punkt 5).
**Neue Abhängigkeiten:** keine. **Detailgrad:** grob, T0 macht aus dem Inventar eine Befundliste. **Umfang:** zwei bis drei Sitzungen.

## Lesen
- ADR 0012, ADR 0014, `03` §2.0, §3, §7.1, `docs/qa/design-inventar.md`, `docs/qa/nacht-2026-12-22.md` (U-Befunde)
- `packages/ui/src/tokens.css`, `apps/web/src/komponenten/*`, `apps/web/src/shell/*`. Skill `frontend-design`, `dataviz` für Diagramme

## Vorgehen
Erst Inventar, dann Bausteine, dann Seiten. Kein Block ändert Rechenlogik oder Texte mit Fachinhalt. Je Block Screenshots vorher und nachher in vier
Fassungen (Desktop, Handy, hell, dunkel) über `e2e/inventar.spec.ts`.

## Aufgaben
| Block | Inhalt | Akzeptanz |
|---|---|---|
| T0 | Inventar neu erzeugen, Befundliste mit Schwere, Entscheidung zu Grundriss und Karte von Henrik einarbeiten | Liste in `design-inventar.md`, jede Seite aus dem Router kommt vor |
| T1 | Bausteine: Abstände, Überschriften, Knöpfe, Tabellen, Leerzustände, Dialoge; doppelte Muster zusammenführen | keine Hex-Werte, keine Kürzel-Pillen (`StatusBadge` prüfen), keine Mittelpunkte |
| T2 | Rahmen: Leiste „Weiter“ bei 320 px, Shell-Ziele unter 44 px, Toast über der Tab-Leiste, `ErklaerLink` 24 px hoch | alle Ziele 44 px, 320 px ohne Seitenscroll |
| T3 | Tabellen auf dem Handy als Karten: Kredite (mit Bank, Tilgung, Beleihung), Einheiten S-39 (Gruppen, Massenaktionen), Portfolio mit Sortierung | je Karte höchstens fünf Werte, Rest aufklappbar |
| T4 | Markt, Exposé, Rundgang, Akte: Zeichnungen für Keller und Treppenhaus, Plan und Lage in einem Stil | gleiche Strichstärken und Farben wie ADR 0014 |
| T5 | Finanzen, Steuern, Berichte: Diagramme mit Direktbeschriftung, Gitterlinien im Kontrast-Thema, „−0 €“ beseitigen | Skill `dataviz`, Tabelle als Alternative |
| T6 | Lernen, Ziele, Krise: Kapitelstatus „Läuft gerade“ trotz erreichter Ziele, Balken ohne Wert, Fokus nach „Ablehnen“, Banner-Kurzform | Befunde aus Z17, Z18, Z21 geschlossen |
| T7 | Kontrast-Thema, Vorlesen und Fenster 600 bis 839 px stichprobenartig, `ux-reviewer` über alles, E2E, Bericht | keine schweren axe-Befunde in hell, dunkel, Kontrast |

## Abnahme für Henrik
Zehn Screenshots vorher und nachher ansehen, dann zehn Minuten auf dem Handy spielen. Frage: Welche Seite wirkt noch fremd?

## Nicht dabei
Neue Funktionen, neuer Name oder neues Logo, Animationen über das Bestehende hinaus.
