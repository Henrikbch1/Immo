# ZQ – Qualitätsfundament (vor Z6)

**Ziel:** Bevor ab Z6 zehn Engines und zwanzig Screens entstehen, prüft die Pipeline Schichten, Oberfläche,
Barrierefreiheit und Bündelgröße automatisch, und der Kern hat die geplante Schichtstruktur.
**Architektur:** Nur Umbau und Werkzeuge, keine neue Fachlogik. Der Determinismus-Hash (`referenzPruefsumme`) und
alle bestehenden Tests bleiben unverändert grün; das ist der Beweis, dass der Umbau nichts verändert hat.
**Vorbedingung:** Z5 abgeschlossen (ja). **Neue Abhängigkeiten:** ADR 0013 Stufe 1. **Detailgrad:** fein.

**Lesen:** `docs/plan/12-qualitaet.md` komplett · ADR 0013 · `02` §0.2 bis §0.3 (Zeilen 123–226) ·
`04` §6 bis §8 · `docs/berichte/sprint-Z5.md` (Schulden).

## Dateikarte

| Bereich | Neu | Geändert |
|---|---|---|
| Werkzeuge | `.dependency-cruiser.cjs`, `knip.json`, `.size-limit.json`, `apps/web/playwright.config.ts`, `apps/web/e2e/*.spec.ts`, `apps/web/vitest.setup.ts`, `tools/biome-plugins/*.grit` | `package.json` (Root, Skripte), `biome.json`, `vitest.config.ts` je Paket, `pnpm-workspace.yaml` (catalog), `.github/workflows/pages.yml`, `tools/check-sim-core.mjs` |
| Kern | `packages/sim-core/src/{kern,parameter,buch,kalkulation,spieler,zeit,befehle,speichern}/`, `zeit/engine.ts`, `kern/zufall.ts` (Ströme) | alle Importe, `index.ts` |
| Web | `apps/web/src/spiel/hooks.ts`, `seiten/kalkulator/*`, `seiten/startassistent/*`, `*.test.tsx` je Seite | `router.tsx` (lazy) |

## Aufgaben

### T1 – Testwerkzeuge und Abdeckung
- **Agent:** general-purpose, model sonnet · **Abhängig von:** – · **Parallel mit:** T3
- **Lesen:** `12` §2, ADR 0013 Stufe 1
- **Dateien:** `pnpm-workspace.yaml` (catalog: `@testing-library/react`, `@testing-library/user-event`,
  `@testing-library/jest-dom`, `happy-dom`, `@vitest/coverage-v8`, `@playwright/test`, `@axe-core/playwright`),
  `apps/web/package.json`, `apps/web/vitest.config.ts`, neu `apps/web/vitest.setup.ts`, `vitest.config.ts` der Pakete.
- **Schritte:**
  1. Pakete in den catalog, `pnpm i`. `@playwright/test` in der Version, die zum vorinstallierten Chromium passt
     (`node -e "console.log(require('playwright/package.json').version)"`), keinen Browser installieren.
  2. `apps/web/vitest.config.ts`: `include` um `src/**/*.test.tsx` erweitern, `environment: 'happy-dom'` nur für
     `.tsx` (über `environmentMatchGlobs` oder zweites Projekt), `setupFiles: ['./vitest.setup.ts']` mit
     `@testing-library/jest-dom/vitest` und `cleanup`.
  3. Abdeckung (v8) in allen Paketen einschalten. Erst messen (`pnpm test -- --coverage`), dann Schwellen setzen:
     `sim-core` 90/85, `data`, `geo`, `storage` 85/80 (Zeilen/Zweige). `apps/web`: gemessener Wert abgerundet als
     Untergrenze; T6 hebt auf 60/50. Liegt ein Paket unter Ziel, Untergrenze = Messwert und Eintrag „Abdeckung
     anheben“ im Sprintbericht.
  4. Ein erster Komponententest als Muster: `apps/web/src/seiten/Einstellungen.test.tsx` (rendert, Überschrift per
     `getByRole('heading')`, Themawechsel per `user-event`).
  5. `pnpm verify` grün, Commit `ZQ: Testing Library, happy-dom und Abdeckungsschwellen`.
- **Akzeptanz:** `pnpm test` führt `.tsx`-Tests aus; Abdeckung unter Schwelle lässt `pnpm verify` scheitern
  (einmal lokal mit zu hoher Schwelle prüfen, dann zurück).

