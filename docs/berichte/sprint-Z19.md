# Sprint Z19 – Lernen II: Historische Szenarien H2 und H4, Kapitel K4 und K5

Status: **abgeschlossen mit Opus-Abschlussreview** (15.12.2026, Branch `claude/serene-ritchie-05u0mt`, auf `main` gemergt). Umsetzung:
Sonnet, 14.12.2026, Branch `claude/quirky-knuth-szoihf`, Start auf dem Stand von `main` mit Z18 und Opus-Review.

Vorgabe des Nutzers: echte Reihen über `api.statistiken.bundesbank.de` und die Inhalte der immocation-Folge 701
„60 Jahre Immobilienmarkt in unter 20 Minuten“ (12.12.2026). Die Umgebung „Immo“ wurde dafür um die Hosts
`api.statistiken.bundesbank.de`, `immocation.podigee.io` und `main.podigee-cdn.net` erweitert (vom Nutzer genehmigt).

## Datenstand

| Reihe | Schlüssel | Zeitraum | Stand | Lizenz |
|---|---|---|---|---|
| Bauzins, Wohnungsbaukredite an private Haushalte, über 10 Jahre fest (SUD119) | `BBIM1.M.DE.B.A2C.P.R.A.2250.EUR.N` | 2003-01 bis 2026-10 | 02.12.2026 | Bundesbank, Quellenangabe |
| Verbraucherpreisindex | `BBDP1.M.DE.N.VPI.C.A00000.I20.A` | 2000-01 bis 2026-11 | 10.12.2026 | Bundesbank, Quellenangabe |
| Nettokaltmieten (VPI 04.1) | `BBDP1.M.DE.N.VPI.C.C2C041.I20.A` | 2000-01 bis 2026-11 | 10.12.2026 | Bundesbank, Quellenangabe |
| Häuserpreisindex bestehende Wohnimmobilien (Destatis über Bundesbank) | `BBDR1.Q.DE.N.DES.DHPIB.H.I15.A` | 2000-Q1 bis 2025-Q4 | 19.05.2026 | dl-de/by-2-0 |

Abruf mit `node tools/zeitreihen-bundesbank.mjs` (schreibt `packages/data/zeitreihen/*.json`, Status BELEGT). Die Reihen liegen in
`Welt.marktreihen`, nicht im Welt-Hash; der Spielstand trägt `meta.szenario.reihenHash`. Die Zinsreihe hat 2003 einen
Methodenbruch (Hinweis in der Datei); die Szenarien beginnen 2012 und 2021.

## Stand (je Block: Commit, Abweichung)
- T1 Daten (`53af863`): Reihen, zod-Schema `MarktReihe`, Politik-Ereignisse `packages/data/politik/historisch.json`
  (GrESt NRW 2015, GEG 2024 mit Ankündigung Dezember 2021, GrESt Bremen 2025). Destatis-Genesis wurde nicht gebraucht:
  die Bundesbank spiegelt den Häuserpreisindex.
- T2, T3, T4 Kern (`3505186`): `makro/replay.ts` (Stützstellen in der Quartalsmitte, Zins linear, Indizes log-linear,
  Regime aus der Reihe), B02 im Replay bis `replayBis`, danach `makroSchritt` (GEMISCHT). Rechtsjahrgänge je Bereich
  (`regeln/jahrgang.ts`); fehlt ein Jahrgang, startet ein Szenario nur mit erklärtem Ersatz (`regeln.ersatz` mit LR-Nummer),
  sonst `SzenarioFehler` `REGELSTAND` mit Details. GrESt-Historie NI, NW, HB ab 2011/2012 (research/25 §6). Bankprofil AUTO
  (vor 2023 Profil A). Politik-Nachrichten je Phase und Marktlage je Quartal in A10 (`szenario/engine.ts`).
  Abweichung: Politik im Freien Spiel (T4 Schritt 2) entfällt, wie im Plan erlaubt; nur die historische Abfolge als Daten.
- T5 (`32e8662`, `488fabf`): Szenarien `h2-niedrigzins` (2012 bis 2021) und `h4-zinswende` (07/2021 bis 10/2025) mit
  Auswertung (`packages/content/daten/szenarien/*-auswertung.json`): Phase, Lernziele, Lehren mit Quellen. Lehren aus Folge 701
  mit Kapitel und Zeitmarke, als Aussage von Marco gekennzeichnet, keine Empfehlung. Datenbefund: Bestandsmieten stiegen 2021 bis
  2025 um 8,9 % bei 19 % Inflation; das widerspricht teilweise der These „Mieten etwa mit der Inflation“ und steht so in der Auswertung.
