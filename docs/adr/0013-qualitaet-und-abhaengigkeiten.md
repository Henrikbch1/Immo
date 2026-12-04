# ADR 0013 – Qualitätswerkzeuge, Kern-Struktur und neue Abhängigkeiten

**Status:** Stufe 1 angenommen (ab ZQ), Stufe 2 Vorschlag mit Entscheidungspunkt im genannten Sprint (Q16) ·
03.12.2026 · Bezug: `docs/plan/12-qualitaet.md`, ADR 0002, 0006, 0007

## Kontext

Nach Z5 ist der Rechenkern solide, die Oberfläche aber ungetestet, mehrere Seiten sind 400 bis 650 Zeilen groß, der
Kern ist flach statt geschichtet, und ab Z6 kommen in kurzer Folge zehn Engines und zwanzig Screens dazu. Ohne
Werkzeuge, die Schichten, Barrierefreiheit und Bündelgröße automatisch prüfen, sinkt die Qualität mit jedem Sprint.
Der Stack ist bewusst schlank (React 19, TanStack Router, Tailwind 4, zod, Dexie, eigener Store). Das bleibt so:
neue Abhängigkeiten nur, wenn sie eine konkrete Klasse von Fehlern verhindern oder viel eigenen Code ersparen.

## Entscheidung

### Stufe 1: Entwicklungswerkzeuge (keine Laufzeitabhängigkeit, ab ZQ)

| Paket | Zweck | Warum |
|---|---|---|
| `@testing-library/react`, `@testing-library/user-event`, `happy-dom` | Komponententests in Vitest | Oberfläche ist heute ungetestet |
| `@playwright/test` | E2E-Flüsse je Sprint-Demo, Screenshots | ersetzt das manuelle Abnahmeskript; Chromium ist in der Cloud vorinstalliert |
| `@axe-core/playwright` | Barrierefreiheit je Route | `03` §6, Abnahme Z8 „0 kritische axe-Befunde“ |
| `dependency-cruiser` | Schichtregel `02` §0.3 und Paketgrenzen | der geplante CI-Check fehlte bisher |
| `knip` | tote Exporte, ungenutzte Abhängigkeiten | hält Pakete schlank |
| `size-limit` mit `@size-limit/preset-app` | Bündelbudget je Route | `04` §8, heute 237 KB gzip ohne Prüfung |
| `@vitest/coverage-v8` | Abdeckung mit Schwellen | `12` §2 |
| `@stryker-mutator/core` + Vitest-Runner | Mutationstest `sim-core` | nur manuell je Meilenstein, nicht in CI |
| ESLint nur minimal | – | `04` §1 sieht ESLint nur für React-Hooks/Compiler vor. Erst prüfen, ob Biome (`useExhaustiveDependencies`, `useHookAtTopLevel`) reicht; nur wenn nicht, `eslint-plugin-react-hooks` allein aufnehmen |

### Stufe 2: Laufzeitabhängigkeiten (Vorschlag, Entscheidung im Sprint)

| Paket | Wo | Sprint | Empfehlung | Begründung |
|---|---|---|---|---|
| Base UI (`@base-ui/react`, Paketname beim Einbau im npm-Register prüfen) | Dialog, Popover, Tabs, Combobox, Menü, Tooltip | Z6 | **ja** | ADR 0006 sah es vor. Zugängliche Fokusführung, Escape, Portale und ARIA selbst zu bauen ist fehleranfällig; Base UI ist ungestylt und wird mit den Tokens aus ADR 0012 gestaltet, der Look bleibt unser eigener. shadcn wird nicht eingeführt (würde Standard-Optik mitbringen). |
| `immer` | `SchrittKontext.draft` in `sim-core` (`02` §0.3) | Z6 | **ja** | Der Engine-Vertrag verlangt einen Entwurf, in den nur der eigene Teilbaum schreibt; `produce` liefert genau das, eingefroren und deterministisch. Ersetzt handgeschriebene Spread-Kaskaden. Prüfen: Größe (≈ 5 KB gzip) und Lint-Verträglichkeit mit `check-sim-core`. |
| `d3-scale`, `d3-shape`, `d3-array` | Zeitreihen, Wasserfall, Balken | Z8 | **ja** | Wir zeichnen schon SVG mit `d3-geo`. Diese drei Module sind klein und lassen die volle Gestaltungsfreiheit nach ADR 0012. ECharts (ADR 0007) wird damit für das MVP verworfen: ≈ 300 KB und fremde Optik. |
| `comlink` | `packages/sim-worker`: Kern im Web Worker | Z11 | ja, wenn `weiter` über 12 Monate > 100 ms dauert | Hält die Oberfläche flüssig, sobald Ereignisse und Gebäude rechnen. Messung in Z11 entscheidet. |
| `@tanstack/react-form` | Formulare mit Prüfung (Finanzierungsanfrage, Gebot, Mieterhöhung) | Z7 | **ja** (bereits entschieden: `08` O2, `04` §1) | Ab Z7 viele mehrteilige Formulare mit zod-Prüfung. Einbau an der Finanzierungsanfrage, danach Pflicht für alle neuen Formulare. **Umgesetzt in Z7 (T7):** `@tanstack/react-form` 1.33.6 läuft mit React 19.3 und zod 4 (Standard Schema, `validators.onChange`); dünner Baustein `komponenten/Formularfeld.tsx` (Fehler per `aria-describedby`, Fokus auf das erste fehlerhafte Feld). Ein eigener `useFormular` war nicht nötig. |
| `@tanstack/zod-adapter` | typisierte Suchparameter der Routen | Z6 | **ja** | Filter, Sortierung und Auswahl im Markt gehören in die URL. |
| Zustand / Redux / TanStack Query | – | – | **nein** | Spielzustand ist der Befehls-Store des Kerns; es gibt keinen Server. Ein zweiter Zustandsmechanismus würde die eine Wahrheit aufweichen. |
| Storybook / Ladle | – | – | **nein** | Playwright-Screenshots der echten Seiten prüfen mehr bei weniger Pflege. |
| i18n-Bibliothek | – | – | **nein** | nur Deutsch; Texte liegen zentral in `texte/`. |

### Kern-Struktur

`packages/sim-core/src` wird in ZQ in Schichtordner verschoben (Zuordnung `12` §5.1) und bekommt den Engine-Vertrag
(`02` §0.3) als Typ samt Pipeline-Registrierung. Ordnernamen deutsch, passend zum restlichen Code.

## Alternativen

- Alles beim Alten lassen: billig jetzt, teuer ab Z9 (Regressionen in der Oberfläche, Bündel wächst unbemerkt).
- Vollständiges Framework-Set (shadcn, ECharts, Zustand, React Hook Form): schneller Start, aber Standard-Optik,
  großes Bündel, zwei Wahrheiten für den Zustand.

## Folgen

- ZQ kostet einen Sprint, Z6 bis Z21 werden dafür kleiner und sicherer.
- `pnpm verify` dauert länger; E2E und axe laufen in CI als eigener Job, lokal per `pnpm e2e`.
- Jede weitere Abhängigkeit braucht einen Eintrag in dieser ADR oder eine neue ADR.
