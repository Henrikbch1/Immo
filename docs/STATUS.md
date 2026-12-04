# STATUS – aktueller Stand (wird am Ende jedes Sprints aktualisiert)

| Feld | Wert |
|---|---|
| Letzter abgeschlossener Sprint | **Z6 Spiel II: Markt, Angebote, Exposé** (`docs/berichte/sprint-Z6.md`, 04.12.2026); **ZQ nur teilweise** (`docs/berichte/sprint-ZQ.md`); davor Z5, Z4, Z3 mit Restumfang IC-Export, Z2, Z1, Z0 |
| **Nächster Sprint** | **ZQ-Rest** (T1 Abdeckung, T2 Biome-Regeln, T3 Determinismus-Plugin, T5 dependency-cruiser und knip, T9 Routen lazy und size-limit aus `docs/plan/sprints/ZQ.md`), danach **Z7 Spiel III** (`docs/plan/sprints/Z07.md`). Neue Arbeitsweise: Sonnet setzt einen Sprint als Kette um, Opus prüft in eigener Sitzung (`docs/plan/sprints/README.md` §3, Start-Prompts `docs/plan/11-umsetzung-sprints.md` §5) |
| Live-Demo | `https://henrikbch1.github.io/Immo/` (aktiv, deployt von `main` und von `claude/*`; Q13 erledigt, Pages-Lauf auf `claude/*` erfolgreich) |
| Arbeitsbranch | Stand Z6 liegt auf `main` (04.12.2026); jede Sitzung arbeitet auf ihrem `claude/*`-Branch und mergt vorher `main` und den neuesten `claude/*`-Branch (CLAUDE.md „Einstieg“) |
| Offene Vorbedingungen | **Marktdaten:** echte Reihen brauchen Hosts `api.statistiken.bundesbank.de`, `www-genesis.destatis.de` (Freischaltung per Umgebungs-Änderung, Rückfrage nötig). **Q14:** Repo-Sichtbarkeit und Umfang der öffentlichen Daten. **Q12:** Hosts für die Primärprüfung NDS/Bremen (LR-67). Für `pnpm geo:build` braucht eine Sitzung die Cloud-Umgebung „Immo“ (Host `daten.gdz.bkg.bund.de`) |
| Entscheidungen | ADRs `docs/adr/`, `docs/plan/10-ergaenzungen-und-luecken.md`, `docs/plan/08-…`; offene Fragen `docs/RUECKFRAGEN.md`; Werkzeuge und neue Abhängigkeiten ADR 0013 (Stufe 2 mit Entscheidungspunkten, Q16) |
| Umgesetzt-aber-nicht-getestet / Restumfang | **IC-Export für Z3** (`tools/export-spiel.mjs` im Repo `henrikbch1/ic`): echte Zeitreihen und Regelstände fehlen, die Seite „Daten“ zeigt den Leerzustand, die Z3-Abnahme steht aus. Prüfsumme nur in Node + Chromium geprüft (Firefox/WebKit fehlen in der Cloud-Umgebung). Tag `prototyp-v0` nur lokal erstellt (Push von Tags in der Cloud-Umgebung gesperrt) – bei Bedarf selbst auf Commit `959c984` setzen |
| Bekannte Fehler | keine blockierenden. Einstieg 223 KB gzip (Budget 180 KB; Routen sind lazy, Rest ist ZQ T9: sim-core-Barrel und Start), 0 Biome-Warnungen, `meta.weltHash` ungeprüft (Details `docs/berichte/sprint-Z6.md`) |
