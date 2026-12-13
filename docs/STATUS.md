# STATUS – aktueller Stand (wird am Ende jedes Sprints aktualisiert)

| Feld | Wert |
|---|---|
| Letzter abgeschlossener Sprint | **Z18 Lernen I: Lernpfad-Format und Kapitel K1 bis K3** (`docs/berichte/sprint-Z18.md`, 13.12.2026, Branch `claude/laughing-carson-3mm2ge`; **bereit für Review**, Opus-Abschlussreview offen). Davor: Z17 mit Opus-Review. |
| **Nächster Sprint** | **Z19** laut `docs/plan/11-umsetzung-sprints.md` (Lernen II: historische und gemischte Szenarien, K4 und K5). Zuerst Opus-Review von Z18; offene Punkte in `docs/berichte/sprint-Z18.md` (Mutationstest M-D, UX-Rest aus Z17, Status „Läuft gerade“ in der Lernpfad-Liste). |
| Live-Demo | `https://henrikbch1.github.io/Immo/` (aktiv, deployt von `main` und von `claude/*`; Q13 erledigt, Pages-Lauf auf `claude/*` erfolgreich) |
| Arbeitsbranch | **Stand Z18 auf `claude/laughing-carson-3mm2ge`** (enthält Z17 mit Opus-Review von `claude/youthful-hopper-smxmz3`; noch nicht auf `main`). |
| Offene Vorbedingungen | **Marktdaten:** echte Reihen brauchen Hosts `api.statistiken.bundesbank.de`, `www-genesis.destatis.de` (Freischaltung per Umgebungs-Änderung, Rückfrage nötig). **Q14:** Repo-Sichtbarkeit und Umfang der öffentlichen Daten. **Q12:** Hosts für die Primärprüfung NDS/Bremen (LR-67). Für `pnpm geo:build` braucht eine Sitzung die Cloud-Umgebung „Immo“ (Host `daten.gdz.bkg.bund.de`) |
| Entscheidungen | ADRs `docs/adr/`, `docs/plan/10-ergaenzungen-und-luecken.md`, `docs/plan/08-…`; offene Fragen `docs/RUECKFRAGEN.md`; Werkzeuge und neue Abhängigkeiten ADR 0013 (Stufe 2 mit Entscheidungspunkten, Q16) |
| Umgesetzt-aber-nicht-getestet / Restumfang | **IC-Export für Z3** (`tools/export-spiel.mjs` im Repo `henrikbch1/ic`): echte Zeitreihen und Regelstände fehlen, die Seite „Daten“ zeigt den Leerzustand, die Z3-Abnahme steht aus. Prüfsumme nur in Node + Chromium geprüft (Firefox/WebKit fehlen in der Cloud-Umgebung). Tag `prototyp-v0` nur lokal erstellt (Push von Tags in der Cloud-Umgebung gesperrt) – bei Bedarf selbst auf Commit `959c984` setzen |
| Bekannte Fehler | keine blockierenden. Einstieg 333 KB gzip, gemessen 07.12.2026 (Budget 180 KB; Routen sind lazy, Rest ist ZQ T9: sim-core-Barrel und Start), 0 Biome-Warnungen, `meta.weltHash` ungeprüft (Details `docs/berichte/sprint-Z6.md`) |
