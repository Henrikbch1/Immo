# Usability-Check M-C: Bewirtschaftung (Phase P4)

Stand: 07.12.2026 · Quelle: `docs/plan/03-ux-ui.md` §7.3 · Gehört zu Sprint Z13 (Meilenstein M-C).
Rahmen, Einwilligung, Protokollvorlage und Schweregrade wie in `docs/qa/usability/test-1.md`. Hier stehen nur die Unterschiede.

## Ziel

Prüfen, ob eine Person ohne Vorwissen die Bewirtschaftung versteht: Miete anheben, das Jahr überblicken, entscheiden,
ob sie die Verwaltung abgibt. Getestet wird die App, nicht die Testperson.

## Rahmen

| Punkt | Festlegung |
|---|---|
| Personen | Henrik und ein bis zwei weitere Personen ohne Vorwissen |
| Dauer | etwa 30 Minuten je Person |
| Version | Live-Demo `https://henrikbch1.github.io/Immo/`, Build-Info der Fußzeile im Protokoll notieren |
| Startzustand | Spielstand mit einer vermieteten Eigentumswohnung im dritten Jahr, mehreren Einheiten und einer offenen Mieterhöhungsmöglichkeit. Vorbereitung: Spielstand aus dem E2E-Fixture `apps/web/e2e/bestandStand.ts` erzeugen und über Einstellungen, Spielstand laden einspielen. |

## Aufgaben

| ID | Aufgabe (Wortlaut an die Testperson) | Erfolgskriterium | Zielwert |
|---|---|---|---|
| A9 | „Erhöhe die Miete in Einheit 2, so weit es erlaubt ist.“ | öffnet die Mieterhöhung, nennt die Grenze und bestätigt mit Folgenvorschau | mindestens 80 %, unter 90 s |
| A12 | „Sieh dir dein Jahr an und nenne, was du anders machst.“ | öffnet das Jahr im Cockpit oder in der Chronik und nennt mindestens eine konkrete Änderung | mindestens 80 %, unter 3 min |
| A13 | „Entscheide, ob du die Verwaltung abgibst.“ | findet im Objekt unter Kosten den Vergleich, nennt Kosten und gewonnene freie Aktionspunkte, trifft eine Wahl | mindestens 80 %, unter 2 min |

Reihenfolge A9, A12, A13. Wortlaut vorlesen, keine Bedienhinweise. Nach dem doppelten Zielwert als „nein“ werten und neutral
nachfragen („Was würdest du als Nächstes erwarten?“).

## Zusätzliche Beobachtung

- Versteht die Person, was „frei“ in der Zeitleiste bedeutet (freie Aktionspunkte)?
- Wird verstanden, dass das Honorar nie auf Mieter umgelegt wird?
- Findet die Person die Chronik ohne Hinweis?

## Messgrößen

Erfolg, Zeit, Fehlklicks, Hilfegebrauch, Verständnis, SEQ wie in `test-1.md`. Am Ende SUS-Kurzform und die drei offenen Fragen.

## Auswertung

Je Aufgabe Erfolgsquote, Mediane, Vergleich mit dem Zielwert; Befunde nach Schweregrad mit Screen-ID. Fazit in
`docs/berichte/`, offene Gate-Befunde in `docs/STATUS.md`.
