# Sprint Z18 – Lernen I: Lernpfad-Format und Kapitel K1 bis K3

Status: **bereit für Review** (Umsetzung: Sonnet, 13.12.2026, Branch `claude/laughing-carson-3mm2ge`, Start auf dem Stand
`claude/youthful-hopper-smxmz3` mit Opus-Review Z17).

## Stand (je Block: Commit, Abweichung)
- T0 (`docs(Z18): Plan verfeinert`): Entscheidungen in `docs/plan/sprints/Z18.md` „T0 – Ergebnis“. `knip` und `dependency-cruiser`
  gibt es im Repo nicht; Paketgrenzen sichern `tsc` und `tools/check-sim-core.mjs`.
- T1 (`Z18: Szenario-Format und Start aus Szenario`): `packages/data/src/szenario.ts` (zod, `ladeSzenario`), `sim-core/szenario/{typen,start}.ts`
  (`spielAusSzenario`, `szenarioHash`, `pruefeSzenario`, `SzenarioFehler`), `meta.szenario` optional im Spielstand (kein Schema-Sprung,
  freie Spiele behalten ihren Hash). Abweichung: `seedFix` ist ein 128-Bit-Hex-String statt `number`; `hilfestufe` ist neu im Szenario;
  `HISTORISCH` und `GEMISCHT` liefern `SzenarioFehler` mit Code `AB_Z19`, ebenso anderer Start als Nov. 2026, anderer Rechtsstand,
  Ereignisfilter und -dichte (noch nicht steuerbar).
- T3 Kern (`Z18: Lernziele und Musterlösungsskript im Kern`): `wertung/lernziele.ts` (sieben Bedingungen, `lernzielStand`,
  `kapitelAbgeschlossen`) und `wertung/musterloesung.ts` (zwölf Aktionen, `fuehreMusterAktionAus`, `einheitenLeeren`). Die Musterlösung ist ein
  Skript aus Aktionen, die der Kern gegen den Spielstand auflöst (welches Angebot, welche Miete); Zahlen kommen als Ergebnis des Kerns.
  Abweichung: Replay-Test liegt in `apps/web/src/lernpfad/musterloesung.test.ts` (echte Welt der App), nicht in `sim-core/regression`.
- T2 und T8 (`Z18: Paket content mit Kapitel-Schema, Linter und Kapitel K1 bis K3`): `@immo/content` mit Schema, Linter, Lader,
  `abspielen.ts` (`spieleMusterloesung`, `kapitelSpiel` mit Vorlauf), Kapitel K1 bis K3 und Szenarien `k1` bis `k3`. K3 beginnt mit der
  Wohnung aus K2 (`vorlauf`: K2-Musterlösung läuft vorher, die Wohnung ist leer übergeben), denn ein gekaufter Bestand kommt im Spiel immer
  vermietet; ohne Leerstand gäbe es in K3 nichts zu vermieten. `szenarien/k2.ts` und `szenarioK2` entfallen mit T6.
- T4 (`Z18: Checkpoints im Lernmodus`): `speichern/keyframes.ts` (Checkpoint = Keyframe mit `anlass`, `anlassVorBefehl` für jeden
  unumkehrbaren Befehl, `anlassJahresbeginn`, `mitCheckpoint` mit Obergrenze `lernmodus.checkpoint.max` = 12 DESIGN, `checkpointZurueck`,
  `Rueckblick`), Speicher (`anlass` im Envelope und in `.immosave`, `rueckblicke` im Envelope), Store (`zurueckZuCheckpoint`), Komponente
  `CheckpointListe` in S-03 und im Krisen-Flow (S-43). Abweichungen: kein Befehl `checkpointZurueck` im Log (der Sprung ersetzt den
  Spielstand und nimmt den Befehlslog mit zurück, deshalb gleicher Hash wie damals); Tagebuch und Analyse bleiben als `Rueckblick` neben dem
  Spielstand erhalten; einen Ironman-Modus gibt es noch nicht (nur Hilfestufe 1 bekommt Checkpoints).
