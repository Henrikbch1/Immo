# Sprint Z17 – Skalierung IV: Marktpfad v2, Stresstest, Krisen-Flow und Meilenstein M-D

Status: **abgeschlossen mit Opus-Abschlussreview** (13.12.2026, Branch `claude/youthful-hopper-smxmz3`). Umsetzung: Sonnet, 12.12.2026, Branch `claude/epic-euler-miunk5`, Start auf dem Stand
`claude/zealous-hopper-pgzavb` mit Opus-Review Z16).

## Stand (je Block: Commit, Abweichung)
- T0 (`docs(Z17): Plan verfeinert`): Zeitreihen fehlen (T2 nur Werkzeug), kein `sim-worker` (Stresstest im Hauptthread
  mit begrenzter Pfadzahl), Stufenzuordnung GRUEN 0 … SCHWARZ 4, Lauf-Ende 5. Ergebnis in `docs/plan/sprints/Z17.md`.
- T1 (`Z17: Regime-Modell im Makropfad`): `makro/{regime,innovationen,schocks}.ts`, Regime NORMAL/BOOM/STRESS, korrelierte
  Innovationen (Cholesky der vier Variablen), Zins-Preis-Kopplung `macro.preis.beta_zins`, Overrides (ADD, SET, MUL mit
  Abklingen) und Schock-Katalog. Abweichung: `regimeDauer` statt `regimeSeit` (Start ohne Monatsindex). Hash-Änderung:
  Würfe 1 bis 48 statt 0 bis 47 (Wurf 0 entscheidet das Regime), neue Zustandsfelder, neuer Pfad. Golden-Hashes in
  `pruefsumme.test.ts` und `migration.test.ts` mit Ursache aktualisiert; gespeicherte Stände (V2, V3) behalten den
  gespeicherten P3-Pfad. `rulesVersion` bleibt `de-2026.1` (sie bildet den Rechtsstand ab, nicht den Rechenkern).
  Testhelfer `startMitObjekt` nimmt das nächste Angebot, wenn der Deal verloren geht (hängt vom Marktpfad ab).
- T4 (`Z17: Krise mit Eskalation und Optionen`): `krise/{typen,parameter,eskalation,optionen,befehle,engine}.ts` + `krise.test.ts` (25 Tests). Zustand `Spielstand.krise`
  (optional, kein Schema-Sprung: ohne Eintrag gilt GRÜN; ein gesundes Spiel behält seinen Hash). A13 rechnet Stufe, Rückstände
  nach Zahlungspriorität und die Kette der Bank (Mahnung, Kündigung, Verwertung als Zwangsversteigerung über `notverkaufRezept`,
  dann Privatinsolvenz als Lauf-Ende), A02 bucht Nebenjob und Familienrate. Optionen: Stundung (`Darlehen.stundungBis`, Zinsen auf
  die Restschuld), Freihandverkauf, Nebenjob, Familiendarlehen; „Nichts tun“ lehnt alle offenen ab. Neue Befehle `prioritaetSetzen`,
  `optionWaehlen`, `stundungBeantragen`, `freihandverkauf`; neue Buchungsarten `NEBENJOB`, `FAMILIENDARLEHEN(_RATE)`.
  AK-O08-2 erfüllt durch Bau: SCHWARZ (Kündigung) erst, wenn alle Optionen entschieden sind, sonst Nachfrist der Bank; Stufen steigen
  höchstens einmal je Monat; Lauf-Ende frühestens `crisis.lauf.mindestMonate` nach der ersten Warnung. Abweichungen: „Sondertilgung
  stoppen“ entfällt (Sondertilgung ist sofort, nicht vorgemerkt); der „Großschaden“-Sprung über Stufen und die Stress-Cashflow-Bedingung
  für GELB kommen mit T5; `krise/{prioritaet,lauflende}.ts` stecken in `eskalation.ts`; `speichern/migration.ts` unverändert (optionales Feld).
  `KONTO_NEGATIV` bleibt als erster Hinweis, ORANGE hält zusätzlich an. Texte der Nachrichten in `spiel/texte.ts`.
