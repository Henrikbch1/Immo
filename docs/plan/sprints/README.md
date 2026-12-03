# Sprintpläne ab ZQ: Aufbau und Orchestrierung

**Stand:** 03.12.2026 · Überblick und Reihenfolge: `../11-umsetzung-sprints.md` · Qualitätsstandard:
`../12-qualitaet.md` · Werkzeuge: ADR 0013.

Je Sprint gibt es eine Datei (`ZQ.md`, `Z06.md` … `Z21.md`). Jede Aufgabe darin ist so geschrieben, dass ein
Sonnet-Agent sie **ohne weiteren Kontext** umsetzen kann: Dateien, Schnittstellen, Tests, Akzeptanz und Commit
stehen im Aufgabenblock. Der Orchestrator (Opus) liest den Plan, verteilt die Aufgaben, prüft und schließt ab.

## 1. Aufbau einer Sprintdatei

1. **Kopf:** Ziel (ein Satz), Architektur (2 bis 4 Sätze), Vorbedingungen, neue Abhängigkeiten, Detailgrad.
2. **Lesen:** genaue Plan-Abschnitte mit Zeilenbereich oder Überschrift. Nichts darüber hinaus.
3. **Dateikarte:** neue und geänderte Dateien.
4. **Aufgaben T1 … Tn** im Format §2, in Ausführungsreihenfolge, mit Abhängigkeiten.
5. **Sprint-Abschluss:** Qualitätstor, Prüfrituale, Bericht.
6. **Demo und Abnahme-Checkliste** für Henrik (10 Minuten).
7. **Nicht dabei** und **Risiken/Rückfragen**.

**Detailgrad:** `fein` heißt: Schnittstellen und Testfälle stehen fest, direkt umsetzbar. `grob` heißt: Aufgaben,
Dateien und Akzeptanz stehen fest, Schnittstellen nur skizziert. Bei `grob` verfeinert der Orchestrator zuerst
(Aufgabe T0, höchstens 30 Minuten) die Aufgabenblöcke gegen den dann aktuellen Code und committet die verfeinerte
Datei (`docs(Z<nn>): Plan verfeinert`), bevor Agents starten.

## 2. Format eines Aufgabenblocks

```markdown
### T3 – Angebotsgenerator: Wahrheit und Exposé
- **Agent:** general-purpose, model sonnet  ·  **Abhängig von:** T1, T2  ·  **Parallel mit:** T5
- **Lesen:** 02 §2.3 (Zeilen 787–836), 09 §7
- **Dateien:** neu `packages/sim-core/src/angebote/logik.ts`, `…/logik.test.ts`; ändern `…/index.ts`
- **Schnittstelle:** (TypeScript-Signaturen)
- **Schritte:**
  1. Test schreiben: … (konkrete Fälle) → `pnpm --filter @immo/sim-core test` muss rot sein
  2. Umsetzen …
  3. `pnpm verify` grün
  4. Commit `Z06: …`
- **Akzeptanz:** prüfbare Sätze („gleicher Seed → gleiche 20 Angebote“, „INV-09 als Property-Test“)
- **Verbote:** keine Fachwerte als Literal, kein `Math.random`, `legacy/` nicht ändern
```

Regeln für Blöcke: höchstens etwa 300 geänderte Zeilen und ein Commit je Block (bei Bedarf zwei). Jeder Block
endet grün. Fachwerte stehen nie im Block selbst, sondern als Parameter-ID mit Verweis auf die Plan-Tabelle.

## 3. Orchestrierung (Opus führt, Sonnet setzt um)

### 3.1 Ablauf je Sprint

1. **Stand holen:** `git fetch origin`, neuesten `claude/*`-Branch und `main` in den Sitzungsbranch mergen
   (`CLAUDE.md` „Einstieg“). `docs/STATUS.md` und Befunde aus der letzten Abnahme lesen.
2. **Fix-Runde:** Blockierende Befunde aus Henriks Abnahme zuerst, als eigene kleine Aufgaben.
3. **T0 (nur bei `grob`):** Plan verfeinern, committen.
4. **Aufgaben verteilen:** Je Aufgabe ein Agent mit `model: "sonnet"` (Ausnahmen stehen im Block). Prompt = Text
   des Aufgabenblocks plus die Kopfzeile „Repo /home/user/Immo, Branch <name>, CLAUDE.md und
   docs/plan/12-qualitaet.md gelten. Rückmeldung im Format sprints/README.md §3.4“. Höchstens zwei Agents
   gleichzeitig und nur bei Blöcken mit „Parallel mit“ und getrennten Dateien.
5. **Nach jeder Aufgabe:** Orchestrator prüft `git log -1 --stat`, liest die Rückmeldung, lässt bei Bedarf
   nachbessern (gleicher Agent per SendMessage). Er liest keinen Code vollständig, nur gezielt.
6. **Sprint-Abschluss** (§3.3), dann Push. Der Push auf `claude/*` deployt die Demo nach GitHub Pages.
7. **Nächster Sprint** erst, wenn der Pages-Lauf grün ist.

### 3.2 Mehrere Sprints in einer Sitzung

- Reihenfolge strikt nach Nummer; ein Sprint beginnt erst nach Push und grünem Pages-Lauf des vorigen.
- Nach jedem Sprint ist `docs/STATUS.md` aktuell, damit eine neue Sitzung jederzeit übernehmen kann.
- Wird das Kontextfenster knapp: Sprint abschließen (Bericht, Push), dann in der Antwort sagen, bei welchem Sprint
  eine neue Sitzung weitermacht. Nie einen halben Sprint ohne Notfall-Bericht liegen lassen.
