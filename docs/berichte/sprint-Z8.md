# Sprint Z8 Spiel IV: Vermietung, Monatsbericht, Speichern, Onboarding (Meilenstein M-B)

Umsetzung in einer Sonnet-Sitzung (Branch `claude/pensive-maxwell-eax4yn`), Plan `docs/plan/sprints/Z08.md`, je Aufgabe ein Commit
`Z08: …` (siehe `git log`). Dieser Bericht ist der Meilensteinbericht M-B. Opus-Abschlussreview, `fach-pruefer` und `ux-reviewer`
stehen noch aus (eigene Sitzung, siehe „Offen“).

## Kennzahlen (Stand Sprint-Ende)

| Kennzahl | Wert |
|---|---|
| `pnpm verify:kurz` | grün, 97 Testdateien, 844 Tests |
| `pnpm e2e:kurz` | grün, 115 bestanden (Desktop und Handy) |
| axe (WCAG 2.2 AA, hell und dunkel) | 0 schwere oder kritische Befunde, alle Routen inkl. Bestand, Review, Bericht, Spielstände |
| Abdeckung sim-core | 97,1 % Zeilen, 85,9 % Zweige (Schwelle 95 / 84) |
| Abdeckung Web | 64,8 % Zeilen, 55,6 % Zweige (Schwelle 64 / 55); Plan war 65 / 55, Zeilenziel um 0,2 Punkte knapp verfehlt |
| Abdeckung gesamt | 79,6 % Zeilen, 67,2 % Zweige |
| Mutation `src/buch/*.ts` (Stryker, einmal gelaufen) | 61,8 % gesamt, 78,8 % der abgedeckten Mutanten; `arten.ts` 100 %, `konto.ts` 42,2 % |
| Mutation `bank/`, `akquise/`, `vermietung/`, `kalkulation/` | nicht gelaufen (Zeit), Aufruf `pnpm mutation` |
| Spielstand-Schema | 4 (Fixtures v1 bis v4 laden), Datei `.immosave` mit zod und Prüfsumme |
| Usability-Test 1 | Aufgabenblatt `docs/qa/usability/test-1.md` (A1 bis A5), Durchführung offen |

## Stand je Block

| Block | Stand |
|---|---|
| T1 bis T5 Vermietung, Mieteingang, Kaution (Treuhand), Hausgeld, Monatsbericht, Liquidität | fertig |
| T6 Erklär-Karten auf allen Kennzahlen, Kauf-Review | fertig |
| T7 Speichern: `.immosave`, Keyframes, Replay | fertig |
| T8 Spielstände: speichern, exportieren, importieren, Papierkorb | fertig |
| T9 Onboarding K2 „Die erste Wohnung, geführt“ mit Coachmarks und Musterprüfung | fertig (Abweichungen unten) |
| T10 Qualitätstor: axe, Tastatur (`e2e/tastatur.spec.ts`), Meilenstein (`e2e/meilenstein-b.spec.ts`), Abdeckungsschwellen, Mutation, App-Icons, kursives Fira | fertig |
| T11 Abschluss | Bericht, STATUS, Sprintzähler; Reviews offen |

## Echte Fehler, die das Qualitätstor gefunden hat
- **Sprunglink „Zum Inhalt springen“** setzte `#inhalt` in die Adresse. Mit Hash-History ersetzt das die Route. Jetzt nur Fokus auf `<main>`.
- **Einstellungen, Löschfrage „Abbrechen“** gab den Fokus nicht an „Spiel löschen“ zurück (Knopf war während der Frage nicht im DOM). Fokus jetzt nach dem Neuaufbau.
- **Stryker** liest die tsconfig über `ts.parseConfigFileTextToJson`, das unter TypeScript 7 fehlt. Läuft nur mit `inPlace: true` (Stryker stellt die Dateien wieder her; nur mit sauberem Arbeitsstand starten).