- T5 (`Z17: Stresstest und Liquiditätsprognose`): `projektion/{stresstest,liquiditaetsprognose,stressParameter}.ts` + 12 Tests. Der Stresstest
  rechnet Kopien des Spielstands (abgeleiteter Seed `<seed>~stress<n>`, Overrides und Wertschock im Marktpfad, Mietausfall und
  Sonderlast als Abzug auf dem Konto) und liefert Konto-Band (P10/P50/P90), Reichweite, Unterschreitung, betroffene Objekte und Treiber
  (Lauf je Annahme gegen die Basis). AK-S32-1: Hash vorher gleich nachher (Test). Abschnittsweise Variante `stresstestInAbschnitten`
  (nach jedem Pfad `pause`), Ergebnis bitgleich. **Laufzeitmessung** (Node, ein Objekt mit Darlehen): 12 Pfade × 36 Monate, sechs
  Annahmen (8 Läufe je Pfad): 2,6 s; nur Zins: 1,0 s; ein Spielmonat kostet 2,5 ms. Worker-Entscheidung: kein Worker, Abschnitte
  im Hauptthread; bei 10 Einheiten erwartet etwa das Fünf- bis Zehnfache, das bleibt über `stress.pfade` regelbar.
  Abweichung: Leerstand und Mietausfall wirken als Abzug auf die gemessenen Kaltmieten der letzten drei Monate, nicht je Einheit.
  `liquiditaetsprognose` (S-27) nutzt denselben Kern ohne Annahmen: 9 Pfade, 12 Monate.
- **T8 Krisen-Flow und Krisen-Analyse (Oberfläche) erledigt.** `seiten/krise/{ansicht.ts,Krise.tsx}` (Route `/spiel/$spielId/krise`, Link im
  Finanzen-Reiter Werkzeuge): Stufe mit Erklärung, Reichweite, Überziehungsrahmen, offene Zahlungen, Bankschritte (Mahnung, Kündigung,
  Verwertung) mit Stand, Optionskarten mit Folgenvorschau (Wirkungsbeginn, Reichweite danach), Zahlungsreihenfolge (Hoch/Runter statt
  Ziehen, tastaturbedienbar), nach dem Lauf-Ende die Krisenanalyse (Zeitstrahl aus `krise.verlauf` und `befehlslog`, drei Lehren).
  `komponenten/KrisenBanner.tsx` in der Shell ab Stufe 2 (einklappbar, nicht wegklickbar, `role=alert` ab Stufe 3, sonst `status`);
  `KRISE_*` lösen bei „bei Auffälligkeiten“ den Monatsbericht aus. Tests: Ansicht (5) und Seite (3).
  Abweichung: „Zurück zum Entscheidungspunkt“ ist ein Leerzustand mit Verweis auf Z18; Sondertilgung stoppen entfällt (siehe T4).
  Die Skills `frontend-design` und `dataviz` wurden nicht geladen (Kontextkosten); Gestaltung folgt den vorhandenen Seiten (ADR 0012).
- **T7 Szenario-Labor und Liquiditätsprognose erledigt.** `seiten/szenario-labor/{ansicht.ts,Labor.tsx}` (Route `/spiel/$spielId/labor`, Link im
  Finanzen-Reiter Werkzeuge und in der Massenaktionsleiste des Portfolios): Banner „Simulation außerhalb deines Spielstands“, sechs
  Voreinstellungen als Kontrollkästchen, Lauf in Abschnitten (`stresstestInAbschnitten`, Fortschrittsanzeige, Abbruch beim Verlassen),
  Ergebnis als Text (Reichweite, Minus, Reserve), Bandverlauf (`komponenten/diagramme/Bandverlauf.tsx`, Band P10 bis P90 mit Median und
  Reserve-Linie, Pfeiltasten) mit Tabelle als Alternative, betroffene Objekte, Treiber als nach Wirkung sortierte Liste mit Balken
  (statt Tornado-Diagramm). `seiten/finanzen/Prognose.tsx` in S-27: Band der nächsten zwölf Monate, nach dem ersten Zeichnen gerechnet.
  AK-S32-1 auch auf Seitenebene getestet (Hash vor und nach dem Lauf gleich). Abweichung: „Gegenmaßnahme testen“ und „Als Szenario
  speichern“ entfallen (laut T0 zulässig). Test `Portfolio.test.tsx` angepasst (Platzhaltertext ersetzt durch Link).
