# 12 – Codequalität: Standard, Tore, Muster

**Stand:** 03.12.2026 · gilt ab Sprint ZQ für jeden Commit. Ergänzt `04-technik-architektur.md` §6 und
`03-ux-ui.md` §7. Werkzeuge und neue Abhängigkeiten: ADR 0013.

## 1. Ausgangslage (Erhebung 03.12.2026, nach Z5)

| Bereich | Befund | Bewertung |
|---|---|---|
| TypeScript | `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax` | sehr gut, beibehalten |
| Rechenkern | Golden-, Property- und Determinismus-Tests, Cent/Basispunkte, Lint-Verbote | gut |
| Kern-Struktur | `packages/sim-core/src` flach (16 Dateien), geplant waren Schichten und Engines (`02` §0.2/§0.3); Schichtregel nicht geprüft | Schuld, wächst ab Z6 stark |
| Oberfläche | keine Komponententests, keine E2E-Tests im Repo, kein axe-Lauf | größte Lücke |
| Komponentengröße | `Kalkulator.tsx` 653, `Startassistent.tsx` 569, `Posteingang.tsx` 432, `RegionProfil.tsx` 417, `Regionen.tsx` 406 Zeilen | zu groß, Logik und Darstellung gemischt |
| Lint | Biome nur `recommended`; Determinismus-Prüfung per Regex (`tools/check-sim-core.mjs`) | zu weich |
| Abdeckung | keine Schwellen | fehlt |
| Bündel | 237 KB gzip, nur `/regionen` lazy | über Budget (`04` §8) |
| CI | ein Job (`pnpm verify`) vor dem Deploy | reicht für Z0 bis Z5, nicht für P3 |

## 2. Qualitätstore (müssen grün sein, sonst kein Push)

`pnpm verify` wird in ZQ erweitert und prüft dann alles unten Genannte. Ein Tor wird nie abgeschaltet, um grün zu
werden; Ausnahmen nur mit Kommentar `// begründet: …` und Eintrag im Sprintbericht.

| Tor | Werkzeug | Grenze |
|---|---|---|
| Format und Lint | Biome 2.6 mit Zusatzregeln (§4) | 0 Fehler, 0 Warnungen |
| Determinismus `sim-core` | `tools/check-sim-core.mjs` (AST-basiert ab ZQ) | 0 Befunde |
| Schichten | dependency-cruiser (`.dependency-cruiser.cjs`) | 0 Verstöße gegen `02` §0.3 und Paketgrenzen |
| Tote Exporte, ungenutzte Pakete | knip | 0 Befunde |
| Typen | `tsc` je Paket | 0 Fehler |
| Einheit, Property, Golden | Vitest | alle grün |
| Abdeckung | Vitest v8 | `sim-core` Zeilen 90 %, Zweige 85 %; `data`, `geo`, `storage` 85 %/80 %; `apps/web` 60 %/50 % ab ZQ, +5 Punkte je Meilenstein bis 75 % |
| Komponenten | Testing Library + happy-dom | jede Seite mindestens ein Rendertest plus Tests der Ansichtsmodelle |
| Ende-zu-Ende | Playwright (Chromium) | Demo-Fluss jedes Sprints als E2E-Test, läuft in CI |
| Barrierefreiheit | `@axe-core/playwright` | 0 Befunde `serious`/`critical` auf allen Routen |
| Bündel | size-limit | Startroute ≤ 180 KB gzip, jede Route ≤ 60 KB zusätzlich |
| Determinismus-Hash | `referenzPruefsumme` (Golden) | unverändert, außer mit begründetem Commit |

## 3. Definition of Done für Code (zusätzlich zur Screen-DoD aus `03` §7.1)