## Abweichungen vom Plan
- Bericht-Toast bei auffälligem Monat: nur Link. Prognoseband und Anschlussfinanzierung im Bericht: Leerzustand bis Z15.
- Kontoauszug paginiert statt virtualisiert. RestschuldDiagramm liest nicht die Zeitreihe.
- Erklär-Karte O-01 (Popover, Heften) nicht umgebaut, Karte als Dialog.
- `.size-limit.json` existiert nicht (Bundle-Budget weiter offen, ZQ T9).
- Keyframes liegen im Store, nicht als A15-Pipeline-Schritt. `ImportGrund` um `REGELSTAND` erweitert. Autosave ist nicht löschbar.
- K2: kein Suchauftrag und keine `K2_START`-Nachricht; Fortschritt in `localStorage` statt der Befehle `szenarioFortschritt` und `coachmarkGesehen` (kein Schema 5).
- Rückgängig nach Neuladen nur auf Service- und Store-Ebene getestet (Monatsanfang im Envelope), nicht im E2E.
- Visuelle Regression (T10 Schritt 5) laut Risikotabelle gestrichen.
- Z7-Reste weiter offen: Haushalt in der Anfrage editierbar, „Vergleichen“ in der Merkliste.
- Der E2E zum Meilenstein nutzt einen injizierten Stand (`bestandStand.ts`) statt des ganzen Kaufwegs; der Kaufweg ist in `kauf.spec.ts`, Vermietung in `vermietung.spec.ts`, Export und Import mit gleicher Prüfsumme in `speichern.spec.ts`, Summe des Monatsberichts in `monatsbericht.spec.ts`.

## Offen für die Opus-Sitzung
- `code-review` und `simplify` über den Sprint; `fach-pruefer` über `lease.*`, `weg.*`, `review.*`, `szenario.*` und die Mieter- und Rechtstexte; `ux-reviewer` über S-03, S-07, S-21, S-23, S-27, S-28, S-42, O-01, K2.
- Mutation für `bank/`, `akquise/`, `vermietung/` laufen lassen, überlebende Mutanten beheben oder begründen; `konto.ts` mit 42 % ist der erste Kandidat.
- Lücken-Register LR-36, LR-37, LR-39, LR-41, LR-42 nachführen (Parameter sind als GESCHÄTZT markiert, Einträge stehen in `docs/plan/02-…`).
- Usability-Test 1 mit Testpersonen durchführen.

## Opus-Abschlussreview (06.12.2026)

Branch `ccr-dda6e59b-ywkrbx` (Stand von `claude/pensive-maxwell-eax4yn` gemergt). `code-review` (medium), `fach-pruefer` und
`ux-reviewer` gelaufen. `pnpm verify:kurz` grün (850 Tests), `pnpm e2e:kurz` grün bis auf einen Timing-Flake im Markt-Test,
der jetzt auf die Liste wartet.

### Behobene Fehler
| Befund | Ursache | Behebung |
|---|---|---|
| Kauf-Review meldet immer Abweichungen | Erwartung beim Beurkunden setzte das Hausgeld auf 0 und rechnete den Cashflow ohne Hausgeld, das Ist mit Hausgeld und ohne Tilgung | Erwartetes Hausgeld aus `offers.hausgeld.jeM2` × Fläche (Eigentümeranteil), ein Cashflow-Begriff auf beiden Seiten (Miete − Hausgeld − Zins − Tilgung); Migration v3→v4 rechnet alte Erwartungen nach |
| Zahlungsausfall zählte als Leerstand | Leerstand = Monate ohne Mietbuchung | Leerstand = Monate ohne Vertrag; Kennzahl in Monaten statt Euro, „1 Monat“ |
| Mietbeginn im laufenden Monat kostete die erste Miete | Einheit blieb `VERTRAG`, B06 aktivierte erst im Folgemonat | Vertrag mit Beginn ≤ Monat setzt die Einheit sofort auf `AKTIV` |
| Jahres-Keyframes fehlten bei „bis Datum“ | Store prüfte nur den Endstand | `weiter` meldet jeden Monatsschritt (`nachMonat`), der Store sammelt Keyframes |
| Krisen-Reichweite zu optimistisch | Umlagefähiges Hausgeld fehlte im Abfluss | Ganzes Hausgeld im Krisenabfluss, Fenster als Parameter `liquiditaet.krise.mittelMonate` |
| Monatsbericht: Grund einer Kennzahl passte nicht | ein gemeinsamer Grund für alle Kennzahlen | Grund je Kennzahl aus ihren Posten; fehlende Miete verweist auf `MIETE_FEHLT` |
| Einstellung „bei Auffälligkeiten“ wirkte wie „nie“, „nie“ versteckte den Link | nur `IMMER` öffnete den Bericht | Bericht öffnet bei unerwarteten Ereignissen (Miete fehlt, Konto im Minus, Kauf verloren, Zusage läuft ab); erwartete Antworten in Kauf und Bank bleiben bei der Meldung mit Link (Abweichung vom Wortlaut 03 §1.6, damit der Bericht nicht aus dem Ablauf reißt); „nie“ zeigt den Link |
| Migration v3: Objekt ohne Angebot ergab Stand ohne Einheit; verpasstes Review | `continue` statt Fehler; `faellig` in der Vergangenheit | Fehler (Import meldet `MIGRATION`); Review mit dem nächsten Monatswechsel |
| Spielstände: „geladen“ obwohl nichts geladen | Rückgabewert von `ersetzeSpiel` ignoriert | geprüft, Meldung bei laufendem Laden; Papierkorb-Tage aus `speicher.papierkorbTage` |

