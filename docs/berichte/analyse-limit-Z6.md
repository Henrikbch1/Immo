# Analyse: Warum ZQ und Z6 das 5-Stunden-Limit aufgebraucht haben (04.12.2026)

Quelle: Verbrauchsdaten der Sitzung „Sprint Z6 Umsetzung“ (Ergebnis-Ereignisse mit `modelUsage` und
`subagent_stats`), Git-Verlauf des Branches `ccr-b9eccca4-o1tbqe`. Kosten sind Listenpreise in USD, wie die Sitzung
sie selbst berechnet; sie dienen hier nur als Maß für den Anteil am Limit.

## 1. Was passiert ist

| Zeit (UTC) | Ereignis |
|---|---|
| 12:55 | Sitzung startet mit „ZQ und Z6“ (Start-Prompt `11` §5.1, Opus als Orchestrator) |
| 12:57 bis 13:05 | vier ZQ-Commits (T4, T6, T7, T8); T1, T2, T3, T5, T9 fehlen |
| 13:13 bis 14:24 | 16 Z6-Commits, 16 Agenten (10 general-purpose, 4 sim-tester, 1 fach-pruefer, 1 mechaniker) |
| 14:25 | Orchestrator startet den Skill `code-review` als Fork |
| 14:26 | „You've hit your 5-hour limit, resets 5:50pm (UTC)“ |

Das Limitfenster lief also von 12:50 bis 17:50. **Verbraucht war es nach rund 95 Minuten**, nicht nach fünf Stunden.
Bericht, STATUS und Review fehlten deshalb.

## 2. Wohin der Verbrauch ging

| Modell | Kosten | Anteil | Cache gelesen | Cache geschrieben (5 min / 1 h) | Ausgabe |
|---|---|---|---|---|---|
| Opus (Orchestrator, Review-Fork) | 22,93 $ | 74 % | 51,4 Mio. | 0,91 Mio. / 0,18 Mio. | 330 000 |
| Sonnet (15 Agenten) | 8,07 $ | 26 % | 26,1 Mio. | 1,10 Mio. / 0 | 271 000 |
| Haiku (Input-Router, mechaniker) | 0,13 $ | 0,4 % | 0 | 0 | 144 000 |

Mit den üblichen Preisverhältnissen (Cache lesen 0,1, Cache schreiben 1,25 bzw. 2, Ausgabe 5 mal Eingabepreis)
teilen sich die Opus-Kosten etwa so auf: **Cache lesen gut 60 %, Ausgabe gut 20 %, Cache schreiben knapp 20 %.**

## 3. Ursachen, nach Gewicht

### 3.1 Der Orchestrator läuft auf Opus und sein Kontext wächst ohne Ende (Hauptursache)

Jeder Aufruf liest den gesamten bisherigen Kontext erneut. Am Ende war der Opus-Kontext rund 180 000 Tokens groß
(so viel wurde nach dem Limit beim Neuaufbau des Caches geschrieben). 51 Mio. gelesene Tokens bei durchschnittlich
gut 100 000 Tokens Kontext heißt: **etwa 400 bis 500 Opus-Aufrufe in 95 Minuten**, einer alle 12 bis 15 Sekunden.

Jeder dieser Aufrufe ist klein (Agent-Meldung lesen, `git log -1 --stat`, `pnpm verify` ausgeben, nächsten Prompt
schreiben), kostet aber den vollen Kontext. Zwei Sprints in einer Sitzung verdoppeln das, weil der ZQ-Kontext
im Z6-Teil bei jedem Aufruf mitgelesen wird. Allein der letzte Abschnitt (T9 und Start des Code-Reviews) las
10,9 Mio. Opus-Tokens.

### 3.2 Opus hat viel selbst geschrieben

330 000 Ausgabe-Tokens sind für einen reinen Verteiler zu viel. 16 Agent-Prompts mit kopierten Aufgabenblöcken
machen etwa 50 000 aus. Der Rest: Zusammenführen paralleler Arbeitskopien (`ac3ba9a`, `e4405ab`), eigene
Korrekturen (`ef32d99`, `e2e577d`) und Nachbesserungsrunden. Opus-Ausgabe ist der teuerste Posten pro Token.

### 3.3 Delegation verdoppelt das Einlesen

Jeder Sonnet-Agent startet leer und liest CLAUDE.md, `12-qualitaet.md`, den Aufgabenblock, Plan-Abschnitte und den
Code, den der Vorgänger gerade geschrieben hat. 1,1 Mio. Tokens Cache-Schreiben bei Sonnet sind rund 70 000 Tokens
Anlauf je Agent. Bei einer Kette, in der jede Aufgabe auf der vorigen aufbaut (T1, T2/T3, T4, T5, T6/T8, T7, T9),
liest jeder Agent fast denselben Code noch einmal. Die Agent-Meldungen landen danach zusätzlich im Opus-Kontext.

### 3.4 Warten auf Agenten und der 5-Minuten-Cache

Deine Vermutung trifft einen echten Effekt, aber nicht den größten. Es gibt kein API-Limit von 5 Minuten; es gibt
den **Prompt-Cache mit 5 Minuten Lebensdauer**. Wartet ein Modell länger als 5 Minuten (etwa auf einen Agenten),
ist sein Cache weg und der ganze Kontext wird beim nächsten Aufruf neu geschrieben, zum 1,25-fachen Eingabepreis
statt 0,1-fach. Opus schrieb 0,91 Mio. Tokens mit 5-Minuten-Lebensdauer, Sonnet 1,1 Mio. Das ist der Anteil
„Cache schreiben“, also knapp 20 % der Opus-Kosten. Spürbar, aber nicht die Hauptursache.