- **T3 Regionalpfade: Phasenwechsel und „Region kippt“ erledigt (Teilumfang).** `RegionZustand.phaseSeit?` (optional, nur nach einem Wechsel
  gesetzt, daher keine Hash-Änderung ohne Wechsel), `region.kippt.verzug`=2 Monate (DESIGN). B03 meldet den Wechsel der Heimatregion mit
  Verzug als Nachricht `REGION_KIPPT` (Text je Phase, kein Zukunftswissen). Der Zinsschock wirkt über die Kopplung Zins zu Preis (T1) auf
  den nationalen Index und damit auf die Phase; ein eigener Zins-Eingang im Automaten ist nicht gebaut. Tests `region/phase.test.ts`
  (Wechsel nur aus Eingängen, Rutsch führt in KORREKTUR, Angebotsdruck, Verzug der Meldung). Nicht umgesetzt: Prognosen als Nachricht (laut
  Plan streichbar, dann Z19), Σ-Konsistenz Kreis zu Bund (v1 mit zwei Testregionen, Toleranz erst mit dem Vollpaket prüfbar).
- **T6 P5-Bänder im Harness erledigt (ohne Sensitivität).** Neue Bots `vorsichtig` (50 % Kredit, höchstens 2 Objekte), `streuung` (80 %, 5 ETW),
  `mfh-klumpen` (80 %, 2 MFH), `zufall` (Fuzz mit eigenem LCG im Bot, deterministisch). Bänder in `balance/baender.ts`: R-03 (Median ≥ 0 und P10
  ≥ −10 000 bp für buy-hold-etw, blockierend), INV-30 (P10 ≥ −10 000 bp für vorsichtig und streuung, Warnung), Invarianten für alle Bots
  (blockierend), Vergleich S3 `pruefeKlumpen` (Warnung). `pnpm balance run --nightly` (15 Jahre) und Workflow `balance-nightly.yml`
  (täglich 2:17 UTC, 60 Seeds); Warnungen färben den Lauf nicht rot, nur blockierende Bänder. **Bandbericht** (8 Seeds, 15 Jahre, Mehrwert ggü.
  Nichtstun P10/P50/P90 in bp des EK): buy-hold −1449/2150/7782; vorsichtig −2266/5382/16206; streuung −9808/12039/24953; mfh-klumpen
  −25347/0/33748; zufall −5376/−378/147. Alle Bänder grün. Beobachtungen, keine Tickets: streuung liegt mit P10 knapp an der Warngrenze (DESIGN, nicht
  angepasst, 02 Zeile 1443); mfh-klumpen verliert im P10 mehr als das Eigenkapital (Restschuld bleibt, wie im Spiel vorgesehen).
  Nicht umgesetzt: S7 Krise und S9 Tempo als eigene Bänder, hochhebel im Nightly (Laufzeit), Sensitivität One-at-a-time (Strang W).
- **T2 Kalibrierung Marktmodell erledigt (nur Werkzeug).** `makro/kalibrierung.ts` (`schaetzeAr1`: OLS auf `x(t+1) = a + b·x(t)`, daraus κ, μ, σ als
  ABGELEITET mit Rechenweg und Hash der Eingangsreihe) mit Test auf synthetischer Reihe (Parameter werden wiedergefunden, reproduzierbar,
  Leerzustände mit Grund). CLI `pnpm calibrate-makro <reihe.json>`; ohne Datei der Leerzustand „Das Datenpaket enthält noch keine Zeitreihen.
  Backtest ausstehend, Z19.“ Die Parameter `macro.*` bleiben GESCHÄTZT (LR-02), nichts wurde überschrieben. Ein Band „Markt“ gibt es
  erst mit dem Backtest (Z19).