### UX-Review
Behoben: Seitenscroll auf dem Handy im Monatsbericht (Wasserfall 656 px) und bei 320 px in Liquidität und Kauf-Review
(Diagramme skalieren per `viewBox`, Tabellen in scrollbarem Rahmen), abgeschnittene Achsenbeschriftung, ISO-Datum im
Mietrecht-Text („Stand Dezember 2026“), „1 Monate“, Objekt-Titel „Eigentumswohnung mit 62 m², Bremen“ statt „Objekt O1“.
Offen: Reiterleiste im Objekt-Detail schneidet den letzten Reiter ohne Hinweis ab; Cent im Kontostand uneinheitlich
(Kopfzeile ohne, Onboarding mit); Bewerber- und Mietvertragsdialog nicht visuell geprüft; „Vermietung Einheit E1“ und
„Musterprüfung: Angebot 1“ zeigen noch Kennungen.

### Fachprüfung
`lease.wistrg.grenze` BELEGT, `lease.mpb.neubauAb` und `lease.zahlung.anker` ABGELEITET (IC-Vault [[Mieterhoehung]],
[[Mietausfallreserve]]), `lease.kaution.max` ABGELEITET bis eine Vault-Notiz zu § 551 BGB existiert. Lücken-Register
LR-36, 37, 39, 41, 42 nachgeführt. Für den Vault fehlen Notizen zu § 551 BGB, MPB-Zuschlag +10 % und Maklerkosten der Vermietung.

### Weiter offen
- Monatsbericht zeigt Nachrichten aus dem Monatswechsel (B-Teil, z. B. `UEBERGABE`) erst im Bericht des Folgemonats, weil
  sie mit dem neuen Monat datiert sind. Braucht eine Phase an der Nachricht (Schemaänderung), daher nicht in diesem Review.
- Z8-Spielstände (Schema 4) aus der Vorschau behalten die Erwartung mit Hausgeld 0; nur v3-Stände werden nachgerechnet.
- Mutation `bank/`, `akquise/`, `vermietung/` und `konto.ts` (42 %); K2-Fortschritt als Befehle (Schema 5); Z7-Reste
  (Haushalt in der Anfrage, „Vergleichen“); Erklär-Karte als Popover (O-01); `.size-limit.json` (ZQ T9); Usability-Test 1.

## Nachträge aus Nutzer-Feedback (06.12.2026)

Abgeglichen mit den kommenden Sprints. Was kein Sprint vorsieht, ist umgesetzt:

- Formularfeld: Fokusring nur am äußeren Rahmen, das Eurozeichen liegt innen (`fokus-am-rahmen`).
- Finanzierungsanfrage, Eckdaten: Sollzins ungefähr als Spanne über die Banken (`konditionen` je Bank), dazu die
  ungefähre Rate. Den Zins legt weiter jede Bank in ihrer Antwort fest.
- Kauf-Tracker: Solange kein Preis vereinbart ist, steht „Jetzt dran: Preis verhandeln“ mit Angebotspreis,
  Höchstpreis, Gebotsverlauf, „Gebot abgeben“ und „Finanzierung anfragen“ (parallel). Kein Schritt im Stepper ist
  dann als aktuell markiert, damit nicht „Kaufvertragsentwurf“ wie der laufende Schritt wirkt.
- Exposé: Anbieter (Makler oder privat) und Käuferprovision in Prozent und Euro.
- Posteingang und Objekt: Reiterleisten brechen um statt waagrecht zu scrollen („Chronik“ war abgeschnitten).
- Einstellungen: „Monatsabschluss im Posteingang“ mit anzeigen, nie als neu, ausblenden (Vorliebe des Geräts im
  lokalen Speicher, Spielstand unverändert).
- Markt: Block „Laufende Käufe“ mit nächstem Schritt über der Angebotsliste, Link „Deine Käufe (n laufend)“.

Nicht umgesetzt, weil größer und fachlich offen: eine **Finanzierungsbestätigung vor dem Kauf** (Vorabzusage bis
zu einem Betrag). Der Plan hat nur den Kreditrahmen in Z15. Vorschlag: in Z15 als Vorabprüfung ohne Objekt mit
aufnehmen (Bank prüft Haushalt und Eigenkapital, nennt einen Höchstbetrag mit Ablaufdatum).
