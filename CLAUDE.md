# CLAUDE.md – Immo (Neuaufbau)

Realistisches Trainingsspiel für Immobilieninvestments in Deutschland: Objekte finden, prüfen, finanzieren, kaufen und
bewirtschaften – mit echten Regeln und Regionaldaten. Offline-PWA (React + Vite + TS), später Capacitor.
Plan: `docs/plan/00-MASTERPLAN.md` · Sprints: `docs/plan/11-umsetzung-sprints.md`, je Sprint `docs/plan/sprints/Z<nn>.md`
(Ablauf und Orchestrierung: `docs/plan/sprints/README.md`) · Codequalität: `docs/plan/12-qualitaet.md` · **Stand: `docs/STATUS.md`**.

## Einstieg in einen Sprint
1. `docs/STATUS.md` lesen → nächster Sprint.
2. **Arbeitsstand holen:** Der neueste Stand liegt nicht unbedingt auf `main`, sondern auf dem zuletzt aktiven
   `claude/*`-Branch. Vor Arbeitsbeginn: `git fetch origin && git branch -r --sort=-committerdate | head` und den
   neuesten Branch in den eigenen Sitzungsbranch mergen (`git merge origin/<branch>`). Nie auf alten Stand aufbauen.
3. Sprintdatei `docs/plan/sprints/Z<nn>.md` und nur die dort unter „Lesen“ genannten Plan-Abschnitte lesen.
4. Opus orchestriert, jeder Aufgabenblock geht an einen Sonnet-Agenten (`sprints/README.md` §3).

## Befehle
| Befehl | Zweck |
|---|---|
| `pnpm i` | Abhängigkeiten (pnpm-Workspace, Versionen im `catalog:` von `pnpm-workspace.yaml`) |
| `pnpm dev` | Web-App lokal (`http://localhost:5173/Immo/`) |
| `pnpm test` | Vitest (alle Pakete) |
| `pnpm lint` / `pnpm format` | Biome + Determinismus-Verbote für `sim-core` (`tools/check-sim-core.mjs`) |
| `pnpm typecheck` | `tsc` je Paket (TypeScript 7, strict) |
| **`pnpm verify`** | lint + typecheck + test + build – muss vor jedem Push grün sein |

## Struktur
`apps/web` (React-App, Routen in `src/router.tsx`, Shell in `src/shell/`, Seiten in `src/seiten/`) ·
`packages/sim-core` (reiner Rechenkern) · `packages/ui` (Tokens, Formatter, Thema) · `packages/config` (tsconfig-Basis) ·
`tools/` (Skripte) · `legacy/prototyp-v0/` (alter Prototyp, **nicht ändern**) · `docs/adr/` (Architekturentscheidungen).
Weitere Pakete (`data`, `geo`, `storage`, `charts`, `content`, `sim-worker`) erst anlegen, wenn ein Sprint sie braucht.

## Versionen und Muster (Stand Z0, ADR 0001/0002)
React 19.3 · Vite 8 · TypeScript 7 · TanStack Router 1.170 (**Hash-History**, Routen code-basiert) · Tailwind 4.3
(Tokens als `@theme` in `packages/ui/src/tokens.css`) · Biome 2.6 · Vitest 5 · vite-plugin-pwa 2 · lucide-react · pnpm 10.
Referenzdateien: Route `apps/web/src/router.tsx`, Seite `apps/web/src/seiten/Einstellungen.tsx`, Kernmodul
`packages/sim-core/src/kalender.ts` + Test.

## Harte Regeln für `sim-core`
- Kein DOM, kein `Date`, kein `Math.random/pow/exp/log`, kein `**`, kein `crypto`, keine I/O (Lint prüft).
- Geld als Integer-**Cent**, Zinsen in **Basispunkten**; gerundet wird nur an Buchungsstellen (ADR 0003).
- Keine Fachzahl als Literal → Parameter-Registry mit Status/Quelle/Stand (ADR 0009). Jede Kennzahl mit `explain()`.

