# Sprint Z18 – Lernen I: Lernpfad-Format und Kapitel K1 bis K3

Status: **in Arbeit** (Umsetzung: Sonnet, 13.12.2026, Branch `claude/laughing-carson-3mm2ge`, Start auf dem Stand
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
