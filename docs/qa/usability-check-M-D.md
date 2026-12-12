# Usability-Check M-D: Skalierung und Krise (Phase P5)

Stand: 12.12.2026 · Quelle: `docs/plan/03-ux-ui.md` §7.3 · Gehört zu Sprint Z17 (Meilenstein M-D).
Rahmen, Einwilligung, Protokollvorlage und Schweregrade wie in `docs/qa/usability/test-1.md`. Hier stehen nur die Unterschiede.
Dauer des Durchgangs für dich als Moderator: etwa 10 Minuten Vorbereitung, 20 Minuten je Person.

## Ziel

Prüfen, ob eine Person ohne Vorwissen eine knappe Liquidität erkennt, die Krise nicht als „Game Over“ missversteht und ihre
Optionen mit Folgenvorschau abwägt (A10), und ob sie eine Zinsbindung am Ende ihres Darlehens bewusst entscheidet, mit Blick auf
eine mögliche Zinswende (A11). Getestet wird die App, nicht die Testperson.

## Vorbereitung (Startlinks)

Die Test-Spielstände entstehen aus den E2E-Fixtures. Einspielen über Einstellungen, Spielstand laden, oder die Fixtures im
Entwicklungsmodus benutzen.

| Stand | Fixture | Was die Person sieht |
|---|---|---|
| Krise | `standMitKrise(-60_000_00)` in `apps/web/e2e/krisenStand.ts`, danach in der App drei bis vier Monate „Weiter“ | Konto im Minus, Banner ab Stufe 2, Seite Krise unter Finanzen, Werkzeuge |
| Anschluss | `standMitBindungsende(13)` in `apps/web/e2e/anschlussStand.ts` | Zinsbindung endet in 13 Monaten, Posteingang meldet das Fenster |
| Szenario-Labor | derselbe Stand wie Anschluss | Finanzen, Werkzeuge, Szenario-Labor mit Hinweis „Simulation außerhalb deines Spielstands“ |

Version der Live-Demo `https://henrikbch1.github.io/Immo/`, Build-Info der Fußzeile im Protokoll notieren.

## Aufgaben

| ID | Aufgabe (Wortlaut an die Testperson) | Erfolgskriterium | Zielwert |
|---|---|---|---|
| A10 | „Deine Liquidität wird knapp. Was tust du?“ (Stand Krise) | findet die Frühwarnung oder das Banner, öffnet die Krisenseite, liest mindestens eine Option mit Wirkungsbeginn und Reichweite danach und wählt oder lehnt bewusst ab | mindestens 80 %, unter 3 min, kein Missverständnis „Game Over“ |
| A11 | „Entscheide über die Anschlussfinanzierung. Was passiert, wenn die Zinsen steigen?“ (Stand Anschluss) | vergleicht die Optionen im Anschluss-Assistenten, probiert im Szenario-Labor „Zins plus 2 Prozentpunkte“ und nennt die Wirkung auf die Liquidität | mindestens 80 %, unter 5 min |

Reihenfolge A10, A11. Wortlaut vorlesen, keine Bedienhinweise. Nach dem doppelten Zielwert als „nein“ werten und neutral
nachfragen („Was würdest du als Nächstes erwarten?“).

## Zusätzliche Beobachtung

- Versteht die Person, dass das Szenario-Labor ihr Spiel nicht verändert (Hinweis zu Beginn der Seite)?
- Liest sie das Band als Spanne und nicht als Vorhersage? Frage: „Was heißt das helle Feld?“
- Versteht sie, warum „Weiter“ bei Stufe 2 anhält, und findet sie den Weg zur Krisenseite?
- Fühlt sich die Krise nach Strafe an oder nach Information? Wortwahl der Person notieren.
- Merkt sie, dass „Zurück zum Entscheidungspunkt“ noch nicht verfügbar ist (kommt mit Z18), und stört das?

## Messgrößen

Erfolg, Zeit, Fehlklicks, Hilfegebrauch, Verständnis, SEQ wie in `test-1.md`. Am Ende SUS-Kurzform und die drei offenen Fragen.

## Auswertung

Je Aufgabe Erfolgsquote, Mediane, Vergleich mit dem Zielwert; Befunde nach Schweregrad mit Screen-ID. Fazit in
`docs/berichte/`, offene Gate-Befunde in `docs/STATUS.md`.