- T5, T6, T7 (`Z18: Modell-Progression, Lernpfad-Seite, Musterlösung`): `lernpfad/modellStufe.ts` (Tabelle gegen 03 §3.11, `gruppeVon`, Kennzeichnung
  „pauschal geschätzt, wird in Kapitel Kn erklärt“ mit Link, nur im Lernmodus Hilfestufe 1 im Kapitel-Spiel), `Kennzahl` mit `gruppe`,
  Banner „Neu: …“ (`KapitelBanner`, auch Hinweis „Kapitel geschafft“ mit Weg zum Abschluss), Fortschritt auf dem Gerät (`lernpfad/fortschritt.ts`,
  nicht im Spielstand). Seiten: `/lernpfad`, `/lernpfad/$kapitel` (Start), `/lernpfad/$kapitel/ende`, `/lernpfad/$kapitel/loesung`; die
  Akademie-Route zeigt den Lernpfad. Gesperrte Kapitel sind sichtbar mit Voraussetzung, der Start bleibt trotzdem möglich (Hinweis statt Sperre).
  Musterlösung: Zahlen aus dem Replay im Kern, jede Zahl öffnet die Erklär-Karte; Fading aus früher abgeschlossenen Kapiteln abgeleitet
  (gleiche Aktion: erste Begegnung vorgerechnet, zweite verkürzt, danach eingeklappt), nach dem Abschluss immer alles. Abweichung: Das
  Kapitel-Ende nutzt die Rückblick-Fragen des Kapitels statt des Jahres-Debriefs (S-36), weil ein Kapitel kürzer als ein Jahr ist.
- E2E und Einstieg (`Z18: E2E Lernpfad K1 bis K3`, `Z18: Einstieg über den Lernpfad`): `szenarioK2` entfällt (Test-Helfer `onboarding/k2Start.ts` nutzt
  `kapitelSpiel`), `K2_SEED` und `K2_SZENARIO` bleiben als Kennung für die Coachmarks. Startseite: Karte „Lernpfad“ statt der K2-Karte; die
  Akademie in der Navigation führt in den Lernpfad. `Steuern` zeigt im Kapitel-Spiel den Hinweis „pauschal geschätzt“ mit Link.
- Fachprüfung und UX-Review: siehe unten.

## Prüfung am Sprint-Ende
- `pnpm verify:kurz`: grün, 208 Testdateien, 1810 Tests (Start des Sprints: 198 Dateien, 1729 Tests).
- `pnpm e2e:kurz`: grün, 220 bestanden, 2 übersprungen, 4,9 Minuten (Desktop und Handy). Neu: `e2e/lernpfad.spec.ts` (22 Läufe): Start über Lernpfad
  und Tastatur, K1 bis K3 mit Kapitel-Ende und Musterlösung, Checkpoint vor der Beurkundung und Rücksprung, „pauschal geschätzt“ in K2, Navigation
  nach K3 unverändert, axe (hell und dunkel) für Lernpfad, Kapitel-Start, geplantes Kapitel, Kapitel-Ende, Musterlösung. Der bestehende
  `onboarding.spec.ts` läuft über den Lernpfad.