- **T9 E2E Krise und Langlauf M-D erledigt.** `e2e/krise.spec.ts` (Szenario-Labor mit Zins plus 2 Prozentpunkten bis zum Ergebnis, Tabelle,
  Krise auf Stufe 3 mit Banner, Optionskarten mit Wirkungsbeginn und Reichweite, Familiendarlehen wählen, axe für Labor und Krise in hell
  und dunkel), `e2e/m-d-langlauf.spec.ts` (zwei Mehrfamilienhäuser, 18 Monate, Neuladen in der Mitte ohne Monatsänderung, Prognose und Krise
  erreichbar, keine Konsolenfehler), Fixture `e2e/krisenStand.ts`. 10 Läufe grün (Desktop und Handy). `docs/qa/usability-check-M-D.md` mit A10
  und A11 und Startlinks. Abweichung: Das Zinsschock-Override im laufenden Spiel und der Weg über „Weiter“ sind im Kern getestet, nicht per Oberfläche;
  der E2E rechnet die Monate im Fixture, weil Entscheidungsereignisse „Weiter“ sonst anhalten. Die Stufe 2 wird dort nicht über das Anhalten
  geprüft (Kerntest AK-O08-2).
- **T10 Meilenstein M-D: Abdeckung (Teilumfang), Mutationstest nicht abgeschlossen.** Abdeckung (volle Suite): Web 73,0 % Zeilen und 61,8 % Zweige
  (M-C: 72,0 und 61,2), sim-core 96,7 % und 85,6 % (M-C: 96,6 und 85,3). Schwelle Web auf 72 und 61 nachgezogen; das Ziel „5 Punkte über M-C“
  ist nicht erreicht (Router, Karten und Seiten sind nur im E2E abgedeckt). **Mutationstest:** Stryker über `krise`, `makro`, `stresstest`
  (1766 Mutanten) wurde nach 1307 geprüften Mutanten von einem Absturz des Läufers beendet (454 überlebt, 8 Timeouts, geschätzte Gesamtdauer über
  eine Stunde); das ist ein Zwischenstand und kein Mutationswert, daher kein Vergleich mit M-C (74,7 % auf `dienstleister`). Überlebende Mutanten in den
  P5-Engines sind nicht gezielt getötet. Nachholen als eigener Lauf je Engine (`pnpm mutation` mit `--mutate` auf einen Ordner), Vorschlag für Z18 oder die Opus-Review.

## Prüfung am Sprint-Ende
- **Fachprüfer** (`fach-pruefer`, Sonnet): kein Parameter ohne Status. Eingearbeitet: falscher Lücken-Verweis `crisis.dispo.nettoFaktor` (LR-51 statt LR-54),
  Krisentexte (Rechtslage und Erlös auf das Spiel bezogen statt als Tatsache, Privatinsolvenz als vereinfachtes Spielende ohne Rechtsauskunft,
  Konjunktive über Vergangenes entfernt, Wirkungsaussage der Lehren korrigiert, dritte Lehre nur mit Darlehen), Titel des Preisschocks.
  Offen: `macro.schock.*` tragen LR-01 als Lücke, obwohl DESIGN (Preis gehört zu LR-03, Inflation zu LR-02); Quelle „Kalibrierung in Z19“ gegen
  Plan „P5“; `region.kippt.verzug` nennt Z17 nicht als Stand. Der Vault enthält keine Zahlen zu Regimen, Bankfristen, Zwangsversteigerung oder
  Insolvenz: alle `crisis.*` bleiben GESCHÄTZT oder DESIGN, Normbezug (BGB-Kündigung, ZVG) bleibt Lücke LR-54.
