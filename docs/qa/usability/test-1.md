# Usability-Test 1: Vertical Slice (Phase P3)

Stand: 05.12.2026 · Quelle: `docs/plan/03-ux-ui.md` §7.3 · Gehört zu Sprint Z8 (Meilenstein M-B).

## Ziel

Prüfen, ob eine Person ohne Vorwissen im Spiel zurechtkommt: Überblick gewinnen, eine Entscheidung treffen, ein Objekt
prüfen, eine Bankabsage verstehen und eine Kennzahl erklären. Getestet wird die App, nicht die Testperson.

## Rahmen

| Punkt | Festlegung |
|---|---|
| Personen | Henrik (Auftraggeber) und ein bis zwei weitere Personen, die das Spiel nicht kennen |
| Dauer | etwa 45 Minuten je Person |
| Ort | vor Ort oder per Bildschirmfreigabe, Think-Aloud |
| Gerät | Desktop (Laptop) und, wenn möglich, ein Handy |
| Version | die Live-Demo `https://henrikbch1.github.io/Immo/`, Build-Info der Fußzeile im Protokoll notieren |
| Startzustand | neues Spiel über „Die erste Wohnung, geführt“; für A4 ein vorbereiteter Spielstand mit abgelehnter Finanzierungsanfrage |
| Aufzeichnung | nur mit Einwilligung (siehe unten), Bildschirm und Ton, keine Kamera |
| Daten | keine echten Personendaten; das Spiel braucht keine Anmeldung |

## Einwilligung (vorlesen, mündlich bestätigen lassen)

„Du testest ein Spiel zum Thema Immobilieninvestments. Wir prüfen die Bedienung, nicht dich. Du kannst jederzeit
aufhören, ohne Begründung. Ich nehme den Bildschirm und deine Stimme auf, damit ich nichts vergesse. Die Aufnahme sehen
nur die Personen, die am Spiel arbeiten, und wir löschen sie nach der Auswertung. Es werden keine Namen notiert, nur
‚Person 1‘, ‚Person 2‘. Bist du damit einverstanden?“

Ohne Ja gibt es keine Aufnahme; der Test läuft mit Notizen weiter.

## Aufgaben

| ID | Aufgabe (Wortlaut an die Testperson) | Top Task | Erfolgskriterium | Zielwert |
|---|---|---|---|---|
| A1 | „Finde heraus, wie es dir finanziell geht und was dringend ist.“ | T1 | nennt Liquidität oder Reichweite und die offene Entscheidung | mindestens 90 % Erfolg, unter 30 s |
| A2 | „Triff die offene Entscheidung im Posteingang.“ | T2 | wählt eine Option, erkennt Standardfolge und Frist | mindestens 90 %, keine Fehlklicks auf „OK“ |
| A3 | „Finde ein Objekt mit positivem Cashflow nach Steuern und prüfe es.“ | T3 | nutzt Linse oder Filter, öffnet den Kalkulator | mindestens 80 %, unter 3 min |
| A4 | „Finde heraus, warum die Bank abgelehnt hat.“ | T4 | benennt die Kennzahl oder den Code (zum Beispiel Rate oder Nettoeinkommen) und eine Gegenmaßnahme | mindestens 80 % Erfolg in unter 60 s |
| A5 | „Was ist die Zahl ‚Netto-Cashflow‘ und woraus besteht sie?“ | T1 | öffnet die Erklär-Karte, nennt mindestens zwei Posten | mindestens 85 %, unter 20 s |

Reihenfolge A1 bis A5. Pro Aufgabe nur den Wortlaut vorlesen, keine Bedienhinweise geben. Bleibt die Person länger als
das Doppelte des Zielwerts hängen, Aufgabe als „nein“ werten und mit einem neutralen Hinweis („Was würdest du als
Nächstes erwarten?“) weitermachen.

## Messgrößen je Aufgabe

| Größe | Wie |
|---|---|
| Erfolg | ja, teilweise oder nein, nach dem Erfolgskriterium |
| Zeit | Sekunden von der Aufgabe bis zur Antwort |
| Fehlklicks | Klicks, die nicht zum Ziel führen und zurückgenommen werden |
| Hilfegebrauch | Erklär-Karte, Glossar, Hinweise geöffnet (ja/nein, wie oft); Hilfe vom Moderator |
| Verständnis | eine kurze Rückfrage: „Was bedeutet das für dich?“ |
| SEQ | „Wie einfach war die Aufgabe?“, 1 (sehr schwer) bis 7 (sehr einfach) |

Am Ende: Zufriedenheit mit der SUS-Kurzform (zehn Aussagen, 1 bis 5) und drei offene Fragen: Was hat gefallen, was hat
gestört, was hat gefehlt.

## Ablauf je Person

1. Begrüßung, Einwilligung, Erklärung des Think-Aloud (5 min).
2. Warm-up: Die Person schaut sich den Startbildschirm an und sagt laut, was sie sieht (3 min).
3. Aufgaben A1 bis A5, je Aufgabe Protokollzeile ausfüllen (30 min).
4. SUS-Kurzform und offene Fragen (5 min).
5. Dank, Hinweis auf Löschung der Aufnahme (2 min).

Henrik moderiert die ersten Durchgänge nicht selbst, sondern beobachtet und schreibt mit; die Moderation übernimmt eine
Person, die das Spiel nicht gebaut hat. Gibt es nur Henrik als Moderator, sagt er vorher an, dass er nichts erklärt.

## Protokollvorlage (eine Zeile je Aufgabe und Person)

| Person | Aufgabe | Erfolg | Zeit (s) | Fehlklicks | Hilfegebrauch | Verständnis | SEQ | Auffälligkeiten (Screen-ID, Zitat) |
|---|---|---|---|---|---|---|---|---|
| P1 | A1 | | | | | | | |
| P1 | A2 | | | | | | | |
| P1 | A3 | | | | | | | |
| P1 | A4 | | | | | | | |
| P1 | A5 | | | | | | | |

Weitere Personen als eigene Blöcke darunter. Browser, Gerät, Build-Info und Datum je Person oben festhalten.

## Schweregrade

| Grad | Bedeutung | Folge |
|---|---|---|
| kritisch | Aufgabe nicht lösbar oder Datenverlust | Gate: muss vor dem Phasenende behoben sein |
| schwer | Aufgabe gelingt nur mit Hilfe oder falsch | Gate: muss vor dem Phasenende behoben sein |
| mittel | Umweg, Verwirrung, Fehlklick, Aufgabe gelingt | im nächsten passenden Sprint beheben |
| leicht | Schönheit, Wortwahl, kleine Unstimmigkeit | sammeln, bei Gelegenheit beheben |

Jeder Befund wird als Issue mit Screen-ID geführt (zum Beispiel „S-08: Standardoption nicht erkannt, schwer“).

## Auswertung

- Je Aufgabe: Erfolgsquote, Mediane von Zeit und SEQ, Vergleich mit dem Zielwert.
- Alle Befunde nach Schweregrad sortiert, kritische und schwere zuerst, je mit Screen-ID und Zitat.
- Kurzes Fazit in `docs/berichte/` und Verweis in `docs/STATUS.md`, welche Gate-Befunde offen sind.
