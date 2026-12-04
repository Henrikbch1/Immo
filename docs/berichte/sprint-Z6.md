# Sprint Z6 – Spiel II: Markt, Angebote, Exposé (04.12.2026)

Umgesetzt in der Sitzung „Sprint Z6 Umsetzung“ (Branch `ccr-b9eccca4-o1tbqe`, Commits `7f80a28` bis `d09ab97`).
Die Sitzung erreichte beim Code-Review das 5-Stunden-Limit; Abschluss nach `sprints/README.md` §3.3 (Review,
Bericht, STATUS) im Abschlussreview am selben Tag (Branch `claude/loving-franklin-t6vqq1`). Analyse dazu:
`docs/berichte/analyse-limit-Z6.md`.

## Gebaut

| Aufgabe | Commit(s) | Ergebnis |
|---|---|---|
| T1 Welt, Schema 2, Migration v1→v2 | `7f80a28`, `edd710b` | `Welt` mit Hash, Spielstand Schema 2, `migriere()`; Engine-Kontext kennt die Welt, Änderungen über `aendere` (immer) |
| T2 Makro Nov. 2026, AR(1)-Pfad | `7848815` | Startzustand und Pfad nur aus Seed (INV-18 als Test) |
| T3 Regionalmarkt v1 | `115976f`, `ac3ba9a`, `ef32d99` | Indizes ganzzahlig (Basis 10 000), Welt-Schätzwerte je Lageklasse |
| T4 Wertkern, Angebotsgenerator ETW | `98f875f` | Wahrheit, Exposé mit Schönung, Wegkauf, Verfall, höchstens 40 aktive je Region; INV-17 als Test |
| T5 Aufdeckung, Spielersicht | `4b2d0b2` | Besichtigung, Unterlagen, Aufdeckungsmatrix; `AngebotSicht` ohne `wahr` (INV-09) |
| T6 Markt S-11 | `175a47c`, `e4405ab` | Liste, Filter, Sortierung und Region in der URL, Kreis-Karte (lazy) |
| T7 Exposé S-13 | `0c5ba6e`, `81bb01a` | Wissensstand je Merkmal, Prüfschritte mit Folgenvorschau im Dialog |
| T8 Kalkulator mit Spielobjekt, Hilfestufe | `0829e01` | Vorbelegung mit Herkunft je Feld, Hilfestufe 1 bis 3 in den Einstellungen |
| T9 E2E | `d09ab97` | Markt, Spielfluss, Hilfestufe, Seed, Migration als Playwright-Tests |
| T10 Fachprüfung | `e2e577d` | `fach-pruefer`: Status, Lücken-Verweise und Einheiten der neuen Parameter |
| Abschlussreview | dieser Commit | Code-Review (3 Befunde, 2 behoben, 1 dokumentiert), Bericht, STATUS |

## Abweichungen vom Plan

- **Base UI** nicht eingeführt: Dialog ist natives `<dialog>` mit `showModal` (Fallback laut Risikotabelle).
- **`@tanstack/zod-adapter`** entfällt: unterstützt nur zod 3, der Katalog hat zod 4. Suchparameter werden mit
  reinen, getesteten Funktionen geprüft (`marktSucheAus`, `kalkulatorSucheAus`).
- **Seed-Hook für E2E** über `localStorage['immo.e2e.seed']`, nur im Build `--mode e2e`, statt `?seed=` (brach den
  Router-Filter). Der Prod-Build enthält den Zweig nicht.
- **Agent-Arbeitskopien** (`.claude/worktrees`): T2/T3 und T6/T8 liefen parallel in getrennten Arbeitskopien und
  wurden vom Orchestrator zusammengeführt (Commits „zusammengeführt“).

## Code-Review (medium, Diff `a4ddf12..HEAD`)

| Befund | Umgang |
|---|---|
| E2E-Server auf Port 4173 übernimmt ein laufendes `vite preview` ohne Seed-Hook | behoben: eigener Port 4174 |
| Buchungsmeldung im Exposé bleibt nach dem Ergebnis stehen | behoben: Meldung nur, solange der Auftrag läuft |
| `meta.weltHash` wird gespeichert, aber nie mit der aktuellen Welt verglichen | dokumentiert in `region/engine.ts`, Prüfung folgt mit echten Marktwerten |

`simplify` und `ux-reviewer` liefen nicht (bewusst gespart, siehe Analyse). axe ist über E2E auf allen Routen
abgedeckt (0 Befunde `serious`/`critical`).