- T6, T7 Web (`05c9c30`): `/szenarien`, `/szenarien/$id`, `/szenarien/$id/ende`; Abschnitt „Historische Szenarien“ im Lernpfad;
  Quellen-Seite mit Marktreihen und Rechtsständen. Marktverlauf als zwei kleine Diagramme (Bauzins, Häuserpreise mit Start = 100)
  auf gemeinsamer Zeitachse, Marken für Kauf, Darlehen und Anschluss, Tabellen-Umschalter, Pfeiltasten. Während des Spiels nur
  Werte bis zum aktuellen Monat (INV-37), die Lehren erst am Ende. Leerzustand mit Grund und Lücken, wenn Reihen fehlen.
- T8 (`67ae952`): K4 „Das erste Jahr“ und K5 „Mieterhöhung rechtssicher“. Neue Lernziel-Bedingungen `NKA_ZUGEGANGEN`,
  `STEUERBESCHEID_ERHALTEN`, `MIETERHOEHUNG` (nur eigene Verlangen nach § 558 zählen, nicht die Erhöhung des Verkäufers) und
  Musterlösungs-Aktionen `NKA_ERSTELLEN`, `NKA_VERSENDEN`, `STEUER_ABGEBEN`, `MIETERHOEHUNG_VERLANGEN` mit Wartezielen.
  Abweichung: Beide Kapitel starten mit der Wohnung aus K2 und dem übernommenen Mieter (Vorlauf K2), nicht mit dem Ergebnis aus K3:
  in K3 wird zur Grenze der Mietpreisbremse vermietet, eine Erhöhung nach § 558 wäre dann jahrelang ohne Spielraum. K5 hat einen eigenen
  Szenario-Seed (`…0504`), weil der Mieter mit dem K3-Seed ablehnt (Quote geschätzt, LR-39); ablehnen kann er im Spiel weiterhin.
- T9 (`a5e3153`): `e2e/historisch.spec.ts` (H4 aus dem Lernpfad, Zins im Verlauf = Reihe, Verlauf nur bis heute, K4 und K5,
  axe hell und dunkel). Der Fall ohne Reihen läuft als Komponententest (`seiten/szenarien/Szenarien.test.tsx`, Welt ohne
  `marktreihen`), weil der E2E-Build das Datenpaket nicht tauschen kann.
- Fachprüfung (`212af5c`): Befunde von `fach-pruefer` eingearbeitet (Fristen als Spielvereinfachung benannt, Zustimmungsfrist
  nach § 558b als Lücke bei LR-39, GrESt NRW 2015 ABGELEITET, GrESt Bremen 2025 Inkrafttreten BELEGT).

## Weggelassen
- **T10 Nachkalibrierung des Marktmodells** ganz (Plan: „kann wegfallen“, dann Strang W). Die Reihen liegen jetzt vor; Z17 T2 kann
  sie nutzen.
- **T4 Schritt 2** (offene Vorhaben im Freien Spiel), siehe oben.

## Lücken
- LR-01 bis LR-03: Zins, VPI, Mieten und Häuserpreise liegen jetzt als Bundesbank-Reihen im Datenpaket, aber noch nicht im Vault
  (`40-Daten`); regionale Indizes (GREIX, vdp) fehlen, die Spielregionen folgen im Replay dem nationalen Index (in der Auswertung als
  Vereinfachung genannt). LR-04 (Baupreise) ist nicht berührt.
- LR-22: Einkommensteuertarif nur 2026; H2 und H4 erklären den Ersatz.
- LR-40: Mietrechtsverordnungen nur in der heutigen Fassung; H2 und H4 erklären den Ersatz.
- LR-39: Zustimmungsquote, Zustimmungs- und Klagefrist (§ 558b) nicht im Vault.
- LR-09: GrESt-Historie NI und HB mit Sicherheit B.
- Folge 701 ist keine Vault-Quelle; Aussagen daraus stehen als Podcast-Wiedergabe mit Zeitmarke (Status DESIGN).

## Plan-Berichtigung
- `02` Szenario-Format, Beispiel-ID: `H2-zinswende-2022` widersprach `01` §4.2 (H2 = Niedrigzins, H4 = Zinswende); jetzt `h4-zinswende`.