### T2 – Biome-Regeln verschärfen
- **Agent:** general-purpose, model sonnet · **Abhängig von:** – · **Parallel mit:** T1
- **Lesen:** `12` §3 Punkt 6, §4
- **Dateien:** `biome.json`, betroffene Quelldateien
- **Schritte:**
  1. Regeln aus `12` §4 eintragen (Regelnamen gegen Biome 2.6 prüfen: `pnpm biome explain <regel>`).
  2. `pnpm lint` laufen lassen, Befunde beheben. Komplexitätsbefunde in großen Seiten nicht hier lösen, sondern mit
     `// biome-ignore lint/complexity/noExcessiveCognitiveComplexity: wird in ZQ-T7 zerlegt` markieren
     (nur `Kalkulator.tsx`, `Startassistent.tsx`), alle anderen echt beheben.
  3. Commit `ZQ: strengere Biome-Regeln`.
- **Akzeptanz:** `pnpm lint` 0 Fehler, 0 Warnungen; keine neuen `biome-ignore` außer den zwei genannten.

### T3 – Determinismus-Prüfung als Biome-Plugin
- **Agent:** general-purpose, model sonnet · **Abhängig von:** – · **Parallel mit:** T1
- **Lesen:** `tools/check-sim-core.mjs`, ADR 0004, Biome-Doku „Linter Plugins (GritQL)“
- **Dateien:** neu `tools/biome-plugins/sim-core-verbote.grit`, `biome.json` (`plugins`, `overrides` nur für
  `packages/sim-core/src/**`), `tools/check-sim-core.mjs`
- **Schritte:**
  1. Testdatei `tools/biome-plugins/beispiel-verstoesse.ts.txt` mit je einem Verstoß (`Math.random()`, `Math.pow`,
     `a ** b`, `new Date()`, `Date.now()`, `crypto.getRandomValues`, `fetch(`, `localStorage`, `document`) und
     erlaubten Fällen (Wort `crypto` in einem String, Kommentar mit `Math.random`).
  2. GritQL-Regeln schreiben, bis genau die Verstöße gemeldet werden.
  3. Wenn Biome-Plugins etwas nicht abdecken (z. B. `**`), bleibt `check-sim-core.mjs` für genau diesen Rest und
     nutzt keinen Regex mehr über Strings (Strings und Kommentare vorher entfernen). Begründung als Kommentar.
  4. Commit `ZQ: Determinismus-Verbote als Biome-Plugin`.
- **Akzeptanz:** Alle Verstöße der Beispieldatei gemeldet, keine Fehlalarme auf den erlaubten Fällen.

### T4 – Kern in Schichtordner verschieben
- **Agent:** mechaniker, model haiku · **Abhängig von:** T2 · **Parallel mit:** –
- **Lesen:** `12` §5.1 (Zuordnungstabelle)
- **Dateien:** alle Dateien in `packages/sim-core/src`
- **Schritte:**
  1. `git mv` nach Tabelle: `kern/` (`geld`, `detmath`, `kalender`, `zufall`, `pruefsumme`), `parameter/`
     (`parameter`), `buch/` (`konto`), `kalkulation/` (`kalkulation`, `kennzahl`, `darlehen`), `spieler/`
     (`startprofile`), `zeit/` (`monat`), `befehle/` (`befehle`, `neuesSpiel`), `speichern/` (`spielstand`,
     `referenz`). Tests wandern mit ihrer Datei.
  2. Relative Importe nachziehen, `index.ts` exportiert unverändert dieselben Namen (öffentliche API bleibt gleich).
  3. `pnpm verify` grün; `referenzPruefsumme`-Test unverändert grün.
  4. Commit `ZQ: sim-core in Schichtordner (02 §0.2), API unverändert`.
- **Akzeptanz:** `git diff --stat` zeigt nur Umbenennungen und Importzeilen; keine Änderung an `apps/web`.

### T5 – Schichtregeln mit dependency-cruiser und knip
- **Agent:** general-purpose, model sonnet · **Abhängig von:** T4
- **Lesen:** `02` §0.3 (Zeilen 164–183), `12` §5.1
- **Dateien:** neu `.dependency-cruiser.cjs`, `knip.json`; Root-`package.json` (Skripte `deps`, `knip`, in `verify`)
- **Schritte:**
  1. Regeln: (a) keine Zyklen; (b) Schichten L0 bis L7 nur abwärts (Ordner aus `12` §5.1); (c) L4-Engines
     untereinander nur `*/select.ts` und `*/typen.ts`; (d) `sim-core` importiert kein anderes `@immo/*`-Paket außer
     `config`; (e) `apps/web/src/seiten/**` importiert nicht aus anderen Seiten-Ordnern; (f) `legacy/` wird von
     nichts importiert.
  2. Negativtest: temporär einen verbotenen Import einbauen, Fehler sehen, entfernen.
  3. knip einrichten (Workspaces), Befunde beheben oder in `knip.json` begründet ignorieren.
  4. Commit `ZQ: Schichtregeln und tote Exporte in pnpm verify`.
- **Akzeptanz:** `pnpm verify` ruft `deps` und `knip` auf, beide 0 Befunde.

