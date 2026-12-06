# Sprint Z9 Bewirtschaftung I: Mieter-Automat und Mieterhöhung

Umsetzung in einer Sonnet-Sitzung (Branch `ccr-3258ec47-qm9tgb`), Plan `docs/plan/sprints/Z09.md`, je Block ein Commit `Z09: …`.
Nach Anweisung: Blöcke mit Unklarheiten werden ausgelassen und unter „Rückfragen“ gesammelt. Eine zweite Sitzung
(06.12.2026, Branch `claude/epic-dijkstra-4yftbi`) hat die Rückfragen selbst entschieden und die offenen Blöcke umgesetzt,
siehe „Abschluss der offenen Punkte“.

## Stand

| Block | Stand | Commit |
|---|---|---|
| T0 Plan verfeinern | Stand erfasst (siehe „Befunde T0“), keine Planänderung nötig | – |
| T1 Regel-Auflöser, Mietrechtsregeln in der Welt | fertig | `ee4eaa5` |
| T2 Zahlungswurf, Mahnwesen, Eskalation | Kern fertig (Befehle, A02, E-01/E-02, Tests); Nachrichten-Texte ja, Posteingang-Optionen als Knöpfe folgen mit T6 | siehe `git log` |
| T3 Lebenszyklus: Kündigung, Auszug, Leerstand, Kaution | Kern fertig (Fluktuation, Räumung, Auszug, Kautionsabrechnung, Zustandstabelle) | selber Commit wie T2 |
| T4 Mieterhöhung § 558, Index, Staffel | fertig: Prüfung, Befehle, Zustimmungswurf, Klage, Staffel in B06; Indexanpassung mit VPI-Niveau (Schema 5, zweite Sitzung) | siehe `git log`, `ca5cc14` |
| T6 Posteingang zerlegen, Mieter-Entscheidungen | fertig: `seiten/posteingang/` (Liste, Detail, Optionen, Ansicht), Rendertest vorher/nachher, jede Antwort der Mieter-Nachrichten zeigt Kosten und Rücknahme aus `vorschau` (INV-08) | `93c2a57` |
| T7 Einheit und Mieterhöhungs-Assistent | fertig: Route `…/einheit/$einheitId?schritt=1..4`, vier Schritte, Zahlenstrahl mit Textalternative, Vormerken über `useBefehl`, Indexweg, Zustimmung als Spielregel; Zahlungseingang 24 Monate als Punktleiste und Miethistorie als Tabelle (Plan: Diagramm kann wegfallen) | `9612e5c`, `ca5cc14`, `a528369` |
| T8 Einheiten und Mieter portfolioweit (S-39) | fertig ohne Sammel-Assistent (Plan: kann wegfallen, dann Z13): Route `…/bestand/einheiten?filter=…`, Schnellfilter „Erhöhung jetzt möglich“, „Rückstand“, „Leer“; Objekt-Reiter nutzt dieselbe Ansicht; AK-S39-1 als Property-Test | `709ac16` |
| T9 RegionProfil zerlegen | **ausgelassen** (laut Plan als Ganzes verzichtbar; der nächste Sprint, der das Profil ändert, zerlegt es) | – |
| T10 E2E | fertig: Mieterhöhung Bremen bis Versand, Kappung Bremen 15 % und Delmenhorst 20 % (`standMitMieter('R09')`), Störung (Test-Stand mit säumigem Mieter, Nachricht, Mahnung, Stufe in S-39), Mieterwechsel (Auszug, Leerstand, Inserat an der Bremsen-Grenze gesperrt); axe hell und dunkel für Assistent und S-39 | `b35ffff`, siehe `git log` |
| T5 Mietpreisbremse beim Inserat | fertig: `mietgrenze` aus dem Regel-Auflöser im Spielmonat, Ausnahmen, Staffelprüfung; S-23 mit Mietband (Grenze, Vergleichsmiete, eigene Miete, Schraffur über der Grenze), Quelle, Stand, Konfliktfeld, Live-Warnung; Warnung statt Sperre bei milder Härte | `3431c2d`, `9e36e25` |

## Befunde T0
- `vermietung/` aus Z8 hat `engine.ts` (A02 Mieteingang, A06 Bewerber, B06 Übergang), `zahlung.ts` (Wurf), `vertrag.ts`, `uebernahme.ts`.
  Es gibt keinen Mahn- oder Kündigungsweg, `EinheitStatus` kennt nur bis `AKTIV`; `Mietvertrag.unter` ist `REGULAER | VERZUG`.