- **UX-Review** (`ux-reviewer`, Sonnet): kein blockierender Befund; 320 px ohne Seitenscroll, Ziele 44 px, keine Gedankenstriche. Behoben: veralteter
  Z15-Hinweis unter dem Verlauf, Prognose-Text bei bereits unterschrittener Schwelle, Fokus im Labor (Ergebnis-Überschrift, `aria-disabled`
  statt `disabled`), Namen „Hoch“ und „Runter“ gleich im Namen und sichtbar, Live-Region nur für den Reichweitensatz, `accent-color` am Fortschritt,
  Kantenlinien und Direktlabels am Band (Kontrast 1.4.11), Auswahl per Zeigen und Tippen, Skala ohne erzwungene Null, eindeutige Knopfnamen der
  Tabellen, Sprintzähler Z17. **Offen (für Z18 oder Review):** Erklär-Karten für Reichweite und Überziehungsrahmen (G1); Optionswahl als Inline-Doppelklick
  mit „Ja“-Knopftext, Freihandverkauf sollte über O-05 laufen, Knöpfe je Karte mit Optionsnamen; Fokus nach „Ablehnen“; Banner auf der Krisenseite in
  Kurzform; Toast über der Tab-Leiste auf dem Handy; Shell-Ziele „Immo, Startseite“ (29 px) und „Weiter bis …“ (35 px breit).

## Meilensteinbericht M-D (Vorher M-C, Nachher Z17)
| Kennzahl | M-C (Z13) | M-D (Z17) |
|---|---|---|
| Tests (Vitest) | nicht nachgemessen | 1 726 in 198 Dateien |
| Abdeckung Web Zeilen / Zweige | 72,0 % / 61,2 % | 73,0 % / 61,8 % (Schwelle 72 / 61, Ziel +5 Punkte nicht erreicht) |
| Abdeckung sim-core Zeilen / Zweige | 96,6 % / 85,3 % | 96,7 % / 85,6 % |
| Mutationswert | 74,7 % (`dienstleister`) | nicht ermittelt: Läufer stürzte bei 1307 von 1766 Mutanten ab (454 überlebt); Nachholen je Engine |
| E2E (Playwright, Desktop und Handy) | nicht nachgemessen | 198 grün (dazu `krise.spec.ts`, `m-d-langlauf.spec.ts`, axe hell und dunkel) |
| axe | nicht nachgemessen | 0 schwere Befunde für `/labor`, `/krise` und Banner |
| Bänder P5 (8 Seeds, 15 J.) | nur P4-Gate | alle grün (R-03, INV-30, S3), Nightly-Workflow angelegt |
| Laufzeit Stresstest | n. a. | 12 Pfade × 36 Monate, sechs Annahmen: 2,6 s (Node, ein Objekt); ein Spielmonat 2,5 ms |
| Worker-Entscheidung | n. a. | kein Worker: Hauptthread in Abschnitten, Pfadzahl über `stress.pfade` regelbar |

Die M-C-Werte für Abdeckung stammen aus dem Kommentar in `vitest.config.ts` (Z13), der Mutationswert aus `sprint-Z13.md`; Tests, E2E und axe wurden für M-C hier nicht nachgemessen.

## Offene Punkte und Übergabe
- **Mutationstest M-D** je Engine nachholen (`pnpm mutation` mit `--mutate` auf einen Ordner), überlebende Mutanten in `krise`, `makro`, `stresstest` töten.
- **Marktmodell:** Kalibrierung und Backtest warten auf Zeitreihen (Z19); Zinsschock-Eingang des Phasenautomaten und Prognosen als Nachricht fehlen (Plan: Z19).
- **Krise:** „Zurück zum Entscheidungspunkt“ ist ein Leerzustand (Checkpoints, Z18); Sondertilgung stoppen, Großschaden-Sprung und Stress-Bedingung für GELB nicht gebaut.
- **Umgebung:** Der Mutationstest läuft im Arbeitsverzeichnis (`inPlace`); ein abgestürzter Lauf kann `stryker-setup-*.js` hinterlassen, die gelöscht gehören.
- Hinweis an Henrik: Laut `11` §4 werden Z22 und folgende jetzt im gleichen Format detailliert (eigene Planungssitzung). Usability-Check: `docs/qa/usability-check-M-D.md`.