- Am Ende der Sitzung: Liste der fertigen Sprints, je Sprint die Abnahme-Checkliste, Link
  `https://henrikbch1.github.io/Immo/` und der Hinweis, welcher Commit dort läuft (Fußzeile).
- Nach `main` wird nur gemergt, wenn der Start-Prompt es sagt.

### 3.3 Sprint-Abschluss (Pflicht)

1. `pnpm verify` grün (enthält ab ZQ Lint, Schichten, knip, Typen, Tests mit Abdeckung, Build, size-limit).
2. `pnpm e2e` grün (Playwright inkl. axe), neuer Demo-Fluss als Test vorhanden.
3. Skill `code-review` (medium) über `git diff <sprintstart>..HEAD`; Befunde beheben oder begründet ablehnen.
4. Skill `simplify` über denselben Diff.
5. Agent `fach-pruefer` (model sonnet) über neue Parameter und Texte; Agent `ux-reviewer` (model sonnet) über
   neue Screens. Befunde der Stufe „hoch“ beheben.
6. `docs/berichte/sprint-Z<nn>.md` mit Kennzahlen nach `12` §7; `docs/STATUS.md`; `apps/web/src/sprint.ts`.
7. Push, Pages-Lauf abwarten (`gh api repos/henrikbch1/Immo/actions/runs?branch=<branch>&per_page=1`).

### 3.4 Rückmeldung eines Agents (höchstens 15 Zeilen)

```text
Aufgabe: T<n> <Titel>  ·  Status: fertig | teilweise | blockiert
Commit: <hash> <Nachricht>
Dateien: <Liste>
Tests: <neu/gesamt im Paket>, pnpm verify: grün/rot (<Grund>)
Abweichung vom Plan: <keine | was und warum>
Offen/Fragen: <keine | Liste>
```

## 4. Modelle

| Rolle | Modell | Wann |
|---|---|---|
| Orchestrator | Opus | Planverfeinerung (T0), Verteilung, Abnahme, Architekturfragen |
| Umsetzung | Sonnet (`general-purpose`, `sim-tester`, `daten-kurator`) | alle Aufgabenblöcke |
| Mechanik | Haiku (`mechaniker`) | Umbenennen, Verschieben, Importe nachziehen |
| Recherche | Haiku (`rechercheur`) | Fragen an Plan, Vault, Web |
| Prüfung | Sonnet (`fach-pruefer`, `ux-reviewer`) | Sprint-Abschluss |

## 5. Festlegungen bei Widersprüchen im Plan (03.12.2026)

Beim Schreiben der Sprintpläne fielen Widersprüche zwischen `02`, `03`, `04` und den ADRs auf. Bis eine ADR oder
Henrik anders entscheidet, gilt:

| Thema | Festlegung | Wo umgesetzt |
|---|---|---|
| Routen im Spiel | Spielseiten unter `/spiel/$spielId/…` (wie Z5 und `03` §1.3); Rechner unter `/rechner/…` | Z6 ff. |
| Pipeline-Schritte | `SchrittId` kennt A- und B-Schritte (`02` §1.5) | ZQ T6 |
| Keyframes und Befehlslog | Keyframe jährlich zum Jahreswechsel (`02` §1.10, `04` §4) plus Autosave je Monat; Befehlslog seit dem letzten Keyframe. ADR 0005 wird in Z8 angepasst | Z8 |
| Bearbeitungsdauer der Bank | eine Quelle: `bank.bearbeitung.monate` (`02` §2.6); `acq.dauer.bank` verweist darauf | Z7 |
| Kauf-Review S-42 | Grundgerüst in Z8 (Demo M-B), vollständig in P6 (Z20) | Z8, Z20 |
| Formulare | TanStack Form + zod (`08` O2) | Z7 |
| Kaufnebenkosten-Fälligkeit | wie `02`: bei Beurkundung, Parameter in Z7, Rückfrage Q18 | Z7 |
| Golden-Test Steuer | T11 (Steuerstufe aus `02` §4.2) ist Maßstab | Z12 |
| Krisenstufen | Kern nach `02` §2.17 (fünf Stufen GRUEN bis SCHWARZ); O-08 bildet seine Darstellung darauf ab | Z17 |
| Szenario-Kürzel | Nummerierung aus `01` gilt (H2 Niedrigzins, H4 Zinswende); das Beispiel in `02` §2.1 ist als H4 zu lesen | Z19 |
| Lernpfad K1–K5 | K1–K3 in Z18, K4–K5 in Z19, damit `06` P6 mit M-E erfüllt ist | Z18, Z19 |
| Web-Abdeckung | Zeilen höchstens 75 % (erreicht mit M-D); M-E hebt stattdessen Zweige um 5 Punkte | Z17, Z21 |
| Übersetzung | keine i18n-Bibliothek (ADR 0013 ist jünger als der Paraglide-Hinweis in `04`) | Z18 ff. |
| Design-Durchgang | eigener Folgesprint ZD nach Z21 (Abschnitt „Danach“ in `Z21.md`) | ZD |
| Fachliche Abweichungen (Anschlussfenster, Standardfolge bei Nichtwahl, Notverkauf-Abschlag) | T0 des Sprints entscheidet mit Agent `fach-pruefer` gegen den IC-Vault, Ergebnis in `02` nachtragen | Z15, Z16, Z17 |
