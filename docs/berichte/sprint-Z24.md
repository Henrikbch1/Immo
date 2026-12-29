# Sprint Z24: Bank vor dem Kauf

Sitzung 28.12.2026, Branch `claude/sleepy-darwin-8mrsaf`. Sprintplan `docs/plan/sprints/Z24.md`, Issue #11. Dazu gebaut: Dispo kündigen, weil die
Bank es schon empfahl, das Spiel es aber nicht konnte.

## Was sich im Spiel ändert

- **Bestätigung:** Du fragst eine Bank vor der Suche, bis zu welchem Kaufpreis sie mitgeht. Die Antwort ist ein Brief mit Rechnung, Grenze und
  Ablaufdatum. Der Betrag hängt von den Banken im Spiel ab: mit dem Standardprofil zum Start in zwei geprüften Spielen 78.000 € und
  91.000 €.
- **Bankgespräch:** „Wie viel geht?“, „Was müsste sich ändern?“ (Wunschpreis, die Bank nennt den fehlenden Betrag) und „Dispo kündigen“.
- **Markt bis Gebot:** Filter „Passt zu meiner Bestätigung“, eine Zeile im Exposé, Abstand je Gebot. Es warnt, sperrt aber nie. Das Cockpit
  erinnert einen Monat vor dem Ablauf.
- **Wirkung:** Die Bank antwortet so schnell wie möglich, und das Objekt wird seltener weggekauft. Preis und Zins bleiben gleich.
- **Kreditvermittler:** fragt drei Banken, die du selbst nicht erreichst. Ihre Angebote sind als solche gekennzeichnet.
- **Eingaben bleiben:** Finanzierungsanfrage und Bankgespräch behalten deine Eingaben beim Verlassen und Neuladen (Befund U-10).

## Umgesetzt

| Block | Commit | Inhalt |
|---|---|---|
| T1 bis T3, Kern | `8771e9f` | `bank/bestaetigung.ts`, Vermittlerbanken, zwei Befehle, vier Parameter |
| T3, T4 | `e3568ec` | Bankseite, Vermittler in der Anfrage, Glossar, Lektion 14, Kapitel 1 |
| T5 | `9ccb375` | Markt, Exposé, Gebot, Cockpit |
| T6 | `45e56b2` und Abschluss | E2E, axe, Durchsicht, Doku |

## Prüfungen

- `pnpm verify`: 297 Testdateien, 2.414 Tests, Lint, Typprüfung und Build grün. E2E, voller Lauf: 363 grün, axe über Brief, alle drei Themen,
  Gebotsdialog und Bankenwahl ohne schwere Befunde. Nach den letzten Textkorrekturen liefen `verify` und die vier betroffenen E2E-Dateien erneut grün.
- Fachprüfung (ohne Vault, gegen `research/10`): 8 Befunde zu Texten, alle eingearbeitet. Vor allem klangen Spielregeln wie allgemeine Bankpraxis.
- Goldens und Szenario-Hashes sind unverändert: Ohne die neuen Befehle verhält sich ein Spiel bis auf einen Punkt wie vorher, siehe unten.
- Property-Tests: Bleiben Preis, Darlehen und Eigenkapital im Brief, scheitert der Antrag im selben Monat nie an Haushalt oder Liquidität. Über
  1.000 Seeds sind die Vermittlerbanken im Mittel nicht großzügiger als deine beste eigene Bank.
- Durchsicht: Ein angenommenes Darlehen überholte die Bestätigung, das Wegkaufrisiko stieg dadurch wieder. Jetzt zählt es wie die Bestätigung. Das
  gilt auch ohne Bestätigung, Käufe mit frühem Kredit sind also etwas sicherer als bisher. Die Balance prüft der Nachtlauf.

## Abweichungen vom Plan

- `stand` der Bestätigung wird abgeleitet statt gespeichert. `bank.bestaetigung.dauer` entfällt: Die Antwort kommt sofort und kostet einen
  Aktionspunkt.
- „Was müsste sich ändern?“ nutzt nicht `hebel`. Ohne Objekt nannte es Auswege wie „Kaufpreis senken“, die am Wunschpreis vorbeigehen.
- „Unterlagen aktualisieren“ ist kein eigenes Thema: Ein überholter Brief sagt warum und bietet „Neu anfragen“ an.
- Trägt nur dein Bestand den Kauf, bestätigt die Bank nichts vorab. Das entscheidet sie am Objekt.

## Offen

- Das Kündigen des Dispos wirkt stark: In einem geprüften Spiel mit Standardprofil steigt der Rahmen von 108.021 € auf 160.427 €. Ursache ist der geschätzte Satz von 3,5 %
  im Monat (`bank.rahmen.belastungsquote`, LR-17). Die Seite nennt Satz und Schätzung.
- Der Dispo in der Krise (zwei Nettogehälter, 6.200 €) passt nicht zum Dispo im Haushalt (5.000 €). Das war schon so. Eine Korrektur ändert alte
  Spielstände, gehört also in Z30.
- Vergütung des Vermittlers und übliche Gültigkeit einer Bestätigung sind im Vault nicht belegt (LR-17, LR-20).