- `regeln/` und Mieterhöhung existierten nicht. `Posteingang.tsx` und `RegionProfil.tsx` sind noch nicht zerlegt.
- **Fehler aus Z8 gefunden und behoben:** Referenzregionen kreisfreier Städte haben eine 5-stellige ARS (`04011`), die Regeln führen
  die 12-stellige Gemeinde (`040110000000`). Die Datenfunktion fand deshalb für Stadt Bremen, Köln, Düsseldorf, Münster … keine
  Landesregel (Bremen: Kappung 20 % statt 15 %, keine Mietpreisbremse). Die Brücke `apps/web/src/spiel/regeln.ts` ergänzt für
  kreisfreie Städte den 5-stelligen Präfix. `mietpreisbremseAus` nutzt jetzt dieselbe Zuordnung.

## Abweichungen
- `Welt` bekommt optional `regeln` und `bundesregeln`. Der Hash ist weiter `pruefsumme(regionen)`, solange keine Regeln da sind; mit Regeln
  ist er `pruefsumme({regionen, regeln, bundesregeln})`. Die Hash-Prüfung in `welt.test.ts` wurde angepasst. `meta.weltHash` wird nicht
  gegen gespeicherte Spielstände geprüft (Z6), alte Stände laden unverändert.

- **Schema 5 (zweite Sitzung):** Neue Felder an `Mietvertrag` (`stufe`, `stufeSeit`, `stundung`, `kuendigung`, `minderungBp`, `ende`, `indexBasis`) sind optional. Das VPI-Niveau `makro.vpiIdx` macht eine Migration v4 → v5 nötig: sie rechnet das Niveau aus dem Makropfad nach (hängt nur vom Seed ab), wie in einem neu gespielten Spiel. Golden-Hash der migrierten Fixtures mit Ursache in `pruefsumme.test.ts` geändert.
- **Ursache `UNFAEHIG`/`UNWILLIG`** wird aus `zahlungsfaehigkeitBp` abgeleitet (Parameter `lease.eskalation.faehigkeitSchwelle`, DESIGN) statt als eigenes verdecktes Feld gespeichert.
- **Kündigung wegen Verzug** verlangt den Mindestrückstand (zwei Monatsmieten, GESCHÄTZT), aber keine vorherige Abmahnung (Plan 12 §1.5 nennt „Mahnung, Abmahnung, Kündigung“ als Pfad; § 543 BGB braucht keine Abmahnung).
- **Leerstandsdauer** entsteht aus dem Bewerberzustrom (Z8, Miete zu Markt und Leerstand der Region); es gibt deshalb keinen Parameter `lease.leerstand.dauer.*`.
- **`AUSZUG`** ist ein Übergangszustand im selben A06-Schritt; danach ist die Einheit `LEER_HERRICHTUNG` mit `vormieteCent`.
- Neue Buchungsart `RECHTSKOSTEN_MIETER` (nicht umlagefähig), erscheint im Giro-Herleitungsposten „Vermietungskosten“.
- Monatsbericht-Test (Z8) angepasst: Mietrückgang kann jetzt auch ein Auszug sein.

- **E2E-Stand nach T5:** `pnpm e2e:kurz` 116 bestanden; ein axe-Treffer (color-contrast im Abreißkalender, dunkel, Exposé-Route) trat einmal auf und war im Einzellauf nicht reproduzierbar (Animation). Beobachten.

## Rückfragen (erste Sitzung, Antworten unten)
1. **VPI-Niveau fehlt im Makrozustand** (`makro/typen.ts` hat nur `vpiJahresrateBp`, keinen Indexstand). Die Indexformel ist umgesetzt und als Golden getestet (756,06 €), aber
   ein Indexvertrag lässt sich im Spiel noch nicht anpassen (`INDEX_557B` hat den Grund `VPI_FEHLT`). Soll das Makromodell ein VPI-Niveau mitführen? Das ändert den Makro-Zustand und damit Hashes.