1. **Test zuerst.** Für jede Formel und jeden Zustandsübergang steht der Test vor dem Code (rot, dann grün).
2. **Fachwerte nur über die Parameter-Registry** mit Status, Quelle, Stand (ADR 0009). Kein Literal im Code.
3. **Erklärung.** Jede neue Kennzahl hat einen `explain()`-Pfad und einen Test dafür.
4. **Invarianten.** Jede neue Engine meldet ihre Invarianten (`02` §3) und hat einen Property-Test dazu.
5. **Grenzen validieren.** Daten von außen (Datenpaket, Import, IndexedDB, URL-Suchparameter) laufen durch ein
   zod-Schema. Danach keine `as`-Casts mehr; `as` nur in Tests oder mit `// begründet:`.
6. **Größe.** Datei ≤ 300 Zeilen (Datentabellen ausgenommen), Funktion ≤ 60 Zeilen, kognitive Komplexität ≤ 15.
7. **Keine Logik in Seiten.** Seiten verdrahten nur (§5). Rechnen, Filtern, Sortieren, Texte bauen gehört in
   getestete reine Funktionen.
8. **Benennung.** Fachbegriffe deutsch wie im Plan (`Angebot`, `Expose`, `Darlehen`), technische Begriffe dürfen
   englisch bleiben (`store`, `hook`). Ein Begriff, eine Schreibweise im ganzen Repo.
9. **Kommentare** erklären das Warum und verweisen auf den Plan (`// 02 §2.3: Schönung nur im Exposé`).
10. **Commit** klein, ein Gedanke, Nachricht `Z<nn>: <was>`; jeder Commit baut und testet grün.

## 4. Biome-Zusatzregeln (ZQ)

`complexity/noExcessiveCognitiveComplexity` (max 15), `style/noNonNullAssertion` (Fehler),
`suspicious/noExplicitAny` (Fehler), `style/useBlockStatements`, `correctness/noUnusedVariables`,
`correctness/noUnusedImports`, `a11y` komplett als Fehler, `nursery/noFloatingPromises` falls in 2.6 verfügbar.
Für `packages/sim-core` zusätzlich `style/noParameterAssign` und `suspicious/noAssignInExpressions`.

## 5. Muster (verbindlich ab ZQ)

### 5.1 Rechenkern: Engines nach Vertrag

`packages/sim-core/src` folgt ab ZQ der Schichtung aus `02` §0.3 mit deutschen Ordnernamen:

| Plan (`02` §0.2) | Ordner | Schicht | Inhalt heute |
|---|---|---|---|
| `kernel/` | `kern/` | L0 | `geld`, `detmath`, `kalender`, `zufall`, `pruefsumme` |
| `params/` | `parameter/` | L1 | `parameter.ts` (aufgeteilt je Bereich) |
| `world/` | `welt/` | L1 | ab Z6 |
| `ledger/` | `buch/` | L2 | `konto.ts`, Buchungen aus `spielstand.ts` |
| `macro/`, `region/`, `rules/` | `makro/`, `region/`, `regeln/` | L2 | ab Z6 |
| `calc/`, `valuation/` | `kalkulation/`, `bewertung/` | L3 | `kalkulation`, `kennzahl`, `darlehen` |
| `offers/`, `acquisition/`, `bank/`, `player/`, `lease/` … | `angebote/`, `akquise/`, `bank/`, `spieler/`, `vermietung/` … | L4 | `startprofile` (→ `spieler/`) |
| `events/`, `crisis/`, `scoring/` | `ereignisse/`, `krise/`, `wertung/` | L5 | ab Z11 |
| `time/`, `commands/` | `zeit/`, `befehle/` | L6 | `monat`, `befehle`, `neuesSpiel` |
| `projection/`, `save/`, `index.ts` | `projektion/`, `speichern/`, `index.ts` | L7 | `spielstand`, `referenz` |

Jede Engine ab Schicht L4 hat dieselbe Form:

