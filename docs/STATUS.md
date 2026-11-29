# STATUS – aktueller Stand (wird am Ende jedes Sprints aktualisiert)

| Feld | Wert |
|---|---|
| Letzter abgeschlossener Sprint | **Z4 Regionen-Explorer, Geodaten, Mietrecht NDS/NRW/HB** (`docs/berichte/sprint-Z4.md`); davor Z3 mit Restumfang IC-Export (`docs/berichte/sprint-Z3.md`), Z2, Z1, Z0 |
| **Nächster Sprint** | **Z5 Spiel I (Zustand, Start, Zeit, Cockpit, Post)** (`docs/plan/11-umsetzung-sprints.md`) |
| Live-Demo | `https://henrikbch1.github.io/Immo/` (aktiv, deployt von `main` und von `claude/*`; Q13 erledigt, Pages-Lauf auf `claude/*` erfolgreich) |
| Arbeitsbranch | `claude/charming-sagan-f0t0du` (Z3 liegt auf `main`, Z4 noch nicht auf `main`); vorher neuesten `claude/*`-Branch hineinmergen (CLAUDE.md „Einstieg“) |
| Offene Vorbedingungen | **Q14:** Repo-Sichtbarkeit und Umfang der öffentlichen Daten. **Q12:** Hosts für die Primärprüfung NDS/Bremen (LR-67). Für `pnpm geo:build` braucht eine Sitzung die Cloud-Umgebung „Immo“ (Host `daten.gdz.bkg.bund.de`) |
| Entscheidungen | ADRs `docs/adr/`, `docs/plan/10-ergaenzungen-und-luecken.md`, `docs/plan/08-…`; offene Fragen `docs/RUECKFRAGEN.md` |
| Umgesetzt-aber-nicht-getestet / Restumfang | **IC-Export für Z3** (`tools/export-spiel.mjs` im Repo `henrikbch1/ic`): echte Zeitreihen und Regelstände fehlen, die Seite „Daten“ zeigt den Leerzustand, die Z3-Abnahme steht aus. Prüfsumme nur in Node + Chromium geprüft (Firefox/WebKit fehlen in der Cloud-Umgebung). Tag `prototyp-v0` nur lokal erstellt (Push von Tags in der Cloud-Umgebung gesperrt) – bei Bedarf selbst auf Commit `959c984` setzen |
| Bekannte Fehler | keine blockierenden (Details in `docs/berichte/sprint-Z4.md`) |