## Prüfungen
- `pnpm verify:kurz`: grün (218 Testdateien, 1868 Tests), Determinismus-Verbote eingehalten.
- Golden-Hashes des Freien Spiels unverändert. Neu: Golden H4 mit echten Reihen (12 Monate) und GEMISCHT-Testszenario.
- `pnpm e2e:kurz`: 227 grün, 2 übersprungen, 1 rot: `markt.spec.ts:185` (Hilfestufe im Exposé, Desktop). Der Test ist
  unbeständig (bei drei Wiederholungen 2 grün, 1 rot). Er wechselt in den Einstellungen in den Lernmodus und öffnet sofort das
  Exposé. Z19 ändert weder den Test noch Exposé, Markt oder Einstellungen. Für das Opus-Review: Wartebedingung nach dem
  Umschalten der Hilfestufe prüfen. Neu: `historisch.spec.ts` grün (8 Läufe), `lernpfad.spec.ts` grün.

## Opus-Abschlussreview (15.12.2026, Branch `claude/serene-ritchie-05u0mt`)
Geprüft: der ganze Diff `main..fa16c63` (Kern, Daten, Inhalte, Web), Plan Z19 gegen Umsetzung, Zahlen der Auswertungen gegen die
Reihen im Datenpaket (alle Angaben stimmen), H2 über 10 Jahre und H4 über den ganzen Zeitraum plus sechs Monate Modell im Kern
durchgerechnet (keine Fehler, Werte plausibel: Bauzins 2,96 % Jan. 2013, Häuserpreise 2013 bei 59 % des Stands Ende 2025),
Screenshots von Szenario-Start und Auswertung nach 51 gespielten Monaten. Behoben:
- **Grunderwerbsteuer der Bank:** Kauf und Zahlungsplan nutzten den damaligen Satz, die Bankrechnung (`bankrechnung`, Prüfung „Eigenkapital
  deckt die Nebenkosten“) aber den heutigen (NRW 2012 bis 2014: 6,5 % statt 5,0 %). Jetzt trägt der Antrag `objekt.grestMonat`, nur
  wenn der Satz vom aktuellen abweicht; freie Spiele unverändert, Golden-Hashes gleich (Test HB 2013).
- **Ende im Spiel nicht sichtbar:** Für Kapitel meldet ein Banner das Ende, für historische Szenarien nicht; die Auswertung war nur über
  Lernpfad und Szenario-Seite erreichbar. Jetzt meldet das Banner im letzten Monat des Zeitraums „Zur Auswertung“ (Test). Dazu ein
  Komponententest für die vollständige Auswertung am Ende (Lernziele, Lehren).
- **Unbeständiger E2E-Test `markt.spec.ts` (Hilfestufe):** kein Wartefehler; ist das erste Angebot je nach Seed ein Mehrfamilienhaus, heißt
  die Tabelle „Was du über das Haus weißt“. Der Test akzeptiert jetzt beide (20 Wiederholungen grün).
- Klein: Musterlösung `ERHOEHUNG_WIRKSAM` zählt wie das Lernziel nur Verlangen nach § 558; H4-Auswertung nennt die Inflationsspitze
  8,8 % für Oktober und November 2022 (Oktober lag knapp höher).

Prüfungen nach dem Review: `pnpm verify:kurz` grün (218 Dateien, 1871 Tests), `pnpm e2e:kurz` 227 grün, 2 übersprungen, rot nur der
oben behobene Test (danach einzeln 20 von 20 grün). `ux-reviewer` und `fach-pruefer` nicht erneut gestartet: der Fachprüfer lief in der
Umsetzung, die Oberfläche ist per Screenshot geprüft.

**Rest mit Zielsprint:**
- Kalkulator und Höchstpreis (`kalkuliere`, Web-Kalkulator) rechnen immer mit dem heutigen Grunderwerbsteuersatz, auch wenn du sie im
  historischen Szenario aus einem Angebot öffnest: **Z20** (Monat als Eingabe durchreichen).
- Quartalswerte des Preisindex wirken im Spiel schon zwischen zwei Stützstellen (Interpolation zur nächsten, wie im Plan vorgesehen);
  sichtbar sind Reihenwerte erst ab der Stützstelle (INV-37). Bewusst so, im Bericht genannt.
- `meta.szenario.reihenHash` wird beim Laden nicht gegen die Reihen der App geprüft (wie `meta.weltHash`): **ZQ**.
- UX-Rest aus Z18 für Z19 (Modus in Spielständen, Vorher und Nachher im Checkpoint-Dialog, `role="note"`, Lernfortschritt auf der
  Startseite, Sprintangaben in „Bereiche“) nicht aufgenommen: **ZQ**.
- T10 Kalibrierung mit echten Reihen (Strang W) und Politik im Freien Spiel (P7) wie oben.