### T6 – Engine-Vertrag, benannte Zufallsströme, Store-Hooks
- **Agent:** general-purpose, model sonnet · **Abhängig von:** T4
- **Lesen:** `02` §0.3 Engine-Vertrag (Zeilen 184–205), §1.5 Monats-Pipeline, §1.6 Zufall, `zeit/monat.ts`,
  `apps/web/src/spiel/store.ts`
- **Dateien:** neu `zeit/engine.ts`, `zeit/pipeline.ts`, `spieler/engine.ts`; ändern `zeit/monat.ts`, `kern/zufall.ts`;
  neu `apps/web/src/spiel/hooks.ts` + Test
- **Schnittstelle:**
  ```ts
  // zeit/engine.ts
  export type SchrittId = `${'A' | 'B'}${number}`; // A = Monatsanfang, B = Monatslauf, Reihenfolge laut 02 §1.5
  export interface SchrittKontext {
    s: Readonly<Spielstand>; monat: MonthIndex;
    rng: (strom: StromName, ...schluessel: (string | number)[]) => Zufall;
    buche: (b: BuchungsEingabe) => void; melde: (n: NachrichtEingabe) => void;
  }
  export interface Engine {
    id: string;
    schritte: ReadonlyArray<{ id: SchrittId; lauf: (ctx: SchrittKontext) => void }>;
    befehle?: Partial<Record<BefehlTyp, BefehlHandler>>;
    invarianten?: ReadonlyArray<{ id: string; pruefe: (s: Spielstand) => string | null }>;
  }
  // kern/zufall.ts
  export type StromName = 'SPIELER' | 'MACRO' | 'REGION' | 'OFFERS' | 'OFFER_TRUTH' | 'EXPOSE' | 'COMPETITION';
  export function strom(seed: string, name: StromName, ...schluessel: (string | number)[]): Zufall;
  ```
- **Schritte:**
  1. Test: `weiter()` über 480 Monate mit Referenzzustand liefert dieselbe Prüfsumme wie vorher (vorhandener
     Golden-Test reicht, darf sich nicht ändern).
  2. `monatsSchritt` ruft registrierte Engines in Schrittreihenfolge auf; heutige Gehalt-/Lebenshaltungslogik wird
     `spieler/engine.ts`. Engines schreiben über `buche`/`melde`, nicht direkt in den Zustand.
  3. `strom()` leitet aus `hashString(seed|name|schluessel)` ab. Bestehende Zufallsaufrufe behalten ihren Ablauf
     (Hash unverändert); neue Engines nutzen nur `strom()`.
  4. Web: `useSpielAuswahl(selektor, gleich?)` auf `useSyncExternalStore` und `useBefehl()` (gibt
     `(befehl) => Ergebnis` zurück, Fehler als Wert statt Exception). Tests mit Testing Library.
  5. Invarianten-Lauf: in Tests nach jedem Monat alle `invarianten` prüfen (Hilfsfunktion `pruefeInvarianten`).
  6. Commit `ZQ: Engine-Vertrag und benannte Zufallsströme (02 §0.3, §1.6)`.
- **Akzeptanz:** Referenzprüfsumme unverändert; neue Engine lässt sich mit einer Zeile in `zeit/pipeline.ts`
  registrieren; Property-Test „gleicher Seed, gleiche Befehle → gleicher Hash“ über 50 zufällige Befehlsfolgen.
- **Immer:** Entscheidung aus ADR 0013 (Z6) hier vorbereiten, nicht einbauen.

### T7 – Kalkulator und Startassistent zerlegen
- **Agent:** general-purpose, model sonnet · **Abhängig von:** T1, T6 · **Parallel mit:** T8
- **Lesen:** `12` §5.2, `apps/web/src/seiten/Kalkulator.tsx`, `Startassistent.tsx`, ADR 0012
- **Dateien:** neu `apps/web/src/seiten/kalkulator/{Kalkulator.tsx,ansicht.ts,ansicht.test.ts,Eingaben.tsx,Ergebnis.tsx,Kalkulator.test.tsx}`,
  analog `seiten/startassistent/`; `router.tsx`
- **Schritte:**
  1. Charakterisierungstest zuerst: Rendertest der heutigen Seite mit Beispielobjekt, wichtige Zahlen per Text
     prüfen (bleibt nach dem Umbau grün).
  2. Rechnen und Texte bauen nach `ansicht.ts` (reine Funktion `kalkulatorAnsicht(eingabe) → Ansicht`), Tabelle mit
     Fällen im Test.
  3. Darstellung in Teilkomponenten ≤ 200 Zeilen, Seite ≤ 120 Zeilen. Optik unverändert (ADR 0012).
  4. `Kalkulator` nimmt optional `vorbelegung?: KalkulatorEingabe` an (für Z6, Spielobjekt).
  5. Die zwei `biome-ignore` aus T2 entfernen.
  6. Commit je Seite: `ZQ: Kalkulator in Ansichtsmodell und Teile zerlegt`, `ZQ: Startassistent zerlegt`.