2. **Vergleichsmiete** ist weiter die Marktmiete der Region (Z8-Vereinfachung, GESCHÄTZT), kein Mietspiegel. Reicht das für die Anzeige „geschätzt“ im Zahlenstrahl?
3. **Mietvertragsarten Staffel und Index** lassen sich im Vertragsdialog noch nicht wählen (Z8-Dialog kennt nur Standard). Soll der Dialog das in Z9 bekommen, oder reichen Test-Spielstände?
4. **Zahlungshistorie (24 Monate) und Miethistorie** der Einheit-Seite (S-22): Der Spielstand hält je Zahlungsmonat nur Buchungen im Journal, keine eigene Zahlungsreihe je Mietvertrag. Soll die Punktleiste aus dem Journal (Art `MIETE_KALT`, je Monat Soll gegen Ist) berechnet werden, oder ein eigenes Feld am Vertrag bekommen? Letzteres ändert den Spielstand (Migration).
5. **Zustimmungswahrscheinlichkeit im Assistenten** (Schritt 3, „Flag Vereinfachung“): Der Zustimmungswurf liegt im Kern verdeckt (INV-09). Soll der Assistent einen Näherungswert zeigen (dann ein eigener Kernwert, der das Latent nicht verrät), oder nur den Satz „Der Mieter kann ablehnen“? Ich habe den Satz gewählt.
6. **Sammel-Assistent und S-39** (T8): Plan nennt `Kann wegfallen` für den Sammel-Assistenten; die Tabelle selbst ist ohne Unklarheit umsetzbar, wurde aus Zeitgründen nicht begonnen. Reihenfolge der Spaltenfilter unklar (Plan 03 S-39 Zeilen 1300 bis 1304 sind knapp).
7. **S-23 Inserat-Seite:** Der Kern liefert Quelle, Stand und Konfliktfeld der Mietpreisbremse (`mietgrenze`), die Oberfläche zeigt das noch nicht. Offen ist nur die Gestaltung des Mietbandes mit Warnung bei Überschreitung (Live-Warnung oder erst im Prüfschritt?).
8. **Delmenhorst-Fixture für E2E:** Der E2E-Stand nutzt immer Region R01 (Bremen). Für Niedersachsen braucht es einen Spielstand mit Kauf in einer anderen Region. Soll `standMitMieter(regionId)` den Kauf in der Region der Wahl erzwingen, oder reicht der Rendertest mit Welt ohne Regel (Rückfall 20 %)? Aktuell nur Letzteres.

## Antworten auf die Rückfragen (zweite Sitzung, selbst entschieden)
1. **VPI-Niveau: ja.** `MakroZustand.vpiIdx` (Basis 1 000 000 zum Spielstart, Parameter `macro.start.vpiIdx`, DESIGN) wächst je Monat um ein Zwölftel der Jahresrate des Vormonats (Vereinfachung). Der Mietvertrag führt `indexBasis`; `pruefeErhoehung` liefert `index` (Basis, aktuelles Niveau, neue Miete, frühester Versand nach einem Jahr unveränderter Miete, § 557b Abs. 2). Die Indexanpassung braucht keine Zustimmung (§ 557b Abs. 3), wirkt nach zwei Monaten und setzt die neue Basis. Schema 5 mit Migration; Hash-Änderung mit Ursache dokumentiert.
2. **Vergleichsmiete „geschätzt“: reicht.** Das deckt der Plan selbst (Risiken: „Flag geschätzt am Zahlenstrahl, Quelle in der Erklär-Karte“). Ein Mietspiegel bleibt Lücke LR-36 ff.
3. **Staffel und Index im Vertragsdialog: Test-Spielstände reichen für Z9.** Die Demo des Plans nennt ausdrücklich Test-Spielstände. Die Wahl der Vertragsart im Dialog (mit Staffelstufen und Bremsenprüfung je Stufe, `pruefeStaffel` steht bereit) gehört in den Sprint, der den Vertragsabschluss erweitert.
4. **Zahlungshistorie: aus dem Journal**, keine Zahlungsreihe am Vertrag. `zahlungsreihe` vergleicht je Monat Soll (Kaltmiete laut Historie plus Vorauszahlung) mit den Buchungen `MIETE_KALT` und `BK_VORAUSZAHLUNG` der Einheit; Nachzahlungen zählen im Eingangsmonat. Keine Migration nötig.
5. **Zustimmung: Spielregel statt Näherung des Latents.** Der Assistent nennt die Parameter `lease.zustimmung.quote` und `lease.klage.quote` („etwa 7 von 10 Mietern“, „geschätzt, Vereinfachung“). Das sind öffentliche Spielregeln, kein verdeckter Wert des Mieters (INV-09 bleibt gewahrt).
6. **S-39 ohne Sammel-Assistent: ja** (Plan: „Kann wegfallen: Schritt 4, dann in Z13“). Spalten nach 03 S-39 zusammengefasst (Objekt, Einheit mit Fläche, Status mit Zahlungsstand und Mahnstufe, Mieter mit Vertragsart und Beginn, Kaltmiete mit €/m², Vergleichsmiete geschätzt mit Potenzial, Erhöhung, Aktion); Filter als Suchparameter.
7. **Inserat: Live-Warnung** (03 S-23: „Live-Warnung bei Überschreitung“), Sperre des Abschlusses bei Härte `BLOCK` (AK-S23-1), Warnung ohne Sperre bei milder Härte.
8. **Delmenhorst: `standMitMieter(regionId)`** kauft in der gewählten Region; der E2E-Test prüft Bremen 15 % und Delmenhorst (R09) 20 %.

