# STATUS – aktueller Stand (wird am Ende jedes Sprints aktualisiert)

| Feld | Wert |
|---|---|
| Letzter abgeschlossener Sprint | **Z5 Spiel I mit Design-Durchgang (ADR 0012)** (`docs/berichte/sprint-Z5.md`); davor Z4, Z3 mit Restumfang IC-Export (`docs/berichte/sprint-Z3.md`), Z2, Z1, Z0 |
| **Nächster Sprint** | **ZQ Qualitätsfundament** (`docs/plan/sprints/ZQ.md`), danach **Z6 Spiel II** (`docs/plan/sprints/Z06.md`). Ab ZQ: Opus orchestriert, Sonnet setzt um; Start-Prompt `docs/plan/11-umsetzung-sprints.md` §5.1; Qualitätsstandard `docs/plan/12-qualitaet.md` |
| Live-Demo | `https://henrikbch1.github.io/Immo/` (aktiv, deployt von `main` und von `claude/*`; Q13 erledigt, Pages-Lauf auf `claude/*` erfolgreich) |
| Arbeitsbranch | Stand Z5 plus Planüberarbeitung liegt auf `main` (03.12.2026); jede Sitzung arbeitet auf ihrem `claude/*`-Branch und mergt vorher `main` und den neuesten `claude/*`-Branch (CLAUDE.md „Einstieg“) |
| Offene Vorbedingungen | **Q14:** Repo-Sichtbarkeit und Umfang der öffentlichen Daten. **Q12:** Hosts für die Primärprüfung NDS/Bremen (LR-67). Für `pnpm geo:build` braucht eine Sitzung die Cloud-Umgebung „Immo“ (Host `daten.gdz.bkg.bund.de`) |
| Entscheidungen | ADRs `docs/adr/`, `docs/plan/10-ergaenzungen-und-luecken.md`, `docs/plan/08-…`; offene Fragen `docs/RUECKFRAGEN.md`; Werkzeuge und neue Abhängigkeiten ADR 0013 (Stufe 2 mit Entscheidungspunkten, Q16) |
| Umgesetzt-aber-nicht-getestet / Restumfang | **IC-Export für Z3** (`tools/export-spiel.mjs` im Repo `henrikbch1/ic`): echte Zeitreihen und Regelstände fehlen, die Seite „Daten“ zeigt den Leerzustand, die Z3-Abnahme steht aus. Prüfsumme nur in Node + Chromium geprüft (Firefox/WebKit fehlen in der Cloud-Umgebung). Tag `prototyp-v0` nur lokal erstellt (Push von Tags in der Cloud-Umgebung gesperrt) – bei Bedarf selbst auf Commit `959c984` setzen |
| Bekannte Fehler | keine blockierenden (Details in `docs/berichte/sprint-Z5.md`: Bündelgröße 237 KB gzip, alte PNG-Icons, kein axe-Lauf) |
