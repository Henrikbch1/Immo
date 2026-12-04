# Sprint ZQ – Qualitätsfundament (04.12.2026), teilweise umgesetzt

Umgesetzt in der Sitzung „Sprint Z6 Umsetzung“ zusammen mit Z6 (Branch `ccr-b9eccca4-o1tbqe`). Ein eigener
Abschluss nach `sprints/README.md` §3.3 fand nicht statt; dieser Bericht wurde im Abschlussreview von Z6 nachgetragen.

## Gebaut

| Aufgabe | Commit | Stand |
|---|---|---|
| T4 Kern in Schichtordner | `3c265ed` | fertig, API unverändert |
| T6 Engine-Vertrag, benannte Zufallsströme, Store-Hooks | `d8a7bd0` | fertig, von Z6 genutzt |
| T7 Kalkulator und Startassistent zerlegen | `e31183e` | Kalkulator zerlegt; `Startassistent.tsx` hat weiter 570 Zeilen |
| T8 E2E, axe und CI-Job | `a4ddf12` | fertig, Playwright und axe laufen in CI |

## Nicht umgesetzt (offen, gehört vor Z7)

| Aufgabe | Was fehlt |
|---|---|
| T1 Testwerkzeuge und Abdeckung | `@vitest/coverage-v8`, `happy-dom`, `jest-dom`, `user-event` fehlen; keine Abdeckungsgrenzen |
| T2 Biome-Regeln verschärfen | Zusatzregeln aus `12` §4 fehlen; `biome check` meldet 8 Warnungen (Tor: 0) |
| T3 Determinismus als Biome-Plugin | `tools/check-sim-core.mjs` ist weiter regex-basiert |
| T5 dependency-cruiser und knip | keine Schicht- und Tote-Exporte-Prüfung |
| T9 Routen lazy, size-limit | nur die Kreis-Karte ist lazy; Einstieg 270 KB gzip (Budget 180 KB, Z5: 237 KB) |

Folge: `pnpm verify` prüft noch nicht alle Tore aus `12` §2 (es fehlen Abdeckung, Schichten, knip, size-limit).

## Abnahme-Checkliste

1. `pnpm e2e` läuft lokal und in CI grün (66 Tests, desktop und handy, axe auf allen Routen).
2. Spiel und Kalkulator verhalten sich wie in Z5 (Umbau ohne Verhaltensänderung).
3. Offene Aufgaben T1, T2, T3, T5, T9 als eigener kurzer Sprint ZQ2 vor Z7 einplanen.