## Abschluss der offenen Punkte (zweite Sitzung)
- Commits: `ca5cc14` (VPI, Schema 5, Index, Zustimmung), `a528369` (Zahlungseingang, Miethistorie), `9e36e25` (S-23 Mietband), `709ac16` (S-39), danach E2E und Doku.
- Neue Parameter: `macro.start.vpiIdx` (DESIGN). Kern-Helfer `einheitZeile`, `einheitenZeilen` (Projektion), `vpiNiveau` (Makro).
- Weiter ausgelassen: T9 (RegionProfil, laut Plan verzichtbar), Sammel-Assistent S-39 (Z13), Vertragsart im Dialog (siehe Antwort 3).

## Stand am Ende
- `pnpm verify:kurz` grün (944 Tests), `pnpm e2e:kurz` grün (129 bestanden, mit axe hell und dunkel für die neuen Routen).
- `apps/web/src/sprint.ts` steht auf `Z9`.
- Review durch Opus steht aus (Code, Fach, UX), besonders: Fachprüfung der Parameter `lease.*` (alle GESCHÄTZT oder DESIGN), der Kappungs- und Sperrfristlogik und der Indexregel (§ 557b, ein Jahr unverändert, ohne Zustimmung).

## Opus-Abschlussreview (06.12.2026)

Branch `claude/epic-dijkstra-4yftbi`. `code-review` (medium) über `ba6a61a..HEAD`, `fach-pruefer` (gegen IC-Vault) und
`ux-reviewer` (1280, 900, 390 und 320 px, hell und dunkel) gelaufen. Fixes in `57b47c3`.

### Code-Review
| Befund | Ursache | Behebung |
|---|---|---|
| Assistent zeigte bei Indexmiete die Fristen des § 558 und ein falsches „Frühestens möglich“ | Termine kamen immer aus der § 558-Prüfung | Bei Indexvertrag Fristen und Termine aus `pruefeErhoehung().index` |
| Nachzahlung, Kautionsverrechnung und Schonfrist buchten den ganzen Rückstand als Kaltmiete | Rückstand enthält Vorauszahlungen, gebucht wurde nur `MIETE_KALT` | `nachzahlungsBuchungen` teilt im Verhältnis des Solls auf (wichtig für die Betriebskostenabrechnung in Z10) |
| Zahlungsleiste: Monate mit Minderung als „teilweise“ | Soll ohne `minderungBp` | Soll über `sollCent` mit der Miete laut Historie |
| S-39: O10 vor O2 | Sortierung als Text | numerisch nach Objektnummer |
| offen (niedrig): Teilzahlung plus Nachzahlung im selben Monat erscheint als „voll bezahlt“ | Ist je Buchungsmonat | bewusst gelassen, die Tabelle zeigt Soll und Eingang |

### Fachprüfung (IC-Vault)
Bestätigt als BELEGT ([[Mieterhoehung]], Stand 2026-09-30, Entwurf): Sperrfristen 15 und 12 Monate, Wirksamkeit t+3 und Index t+2,
Kappung über drei Jahre, Maximum = min(Kappung, Vergleichsmiete), Indexformel, Index ohne Zustimmung, § 558 ausgeschlossen bei
Index und Staffel, WiStrG 20 %, Ausnahmen Neubau, Modernisierung, Vormiete, Ablauf Mahnung, Abmahnung, Kündigung ohne Eigenmacht,
Rechtskosten nicht umlagefähig; Delmenhorst und Bremerhaven fallen richtig auf 20 % und keine Bremse zurück.