## Fachliche Regeln
- Fakten nur aus dem IC-Vault (Repo `henrikbch1/ic`, `vault/`, Regeln in dessen `AGENTS.md`) oder als GESCHÄTZT
  markieren und ins Lücken-Register (`docs/plan/02-…` LR-xx). Keine Steuer-/Rechtsberatung formulieren.
- Status-Flags für jeden Parameter: BELEGT · ABGELEITET · GESCHÄTZT · DESIGN.

## UX-Regeln
- Screen-Raster und DoD: `docs/plan/03-ux-ui.md` §2.0/§7.1. Deutsch, **du-Anrede, kein Gendern** (E8, O7).
- Zahlen nur über `@immo/ui` formatieren (`formatEuro`, `formatProzentAusBp` …), Zahl und Einheit mit geschütztem Leerzeichen.
- Nur semantische Tokens (`bg-surface`, `text-muted`, `text-info` …), keine Hex-Werte in Komponenten.
- Status nie nur über Farbe; jede Aktion mit Folgenvorschau oder Rückgängig; unfertige Bereiche als Leerzustand mit Sprint-Hinweis.

## Text und Gestaltung (Nutzer-Feedback 29.11.2026)
- Keine Gedankenstriche (– oder —) in Texten der Oberfläche. Stattdessen Punkt, Komma, Doppelpunkt; Spannen mit „bis“.
- Keine typischen KI-Muster: keine Kürzel-Pillen/Badges für Status, keine Mittelpunkte „ · “ als Trenner, keine Floskeln.
- Status-Flags bleiben im Datenmodell. Sichtbar ist nur „geschätzt“ als schlichtes Wort; Quelle und Stand in der Erklär-Karte.

## Skills (Plugins)
- `frontend-design` für jede neue oder umgebaute Oberfläche, verbindlich gegen ADR 0012 (Katasterpapier, Register,
  Abreißkalender, Fira Sans). Nach dem letzten Sprint ein Design-Durchgang über die ganze UI.
- `dataviz` vor jedem Diagramm, jeder Kartenskala, jeder Kennzahlenreihe. `code-review` und `simplify` am Sprint-Ende.

## Tests
Golden + Property für Formeln; Determinismus-Hash nie „aktualisieren“, ohne die Ursache zu nennen.

## Git und Deploy
- Kleine Commits `Z<sprint>: <kurz>` bzw. `P<phase>.<paket>: <kurz>`; `docs(...)` für Doku; ADR bei Architekturänderung.
- Live-Demo: GitHub Pages (`.github/workflows/pages.yml`), `https://henrikbch1.github.io/Immo/`. Deployt nach grünem
  `pnpm verify` bei Push auf `main` oder `claude/*` (sofern in *Settings → Environments → github-pages* erlaubt).
- Sprint-Ende: `pnpm verify` → push → `docs/berichte/sprint-ZNN.md` → `docs/STATUS.md` → `apps/web/src/sprint.ts` hochzählen.

## Subagents und Modelle (verbindlich: ausdrücklicher Auftrag zum Delegieren)
Diese Regel ist eine Anweisung des Nutzers, Subagents zu nutzen, nicht nur eine Modellwahl.
- **Recherche** (Code/Doku durchsuchen, IC-Vault, Web, Projektstand erfassen) → immer Agent `rechercheur` (Haiku).
  Der Hauptchat liest nur dessen Zusammenfassung, nicht die Rohdateien.
- **Umsetzung, Tests, Doku** über ~20 Zeilen → Agent mit Sonnet (`sim-tester`, `daten-kurator` oder
  `general-purpose` mit `model: "sonnet"`).
- **Mechanisches** → `mechaniker` (Haiku). **Opus** nur für Architektur, Fachentscheidungen, Abschlussprüfung.
- Beim Agent-Aufruf `model` immer explizit mitgeben (sonst kann der Mod `model-router` das Modell der Agent-Datei überschreiben).
- Max. 2 Subagents parallel.

## Kosten
Große Plan-/Research-Dateien abschnittsweise lesen (`grep -n '^## \|^### '`, dann `sed -n 'a,bp'`).

## Verbote
`legacy/` nicht ändern · keine Secrets · keine Portaldaten (ImmoScout & Co.) · keine ungeprüften Fachwerte ohne Status-Flag.