## Kennzahlen (`12` §7)

| Kennzahl | Wert |
|---|---|
| Vitest | 462 Tests in 40 Dateien, grün (Z5: 228) |
| Playwright | 66 Tests (33 je Projekt desktop und handy), grün, rund 48 s |
| Abdeckung | nicht gemessen (ZQ T1 fehlt) |
| Bündel | Einstieg 270 KB gzip (Budget 180 KB, Z5: 237 KB); Kreis-Karte 1,7 KB; Regionen 10,5 KB |
| Größte Datei | `packages/sim-core/src/kalkulation/kalkulation.ts` (590 Zeilen), Web: `Startassistent.tsx` (570) |
| `begründet:`-Ausnahmen | 0 |
| Biome | 0 Fehler, 8 Warnungen (Tor laut `12` §2: 0) |

## Bekannte Punkte

- Abnahmepunkt 3: Die Besichtigung zeigt Flächen als Spanne; die Schönung beträgt höchstens 8 %, die Abweichung ist
  deshalb oft erst nach den Unterlagen eindeutig.
- a11y-Test der Exposé-Route mit fester Id `A-R03-0-1` prüft nur den Leerzustand; der Spielfluss-Test prüft ein echtes Exposé.
- Wissen zu weggekauften Angeboten bleibt dauerhaft im Spielstand (gewollt, wächst langsam).
- ZQ ist nur teilweise umgesetzt (`sprint-ZQ.md`), deshalb fehlen Abdeckung, Schichtprüfung, knip und Bündelbudget.

## Abnahme-Checkliste

Demo: In Stadt Bremen, Hannover und Dortmund Angebote durchsehen, Exposé lesen, im Kalkulator rechnen, Besichtigung
und Unterlagen buchen.

1. Angebotspreise je Region plausibel (Bremen je m² teurer als Bremerhaven), Werte als „geschätzt“ markiert.
2. Neues Spiel mit gleichem Startprofil und gleichem Seed zeigt dieselben Angebote (E2E mit Test-Seed).
3. Nach Besichtigung und Unterlagen weicht bei mindestens einem Angebot Fläche oder Miete vom Exposé ab, mit Erklärung.
4. Hilfestufe „Lernen“ zeigt Hinweise im Exposé, „Profi“ nicht.
5. Link `/#/spiel/aktuell/markt?region=R01` öffnet den Bremer Markt; Zurück-Taste funktioniert.
6. Ein Spiel aus Z5 lädt weiter (Migration auf Schema 2, Markt entsteht beim nächsten Monat).

## Nachtrag Restpunkte (04.12.2026)

- Biome: 8 Warnungen auf 0 (Darlehensrechner nutzt `startschuld`, `detmath`-Konstanten mit begründetem `biome-ignore`, tote Suppression entfernt).
- Bündel: alle Seiten außer Start und Cockpit sind lazy (`router.tsx`, `kalkulator/suche.ts` ausgelagert). Einstieg 270 auf 223 KB gzip, Budget 180 KB noch offen (ZQ T9).
- Verify und E2E (66 Tests) grün. Offen bleiben `meta.weltHash`-Prüfung (mit echten Marktwerten), `simplify` und `ux-reviewer` (ZQ).

## Nachtrag Marktdaten (04.12.2026)

Die Cloud-Umgebung hat keinen Zugriff auf Bundesbank, Destatis, Eurostat (curl liefert 000), der IC-Vault hat nur 2 Datenpunkte (Bremen). Auf Rat des Opus-Agenten:
- Belegte Web-Werte (`docs/research/20`, Sicherheit A/B) stehen jetzt als Quelle und Hinweis an `macro.start.*` und `welt.bund.*`; Status bleibt GESCHÄTZT, bis die Werte im Vault stehen. Werte unverändert, Goldens stabil.
- Neu `packages/sim-core/src/historie/`: eingebettete Bauzins-Stützstellen (nur Werte aus `20 §B.9`, GESCHÄTZT) mit deterministischer linearer Interpolation und Test.
- Offen (Folgeaufgabe): Kaskadenstufe LAND (Zensus-Länderwerte), Mietanker Bestand/Angebot trennen, Preis aus Miete × Faktor ableiten, VPI/HPI-Stützstellen, echte Reihen SUD119/61262 per `tools/`-Skript, sobald Netz (Hosts `api.statistiken.bundesbank.de`, `www-genesis.destatis.de`) freigeschaltet ist.