- Coverage: nicht neu gemessen (Lauf in der Sitzung nicht ausgewertet).
- **`fach-pruefer`** (Sonnet) über K1 bis K3. Befunde „hoch“ und was daraus wurde:
  - `[[Mietkaution]]` war im geprüften Vault-Stand nicht auffindbar. Die Notiz liegt auf dem Branch `claude/epic-dijkstra-4yftbi` des IC-Repos
    (`vault/30-Wissen/Vermietung/Mietkaution.md`, Stand 2026-12, § 551 Abs. 1 und 2 BGB: höchstens drei Nettokaltmieten). Die Höhe ist damit belegt;
    die getrennte Anlage (Abs. 3) ist dort noch „offen“ und im Text jetzt als Spielregel formuliert („Im Spiel liegt sie …“).
  - Der Quellenverweis „Wortlaut im Vault-Backlog“ stimmte nicht. K3 verweist jetzt auf `[[Mieterhoehung]]`, `[[Regionale-Rechtsmatrix]]`,
    `[[Prozess-Mietausfall-bearbeiten]]` und nennt LR-41 und LR-39 offen als Lücke (Höhe der Mietpreisbremse geschätzt, Wortlaut § 556d fehlt).
  - Mittel, behoben: Bindung der Beurkundung als Spielregel, Nutzen-Lasten-Wechsel mit Quelle, Absagen nicht mehr als „Kreditrahmen in Worten“,
    „Grunderwerbsteuer“ statt „Steuer“, Vorvermieter entfernt (unbelegt), Finanzierungsannahmen (hoher Beleihungsanteil, lange Zinsbindung, übliche
    Tilgung) und Gebietsannahme der Mietpreisbremse in `annahmen`, „nehmen wir“ zu „nimmst du“.
  - Bestätigt: alle `annahmen` nennen „unter diesen Annahmen“, keine Musterlösung ist eine Anlageempfehlung, keine Steuer- oder Rechtsberatung,
    Textregeln eingehalten. Offen als Backlog im IC-Repo: Mietkaution (Anlage, Abrechnung), Mietpreisbremse im Wortlaut, Vorvermieterauskunft,
    Beurkundung und Bindung.
- **`ux-reviewer`** (Sonnet), Befunde „hoch“, alle behoben: Fokus verdeckt von Zeit- und Tab-Leiste (`scroll-padding`), Schalter „Alle Schritte“
  nach Abschluss wirkungslos, Zahlen in der Musterlösung zu klein und ohne Einheit (jetzt 44 px, „3 Monate“, „je Monat“, „pro Jahr“, Zeitbezug in
  der Erklär-Karte), Dokumenttitel je Seite (Lernpfad, Kapitel, Abschluss, Musterlösung; Gedankenstrich im Titel entfernt). Mittel behoben:
  Navigation markiert den Lernpfad, Fokus bleibt beim Auslöser der Rückfrage, Rückfrage-Knopf „Laufendes Spiel ersetzen und beginnen“, Status
  „Empfohlen nach der Voraussetzung“ und „Geplant“ statt „Noch gesperrt“ und „Noch leer“, Überschriftenebenen, Brotkrume 44 px, geplantes Kapitel
  mit Titel in der Überschrift, „Objekt(e)“, nummerierte Rückblickfragen, Banner nicht auf der Abschlussseite.

## Offene Punkte und Übergabe
- Kapitelstatus „Läuft gerade“ trotz erreichter Ziele in der Liste (UX-Befund 7): die Liste kennt das Ergebnis des laufenden Spiels noch nicht;
  das Banner und die Abschlussseite zeigen es.
- UX niedrig, nicht umgesetzt: Spielstände zeigen „Modus“ nicht, der Checkpoint-Dialog zeigt kein Vorher und Nachher, `role="note"` ohne Landmark
  (axe moderat), „Werbungskosten −0 €“ auf der Steuerseite, Lernfortschritt auf der Startseite, Entwickler-Sprintangaben in „Bereiche“, die
  Zeile für `MONATE` zeigt in der Erklär-Karte „einmalig“ ohne Einheit.
- Z17-Übertrag nicht erledigt: Mutationstest M-D je Engine (`krise`, `makro`, `projektion/stresstest`) und der UX-Rest (Erklär-Karten Reichweite
  und Dispo, Inline-Doppelklick, Fokus nach „Ablehnen“, Banner-Kurzform auf der Krisenseite, Toast über der Tab-Leiste, Shell-Ziele unter 44 px).
- Der Szenario-Start kennt nur Szenarien ab November 2026 (`AB_Z19`: historische und gemischte Starts, andere Rechtsstände, Ereignisfilter).
- Vault: `Mietkaution` und weitere Notizen liegen im IC-Repo auf `claude/epic-dijkstra-4yftbi`; der Fachprüfer sah einen älteren Checkout.
- Nicht geprüft: hoher Kontrast, Screenreader-Stichprobe, Fenster 600 bis 839 px.