```text
<engine>/
  typen.ts        Zustandsausschnitt und Befehlsdaten der Engine
  parameter.ts    Parameter mit Status/Quelle/Stand
  logik.ts        reine Funktionen (die eigentliche Fachlogik)
  engine.ts       Engine-Objekt nach 02 §0.3: schritte, befehle, reaktionen, invarianten
  select.ts       lesende Selektoren für andere Engines und die Oberfläche
  *.test.ts       Golden, Property, Invarianten
```

Andere Engines lesen nur über `select.ts`. Geld bewegt nur das Hauptbuch (`buch/`). Zufall nur über benannte
Ströme (`02` §1.6: `kern/zufall.ts` mit `strom(seed, name, monat, schluessel)`).

### 5.2 Oberfläche: Seite → Ansichtsmodell → Komponenten

```text
apps/web/src/
  seiten/<bereich>/<Seite>.tsx           ≤ 120 Zeilen: Route, Store-Auswahl, Layout, Aktionen verdrahten
  seiten/<bereich>/ansicht.ts            reine Funktion (Spielstand, Daten) → Ansichtsmodell; Vitest
  seiten/<bereich>/<Teil>.tsx            darstellende Komponenten, Props rein, ≤ 200 Zeilen
  seiten/<bereich>/<Seite>.test.tsx      Rendertest mit Testing Library
  komponenten/                           geteilte Bausteine (Erklär-Karte, Zahlenfeld, Dialog …)
  spiel/                                 Store, Befehls-Hooks (`useSpielAuswahl`, `useBefehl`)
```

- Store-Zugriff nur über `useSpielAuswahl(selektor)`; kein Durchreichen des ganzen Spielstands.
- Aktionen laufen als Befehle (`02` §1.4) über `useBefehl`; vor teuren Aktionen `preview` und Entscheidungsdialog.
- URL-Zustand (Filter, Sortierung, ausgewähltes Angebot) als typisierte Suchparameter der Route (`validateSearch`
  mit zod), damit Deep-Links und Zurück-Taste stimmen.
- Texte der Oberfläche in `texte/` oder `<bereich>/texte.ts`, nie inline in Logik.

### 5.3 Tests nach Ebene

| Ebene | Was | Wo |
|---|---|---|
| Kern | Golden (Zahlen aus Plan/Recherche), Property (Invarianten), Determinismus | `packages/sim-core/src/**` |
| Ansichtsmodell | Ein- und Ausgabe als Tabelle, Randfälle (leer, ein Eintrag, viele) | `apps/web/src/**/ansicht.test.ts` |
| Komponente | Rendert, Rollen und Namen stimmen, Tastatur, Leerzustand | `*.test.tsx` |
| Fluss | Demo-Weg des Sprints, Speichern und Neuladen | `apps/web/e2e/*.spec.ts` |
| Barrierefreiheit | axe je Route, hell und dunkel | `apps/web/e2e/a11y.spec.ts` |

## 6. Prüfrituale

- **Je Aufgabe:** Agent liefert grünen `pnpm verify` und eine Rückmeldung (Format in `sprints/README.md` §3).
- **Je Sprint:** Skill `code-review` (Stufe medium) über den Sprint-Diff, danach Skill `simplify`; Agent
  `fach-pruefer` für jeden neuen Parameter; Agent `ux-reviewer` für neue Screens; Abschlussprüfung durch Opus
  (liest Diff-Statistik, Berichte, Testzahlen; nicht den ganzen Code).
- **Je Meilenstein (M-B, M-C, M-D, M-E):** Mutationstest des Kerns mit Stryker (ADR 0013, nur lokal/manuell),
  Abdeckungsschwelle Web +5 Punkte, Usability-Test.

## 7. Kennzahlen im Sprintbericht

Jeder Sprintbericht nennt: Testanzahl je Paket, Abdeckung je Paket, Bündelgröße je Route, axe-Befunde, größte
Datei, Anzahl `begründet:`-Ausnahmen. So wird sichtbar, ob die Qualität steigt oder sinkt.