- **Akzeptanz:** Charakterisierungstests grün, keine Datei > 300 Zeilen, Screenshots vorher/nachher gleich
  (Playwright, T8).

### T8 – E2E, axe und CI-Job
- **Agent:** general-purpose, model sonnet · **Abhängig von:** T1 · **Parallel mit:** T7
- **Lesen:** `03` §6.2 Werkzeuge, §7.2 visuelle Regression, `.github/workflows/pages.yml`
- **Dateien:** neu `apps/web/playwright.config.ts`, `apps/web/e2e/{spiel.spec.ts,rechner.spec.ts,a11y.spec.ts,hilfen.ts}`;
  Root-Skript `e2e`; `pages.yml` (Job `e2e` zwischen `verify` und `deploy`)
- **Schritte:**
  1. Playwright mit `webServer: pnpm --filter @immo/web preview`, Basis `http://localhost:4173/Immo/`, nur Chromium,
     `trace: 'off'`, Bildschirmgrößen Handy und Desktop.
  2. `spiel.spec.ts`: Neues Spiel S1 in ≤ 3 Klicks → Cockpit → 12 × Weiter → Kontostand ändert sich → Reload →
     Spiel noch da. Selektoren nur über Rollen und Namen.
  3. `rechner.spec.ts`: Darlehensrechner 300.000 €, 4,0 %, 2 % → Rate sichtbar; Kalkulator Bundesland wechseln.
  4. `a11y.spec.ts`: jede Route aus `router.tsx` hell und dunkel, `serious`/`critical` = 0. Befunde beheben.
  5. CI: Job `e2e` (installiert keinen Browser, nutzt `npx playwright install chromium --with-deps` nur in
     GitHub Actions), `deploy` braucht `verify` und `e2e`.
  6. Commit `ZQ: E2E-Flüsse, axe je Route, CI-Job`.
- **Akzeptanz:** `pnpm e2e` lokal grün, CI-Lauf grün, axe 0 kritische Befunde.

### T9 – Bündel: Routen lazy, Budget
- **Agent:** general-purpose, model sonnet · **Abhängig von:** T7
- **Lesen:** `04` §8, `apps/web/src/router.tsx`, `apps/web/vite.config.ts`
- **Dateien:** `router.tsx`, neu `.size-limit.json`, Root-Skript `size` in `verify`
- **Schritte:**
  1. Alle Seiten außer Cockpit/Start per `lazyRouteComponent`; Dexie erst beim ersten Speichern/Laden laden
     (`import()` in `spiel/store.ts`-Adapter).
  2. size-limit: Einstieg ≤ 180 KB gzip, jede Route-Chunk ≤ 60 KB gzip. Messwerte in den Bericht.
  3. Commit `ZQ: Routen lazy, size-limit`.
- **Akzeptanz:** Einstieg unter Budget, `pnpm verify` prüft es.

### T10 – Sprint-Abschluss
- **Agent:** Orchestrator (Opus) · nach `sprints/README.md` §3.3. Zusätzlich: CLAUDE.md-Befehlstabelle um `pnpm e2e`,
  `pnpm deps`, `pnpm knip`, `pnpm size` ergänzen; Bericht mit Kennzahlen nach `12` §7 (Vorher/Nachher).

## Demo und Abnahme (für Henrik)

Die App sieht aus wie nach Z5. Prüfen: (1) Fußzeile „ZQ“. (2) Kalkulator und Startassistent verhalten sich wie
vorher. (3) Erste Seite lädt spürbar schneller (Handy). (4) GitHub Actions zeigt die Jobs `verify`, `e2e`, `deploy`
grün. (5) Sprintbericht nennt Abdeckung, Bündelgröße und axe-Ergebnis.

## Nicht dabei

Neue Fachlogik · Umbau von `Posteingang`, `RegionProfil`, `Regionen` (werden zerlegt, sobald ein Sprint sie
ändert: Pfadfinderregel) · PNG-Icons und kursiver Fira-Schnitt (Z8 Politur) · Stryker (erst M-B).

## Risiken

| Risiko | Gegenmaßnahme |
|---|---|
| Biome-Plugins können nicht alle Verbote | Rest bleibt im Skript (T3 Schritt 3) |
| Umbau verändert den Hash | T4/T6 dürfen den Golden-Test nie anpassen; bei Abweichung zurück und Ursache suchen |
| Playwright-Version passt nicht zum Chromium | Version an vorinstalliertes Playwright koppeln oder `executablePath: '/opt/pw-browsers/chromium'` |