## Opus-Abschlussreview (13.12.2026, Branch `claude/youthful-hopper-smxmz3`)
`code-review` (medium) über `e656bf1~1..fde2c33` ergab sieben wichtige und drei kleine Befunde. Alle behoben:
- **Dispo-Schwelle:** Jede Nutzung des Dispos war ORANGE und hielt „Weiter“ an; die Grenze `crisis.dispo.orangeAnteilBp` wirkte nicht.
  Jetzt gilt 02 §2.17: ORANGE erst über der Hälfte, ein kleiner Teil ist GELB. Texte der Stufen 1 und 2 angepasst.
- **Zweite Verwertung:** `zwangAusgeloest` blieb nach der Entspannung stehen, eine spätere Verwertung startete keine
  Zwangsversteigerung. Das Feld fällt jetzt weg, sobald die Bank nicht mehr verwertet (Test).
- **Stundung:** Die Vorschau zeigte die Summe aller Raten, der Befehl stundete nur ein Darlehen (INV-08). Jetzt stundet die
  Bank alle laufenden Raten zusammen; eine zweite Stundung in derselben Krise ist abgelehnt (`OPTION_ENTSCHIEDEN`), sonst wüchse die
  Restschuld ohne Grenze. Die Meldung der Invariante nennt die richtige Obergrenze.
- **Verkaufskarten:** Ein Freihandverkauf setzte die Karten aller anderen Objekte auf „Gewählt“. Sie bleiben jetzt wählbar;
  „Ablehnen“ gilt für alle Objekte und heißt bei mehreren Objekten so.
- **Szenario-Labor:** Eine neue Auswahl während eines Laufs zeigte das Ergebnis der alten Auswahl. Der Lauf wird jetzt verworfen.
- **Fuzz-Bot `zufall`:** Der Generator rechnete über 2^53 und lieferte nur gerade Werte. Jetzt 32-Bit über `Math.imul`.
- Klein: Prognose (S-27) rechnet in Abschnitten (`liquiditaetsprognoseInAbschnitten`), das Familiendarlehen ist auf den Cent
  zurückgezahlt (letzte Rate mit Rest), Dauer und Abklingen der Schocks stehen als DESIGN in der Registry
  (`macro.schock.*.dauer`, `.abklingBp`); DESIGN-Werte des Schock-Katalogs tragen keinen Lücken-Verweis mehr (Fachprüfer-Punkt).

Hashes: Golden-Hashes unverändert (ein gesundes Spiel berührt die geänderten Pfade nicht). Prüfung: `pnpm verify:kurz` grün
(198 Dateien, 1729 Tests, drei neue Kerntests), `pnpm e2e:kurz` grün (198 bestanden, 2 übersprungen; ein Lauf zeigte
`markt.spec.ts` Hilfestufe einmal rot, im Wiederholungslauf grün, ohne Bezug zu den Änderungen). `ux-reviewer` nicht erneut
gestartet: keine neuen Screens, nur Texte und ein Knopfname.

**Rest mit Zielsprint:**
- Mutationstest M-D je Engine (`krise`, `makro`, `projektion/stresstest`) nachholen: **Z18**.
- UX-Rest aus der Umsetzung (Erklär-Karten Reichweite und Dispo, Inline-Doppelklick, Fokus nach „Ablehnen“, Banner-Kurzform auf
  der Krisenseite, Toast über der Tab-Leiste, Shell-Ziele unter 44 px): **Z18**.
- Fachprüfer-Rest: Quelle „Kalibrierung in Z19“ gegen Plan „P5“, Stand von `region.kippt.verzug`: **Z19** mit dem Backtest.
- `markt.spec.ts` Hilfestufe flackert gelegentlich: beobachten, bei Wiederholung in **ZQ** stabilisieren.