| Befund | Behebung |
|---|---|
| Bundes-Kappung 20 % war GESCHÄTZT, ist im Vault belegt | `rules.default.kappungsgrenze` BELEGT |
| `lease.kaution.max` ABGELEITET ohne Vault-Notiz | GESCHÄTZT (LR-39), Vault-Backlog „Mietkaution § 551“ vorgeschlagen |
| `lease.zahlung.anker`: Vault-Wert umfasst Leerstand und Ausfall | GESCHÄTZT mit Hinweis „Obergrenze“ (LR-37) |
| Index-Jahresfrist hing an einem § 558-Parameter, im Vault nur für Staffeln belegt | eigener Parameter `lease.mieterhoehung.indexSperre` GESCHÄTZT, Text „im Spiel“ |
| NDS-Kündigungssperrfrist bis 2031 (Sekundärquelle), Vault: bis 31.12.2029 | auf 2029-12-31 gesetzt |
| HB-Kappung: falsches Konfliktpaar („6. oder 16. August“) | Konflikt laut Vault (06.08. oder 01.09.2024), ABGELEITET/B; beide Daten wirken im Spiel ab September 2024 |
| HB-Mietpreisbremse: Fundstelle wich ab | VO vom 18.11.2025, Brem.GBl. 2025 S. 1254 |
| Rechtsaussagen ohne Beleg in Texten (Kündigung ab zwei Monatsmieten, Mahnkosten, Rückforderung über der Bremse, Selbstauszug, Kaution sofort) | als Spielregel formuliert („im Spiel“, „geschätzt“, „Vereinfachung“), Rückforderungssatz entfernt |
| Text „Mieter zieht bei zu hoher Erhöhung eher aus“ ohne Mechanik | gestrichen |
| Klage: Wirkung ab Urteil, Kosten auch bei Erfolg | als Spielregel im Parameter-Hinweis, Lücke LR-39 |
| **offen (hoch):** übernommene Verträge beginnen mit der Übergabe; Vault: Sperrfristen laufen weiter, Erhöhung des Verkäufers zählt für die Kappung | DESIGN markiert, neue Lücke **LR-75**. Die Umsetzung braucht eine Erhöhungshistorie aus dem Angebot (Datenmodell, Hash) und gehört in einen eigenen Block |

Muss GESCHÄTZT bleiben (kein Vault-Beleg): `lease.mpb.zuschlag` 10 %, Kündigungsschwelle, Schonfrist, Räumungsdauer und -kosten,
Eskalations- und Klagekosten, Zustimmungs- und Klagequote, Kündigungsfrist des Mieters, Fluktuation, `lease.vergleichsmiete.ansatz`.
Vault-Backlog vorgeschlagen: Mietkaution § 551, Mietpreisbremse +10 % und Rückforderung, Kündigungsfrist des Mieters, Index-Jahresfrist § 557b.

### UX
| Befund | Behebung |
|---|---|
| Schritt 2: „Die kappungsgrenze 15 % in drei jahren …“ (Kleinschreibung) | `toLowerCase` entfernt, Text „Kappungsgrenze von 15 % in drei Jahren“ |
| Zahlenstrahl und Mietband: SVG-Beschriftung auf 390 px etwa 6 px, abgeschnitten, überlagert | Beschriftung als HTML-Zeilen (`komponenten/StrahlZeile.tsx`, 14 px, am Rand bündig), Mietband begrenzt extreme Eingaben auf den rechten Rand |
| Listen in Schritt 2 eingerückt ohne Aufzählungszeichen | bündig |
| offen (mittel): Zielgrößen unter 24 px bei Textlinks und Radios, Einheitentabelle auf 390 px nur durch Wischen scrollbar, Toast überdeckt die untere Leiste, deaktivierter Primärknopf im Dunkelmodus kontrastarm | betrifft Komponenten aus früheren Sprints (Shell, Knopf, Toast); für den Design-Durchgang nach ZQ vorgemerkt |
| offen (niedrig): „5 Monate“ ohne geschütztes Leerzeichen, Disclaimer doppelt in Schritt 2, Leerraum unter der Fußzeile mobil | vorgemerkt |

Tastaturpfade und Fokus hat der UX-Agent nicht geprüft; die E2E-Tests `tastatur.spec.ts` laufen grün.

### Prüfstand nach dem Review
`pnpm verify:kurz` grün (944 Unit- und Komponententests), `pnpm e2e:kurz` grün (129 Tests mit axe).

## Nachprüfung der offenen Punkte aus Z8 und Z9 (06.12.2026)