### 3.5 Das Code-Review am Ende

Der Skill `code-review` lief als Fork mit dem vollen Opus-Kontext und las dazu viele Dateien. Er war nicht die
Ursache, aber der Schritt, der das Limit gerissen hat. Im Abschlussreview heute lief das Review in einer frischen
Sitzung mit kleinem Kontext.

### 3.6 Haiku liest Dateien (Input-Router)

Kostet fast nichts (0,13 $) und spart nur wenig: bei einer 240-Zeilen-Datei etwa 3 000 Tokens. Der Schaden ist
die Verwirrung, die du beobachtet hast. Heute im Review konnte man das direkt sehen:

- Statt `Z06.md` kam eine Zusammenfassung, die nach der aktuellen Frage (Limit-Analyse) gefärbt war („Nothing in
  the file mentions Haiku …“). Die eigentlichen Aufgabenblöcke fehlten.
- Quellcode über 100 Zeilen kommt nur als Notiz zurück. Für ein Review muss man ihn dann in Stücken unter
  100 Zeilen lesen, also mit mehr Aufrufen. Bei Opus kostet jeder zusätzliche Aufruf den vollen Kontext.
- Ein Agent, der Notizen statt Code sieht, schreibt eher an der falschen Stelle oder liest doppelt nach.

Die Ersparnis beim Haiku-Lesen ist also kleiner als die Zusatzaufrufe, die es auslöst.

### 3.7 Kein Notbremse-Satz im Start-Prompt

Der Start-Prompt `11` §5.1 (mehrere Sprints) hat, anders als §5.2, keine Regel „bei etwa 80 % Limit stoppen,
Notfall-Bericht, pushen“. Deshalb blieb Z6 ohne Bericht und STATUS liegen und ZQ wurde nicht vollständig.

## 4. Vorschläge

Nach Wirkung geordnet. Die Punkte 1 bis 4 bringen das meiste.

1. **Ein Sprint je Sitzung.** Kein „ZQ und Z6 bis Z10“ mehr. Jede Sitzung startet mit kleinem Kontext; STATUS
   und Bericht sind die Übergabe. Start-Prompt §5.2 wird Standard, §5.1 entfällt.
2. **Hauptsitzung auf Sonnet, nicht auf Opus.** Sonnet setzt die Aufgabenblöcke direkt selbst um, in der
   Reihenfolge des Plans, ohne Agenten. Der Code, den T1 geschrieben hat, liegt für T2 schon im Kontext; kein Agent
   liest ihn noch einmal. Opus nur für zwei kurze, eigene Sitzungen: T0 (Plan verfeinern bei „grob“) und
   Abschlussreview mit Code-Review. Das ersetzt die CLAUDE.md-Regel „Umsetzung über ~20 Zeilen an Sonnet-Agenten“.
3. **Agenten nur noch für echte Nebenarbeit**, die den Hauptkontext klein hält und unabhängig ist:
   `fach-pruefer` und `ux-reviewer` am Sprint-Ende, große Recherchen im Vault. Nie für Aufgaben einer Kette.
   Keine parallelen Arbeitskopien (`isolation: worktree`), deren Zusammenführung teuer ist.
4. **Input-Router abschalten oder auf Tool-Ausgaben beschränken.** Für Quellcode, Plan- und Sprintdateien immer
   den Originaltext. Sinnvoll bleibt er nur für sehr große Ausgaben (Sitzungsprotokolle, lange Testlogs über etwa
   20 000 Tokens). Das ist eine Einstellung im Mod, nicht im Repo. Der Agent `rechercheur` (Haiku) ebenso nur für
   Web- und Vault-Recherche, nicht für Code und Plan im Repo.
5. **Notbremse in jeden Start-Prompt:** „Bei etwa 70 % Limit: aktuellen Block committen, Notfall-Bericht in
   `docs/berichte/`, STATUS aktualisieren, pushen, stoppen.“
6. **Ausgaben kurz halten:** `pnpm verify 2>&1 | tail -15`, Tests mit `--reporter=dot`, kein `git diff` in den
   Hauptkontext. Jede Zeile davon wird bei jedem späteren Aufruf erneut gelesen.
7. **Review in eigener Sitzung:** Code-Review (medium) und Bericht als eigene kurze Opus-Sitzung nach dem Push,
   so wie heute. `simplify` nur, wenn das Review Doppelungen meldet.
8. **ZQ-Rest als eigener kleiner Sprint ZQ2 vor Z7** (Abdeckung, Biome-Regeln, knip, dependency-cruiser,
   size-limit). Ohne diese Tore merkt `pnpm verify` nicht, dass der Einstieg bereits 270 KB statt 180 KB hat.

## 5. Grobe Erwartung

Mit Punkt 1 und 2 läuft Z6 in einer Sonnet-Sitzung mit einem Kontext, der von etwa 30 000 auf 150 000 Tokens
wächst, und ohne doppelte Agent-Anläufe. Grob geschätzt sinkt der Verbrauch je Sprint auf ein Drittel bis ein
Viertel; ein Sprint wie Z6 sollte damit deutlich unter einem 5-Stunden-Fenster bleiben. Das ist eine Schätzung,
die der nächste Sprint mit denselben Kennzahlen (Tabelle in Abschnitt 2) prüfen sollte.
