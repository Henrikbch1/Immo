# Usability-Test 2: Onboarding für Einsteiger (Phase P6)

Stand: 15.12.2026 · Quelle: `docs/plan/03-ux-ui.md` §7.3, `docs/plan/06-roadmap.md` 6.8 · Gehört zu Sprint Z21 (Meilenstein M-E).
Protokoll: `test-2-protokoll.md`.

## Ziel

Prüfen, ob Menschen ohne Vorwissen zu Immobilien den Einstieg schaffen: ein Spiel beginnen, die erste Entscheidung
treffen, ein Angebot selbst prüfen und einen Kaufvertrag bewusst abschließen. Dazu die Zeit bis zur ersten
Kaufentscheidung. Getestet wird die App, nicht die Testperson.

## Rahmen

| Punkt | Festlegung |
|---|---|
| Personen | fünf Einsteiger: haben nie eine Immobilie gekauft oder finanziert, kennen das Spiel nicht |
| Dauer | etwa 50 Minuten je Person |
| Ort | vor Ort oder per Bildschirmfreigabe, Think-Aloud |
| Gerät | drei Personen am Laptop, zwei am Handy |
| Version | Live-Demo `https://henrikbch1.github.io/Immo/`, Build-Info der Fußzeile ins Protokoll |
| Startzustand | frisches Browserprofil oder privates Fenster: kein Spielstand, kein Lernfortschritt |
| Aufzeichnung | nur mit Einwilligung, Bildschirm und Ton, keine Kamera |
| Daten | keine echten Personendaten; das Spiel braucht keine Anmeldung und sendet nichts (keine Telemetrie, `04` §4) |

## Einwilligung (vorlesen, mündlich bestätigen lassen)

„Du testest ein Spiel zum Thema Immobilieninvestments. Wir prüfen die Bedienung, nicht dich. Du kannst jederzeit
aufhören, ohne Begründung. Ich nehme den Bildschirm und deine Stimme auf, damit ich nichts vergesse. Die Aufnahme sehen
nur die Personen, die am Spiel arbeiten, und wir löschen sie nach der Auswertung. Es werden keine Namen notiert, nur
‚Person 1‘, ‚Person 2‘. Bist du damit einverstanden?“

Ohne Ja gibt es keine Aufnahme; der Test läuft mit Notizen weiter.

## Aufgaben

| ID | Aufgabe (Wortlaut an die Testperson) | Top Task | Erfolgskriterium | Zielwert |
|---|---|---|---|---|
| A6 | „Starte ein neues Spiel und triff deine erste Entscheidung.“ | Onboarding | Spiel läuft, eine Entscheidung ist getroffen, ohne Hilfe vom Moderator | Median höchstens 2 min |
| A7 | „Prüfe Angebot 2 selbst und sag, ob du es kaufen würdest, und warum.“ | T3 | nutzt Bierdeckel und Cashflow, nennt ein Risiko | mindestens 75 % korrekte Einschätzung |
| A8 | „Mach den Kaufvertrag fertig.“ | T5 | liest den Prüfschritt, beurkundet bewusst oder geht zurück zur Bearbeitung | 0 versehentliche Beurkundungen |
| Z1 (Zusatz, wenn Zeit bleibt) | „Such dir in der Akademie eine Challenge aus und spiel sie, bis du das Ergebnis siehst.“ | Lernen | startet eine Challenge, versteht Frist und Abschluss, liest den Vergleich | Beobachtung, kein Gate |
| Z2 (Zusatz) | „Setz dir ein Ziel und sag, ob du es erreichen wirst.“ | S-37 | legt ein Ziel an, rechnet die Prognose, deutet das Band als Spanne | Beobachtung, kein Gate |

Reihenfolge A6, A7, A8, dann die Zusätze. Pro Aufgabe nur den Wortlaut vorlesen, keine Bedienhinweise geben. Bleibt die
Person länger als das Doppelte des Zielwerts hängen, Aufgabe als „nein“ werten und mit einem neutralen Hinweis („Was
würdest du als Nächstes erwarten?“) weitermachen.

Vorbereitung A7: „Angebot 2“ ist das zweite Angebot der Marktliste im neuen Spiel. Notiere vorher, welches es im
verwendeten Build ist (Titel und Kaufpreis), damit alle Personen dasselbe prüfen.

## Zeit bis zur ersten Kaufentscheidung (`06` 6.8)

Stoppuhr oder Uhr des Aufnahmegeräts, keine Messung in der App:

- **Start:** die Person klickt auf „Neues Spiel starten“.
- **Ende:** die Person gibt das erste Kaufangebot ab (Knopf im Exposé) oder sagt laut „Das kaufe ich nicht“ zu einem
  geprüften Angebot. Beides zählt als Kaufentscheidung.
- Pausen durch Rückfragen an den Moderator abziehen und im Protokoll vermerken.
- Ins Protokoll: Minuten und Sekunden, ob die Entscheidung ein Kauf oder ein bewusstes Nein war, und welche
  Prüfschritte davor genutzt wurden (Besichtigung, Unterlagen, Bierdeckel, Kalkulator).

Ein lokaler Messmodus in der App (T9 Schritt 3) ist nicht gebaut; die Stoppuhr reicht für fünf Personen.

## Messgrößen je Aufgabe

| Größe | Wie |
|---|---|
| Erfolg | ja, teilweise oder nein, nach dem Erfolgskriterium |
| Zeit | Sekunden von der Aufgabe bis zur Antwort |
| Fehlklicks | Klicks, die nicht zum Ziel führen und zurückgenommen werden |
| Hilfegebrauch | Erklär-Karte, Glossar, Mentor, Hinweise geöffnet (ja/nein, wie oft); Hilfe vom Moderator |
| Verständnis | eine kurze Rückfrage: „Was bedeutet das für dich?“ |
| SEQ | „Wie einfach war die Aufgabe?“, 1 (sehr schwer) bis 7 (sehr einfach) |

Am Ende: SUS-Kurzform (zehn Aussagen, 1 bis 5) und drei offene Fragen: Was hat gefallen, was hat gestört, was hat
gefehlt.

## Ablauf je Person

1. Begrüßung, Einwilligung, Erklärung des Think-Aloud (5 min).
2. Warm-up: Die Person schaut sich den Startbildschirm an und sagt laut, was sie sieht (3 min).
3. A6 bis A8 mit laufender Stoppuhr für die Kaufentscheidung, je Aufgabe Protokollzeile ausfüllen (30 min).
4. Zusätze Z1, Z2, wenn Zeit bleibt (bis 10 min).
5. SUS-Kurzform und offene Fragen (5 min), Dank, Hinweis auf Löschung der Aufnahme.

Henrik beobachtet und schreibt mit; die Moderation übernimmt eine Person, die das Spiel nicht gebaut hat. Gibt es nur
Henrik als Moderator, sagt er vorher an, dass er nichts erklärt.

## Schweregrade und Auswertung

Wie in Test 1 (`test-1.md`): kritisch und schwer sind Gate für die Phase P6; mittel im nächsten passenden Sprint
(Design-Durchgang ZD), leicht sammeln. Je Aufgabe Erfolgsquote, Mediane von Zeit und SEQ, Vergleich mit dem Zielwert;
für die Kaufentscheidung Median und Spanne der Zeiten. Fazit in `docs/berichte/`, offene Gate-Befunde in
`docs/STATUS.md`.