Die offenen Fachpunkte wurden am Gesetzestext geprüft (gesetze-im-internet.de, abgerufen 06.12.2026) und in den IC-Vault
übernommen (Repo `ic`, Branch `claude/epic-dijkstra-4yftbi`, Commit `cc8f4e6`, Lint 0 Fehler): neue Notizen
[[Mietkaution]], [[Kuendigungsfristen-Wohnraum]], [[Kuendigung-wegen-Zahlungsverzug]], [[Bestellerprinzip]], Quelle
`Q-Gesetzestexte-Mietrecht-2026-12`; [[Mieterhoehung]] ergänzt um § 557b Abs. 1 bis 4 (Indexmiete mindestens ein Jahr
unverändert), § 566 (Eintritt des Erwerbers), § 556f und § 556g. Der Vault war nicht falsch, ihm fehlten diese Punkte.

### Fach
| Punkt | Ergebnis |
|---|---|
| `lease.kaution.max` (3 Nettokaltmieten) | BELEGT, § 551 Abs. 1 BGB |
| `lease.mieterhoehung.indexSperre` (12 Monate) | BELEGT, § 557b Abs. 2 Satz 1 BGB; Texte ohne „geschätzt“ |
| `lease.fluktuation.kuendigungsfrist` (3 Monate) | ABGELEITET aus § 573c Abs. 1 BGB (Monatstakt) |
| `lease.eskalation.schwelle.kuendigung` (2 Monatsmieten) | ABGELEITET aus § 543 Abs. 2 Nr. 3b BGB; Variante 3a vereinfacht weggelassen; Nachrichtentext nennt die Norm |
| Schonfrist, Bestellerprinzip, Teilstundung | Regel belegt bzw. Vault-Bezug im Hinweis; Wahrscheinlichkeiten und Beträge bleiben GESCHÄTZT |
| `lease.mpb.zuschlag` (+10 %) | bleibt GESCHÄTZT: § 556d und § 556e waren beim Abruf nicht erreichbar (HTTP 503), Vault-Backlog „Mietpreisbremse im Wortlaut“ |
| Übernahme beim Kauf | **umgesetzt**: Vertrag beginnt beim Verkäufer, letzte Erhöhung und Miete davor zählen für Sperrfristen und Kappung (`vorgeschichte`, Strom `TENANT`, Parameter `lease.uebernahme.*` GESCHÄTZT); Zahlungsleiste ab Übergabe. Lücke heißt jetzt **LR-75** (LR-57 war in `09` schon vergeben) |
| Staffel im Vertragsdialog | weiter nur über Test-Spielstände (Rückfrage 3); die Jahresfrist je Staffel steht im Vault, Prüfung mit der Vertragswahl |

### UX
| Punkt | Ergebnis |
|---|---|
| Einheitentabelle auf dem Handy | unter 600 px Karten mit Beschriftung je Feld |
| Toast überdeckt die untere Leiste | auf schmalen Bildschirmen oben unter der Kopfzeile |
| Gesperrter Knopf im Dunkelmodus | grau mit gedämpftem Text statt Deckkraft 50 % (auch Zeitleiste und Regionen) |
| Zielgrößen | Brotkrumen, Tabellenlinks, „Bericht ansehen“ und Commit-Link mindestens 24 px; Radios liegen in ganzen Karten |
| Zahl und Monat/Jahr | geschütztes Leerzeichen in 27 Texten |
| Regelhinweis nur farbig | Warnsymbol in Schritt 2 und im Inserat |
| Kennungen in Überschriften (Z8) | „Wohnung mit 73,38 m² vermieten“, „Musterprüfung: Übung 1 von 3“ |
| Cent im Kontostand (Z8) | überall ganze Euro (Start, Einstellungen, Startassistent, Monatsmeldung, Exposé-Prüfung) |
| Kauferwartung mit Hausgeld 0 in Schema-4-Ständen (Z8) | v4→v5 rechnet nach wie v3→v4 |
| Disclaimer doppelt in Schritt 2 | bleibt: `03` S-22 verlangt die Fußzeile im Assistenten |
| Leerraum unter der Fußzeile | am Screenshot nicht nachvollziehbar, Platzhalter entspricht der Leiste |

### Bewusst in späteren Sprints
Mutationstest `bank/`, `akquise/`, `vermietung/` (Z13 T9), Usability-Test mit Personen (Z13 T10), `.size-limit.json`
(ZQ T9), Erklär-Karte als Popover (O-01, Z10), K2-Fortschritt als Befehle und Phase an Nachrichten des Monatswechsels
(nächste Schemaänderung), Z7-Reste „Haushalt in der Anfrage“ und „Vergleichen“ (ZQ-Rest), Teilzahlung plus Nachzahlung im
selben Monat in der Zahlungsleiste (nur Anzeige).
