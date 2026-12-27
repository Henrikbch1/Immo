# Sprintpläne ab ZQ: Aufbau und Orchestrierung

**Stand:** 03.12.2026 · Überblick und Reihenfolge: `../11-umsetzung-sprints.md` · Qualitätsstandard:
`../12-qualitaet.md` · Werkzeuge: ADR 0013.

Je Sprint gibt es eine Datei (`ZQ.md`, `Z06.md` … `Z38.md`, dazu `ZF.md`, `ZD.md`, `ZQ2.md`, `ZW.md`). Jede Aufgabe darin ist so geschrieben, dass sie
**ohne weiteren Kontext** umsetzbar ist: Dateien, Schnittstellen, Tests, Akzeptanz und Commit stehen im
Aufgabenblock. Seit 04.12.2026 setzt eine Sonnet-Sitzung alle Blöcke eines Sprints selbst um; Opus prüft am Ende
in einer eigenen Sitzung (§3). Die Zeile „Agent:“ in älteren Blöcken gilt nur noch für `fach-pruefer` und
`ux-reviewer`; alle anderen Blöcke setzt die Sitzung selbst um.

**Issues:** Ab Z24 gibt es je Sprint ein GitHub-Issue, der Titel beginnt mit dem Kürzel (`Z24: …`). Maßgeblich bleibt die Sprintdatei, das Issue fasst
sie zusammen. Wünscht Henrik einen Pull Request, steht darin `Closes #<Nummer>`, damit der Merge das Issue schließt. Braucht ein Sprint mehrere Pull
Requests, bekommt nur der letzte diese Zeile, die anderen nennen das Issue mit `Teil von #<Nummer>`.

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

## 3. Ablauf (Sonnet setzt um, Opus prüft; Stand 04.12.2026)

Begründung: `docs/berichte/analyse-limit-Z6.md`. Kurz: Ein Opus-Orchestrator mit Sonnet-Agenten hat ZQ und Z6 in
95 Minuten ein 5-Stunden-Limit gekostet, weil jeder Opus-Schritt den ganzen Verlauf neu liest und jeder Agent Plan und
Code erneut einliest.

### 3.1 Umsetzungssitzung (Sonnet, ein Sprint)

1. **Stand holen** (`CLAUDE.md` „Einstieg“), `docs/STATUS.md` und Befunde der letzten Abnahme lesen.
2. **Fix-Runde:** blockierende Befunde zuerst, je ein Commit.
3. **Blöcke als Kette:** T1, T2, … in der Reihenfolge der Abhängigkeiten, alle in dieser Sitzung. Je Block:
   Block lesen, umsetzen, `pnpm verify:kurz`, Commit `Z<nn>: <kurz>`, **push**, eine Zeile in
   `docs/berichte/sprint-Z<nn>.md` unter „Stand“ (Block, Commit, Abweichung). Damit kann jede neue Sitzung
   nahtlos übernehmen.
4. Kein Umsetzungs-Agent, keine parallelen Arbeitskopien. Agenten nur nach `CLAUDE.md` „Modelle und Subagents“.
5. **Notbremse** bei etwa 70 % Limit oder sehr langem Verlauf: laufenden Block committen, „Stand“ im Bericht
   ergänzen (nächster Block, offene Fragen), STATUS, push, stoppen. Die nächste Sitzung beginnt mit dem
   nächsten Block (Start-Prompt `11` §5.1 mit „ab T<n>“).
6. **Sprint-Ende der Umsetzung:** `pnpm verify:kurz`, `pnpm e2e:kurz`, Agent `fach-pruefer` (model sonnet) über
   neue Parameter und Texte, Bericht mit Kennzahlen (`12` §7), STATUS „bereit für Review“, push.

### 3.2 Reviewsitzung (Opus, kurz und frisch)

1. Stand holen, Bericht und `git log --oneline <sprintstart>..HEAD` lesen.
2. Skill `code-review` (medium) über den Sprint-Diff; Befunde beheben oder begründet ablehnen.
3. Bei neuen Screens Agent `ux-reviewer` (model sonnet); `simplify` nur, wenn das Review Doppelungen meldet.
4. `pnpm verify:kurz`, `pnpm e2e:kurz`, Bericht ergänzen, STATUS, `apps/web/src/sprint.ts`, push, Pages-Lauf
   prüfen (`gh api repos/henrikbch1/Immo/actions/runs?branch=<branch>&per_page=1`), nach `main` mergen, wenn
   der Start-Prompt es sagt.

### 3.3 Mehrere Sprints

Jeder Sprint bekommt eine eigene Umsetzungs- und eine eigene Reviewsitzung. Die Übergabe zwischen Sitzungen sind
ausschließlich `docs/STATUS.md` und der Sprintbericht. Wer mag, kann am Ende einer Reviewsitzung die nächste
Umsetzungssitzung mit dem Start-Prompt `11` §5.1 anstoßen lassen (Kette ohne wachsenden Kontext).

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
| Umsetzung | Sonnet (Hauptsitzung) | alle Aufgabenblöcke eines Sprints, als Kette |
| Plan und Review | Opus (eigene Sitzung) oder `/model opusplan` | T0 bei „grob“, Abschlussreview |
| Prüfung | Sonnet (`fach-pruefer`, `ux-reviewer`) | Sprint-Ende |
| Recherche | `rechercheur` | nur IC-Vault und Web, nicht Code oder Plan im Repo |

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
