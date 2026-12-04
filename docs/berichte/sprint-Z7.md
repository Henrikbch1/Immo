# Sprint Z7 – Spiel III: Bank, Finanzierung, Kaufprozess (Umsetzung läuft)

Umsetzung in einer Sonnet-Sitzung (Branch `claude/dreamy-mccarthy-1staph`), Plan `docs/plan/sprints/Z07.md`.
Ausgangsstand: Z6 auf `main` (`21479ac`); ZQ-Rest (T1, T2, T3, T5, T9) ist weiter offen und nicht Teil dieses Sprints.

## Stand (je Block ein Commit, Übergabe für die nächste Sitzung)

| Block | Commit | Stand / Abweichung |
|---|---|---|
| T1 Schema 3, Buchungsarten, Merkliste | siehe `git log` | fertig. `Merkmal += BELEIHUNGSWERT` zieht in T5 um (dort wird es erst gebraucht; die Oberfläche iteriert über `MERKMALE`). `Spielstand.bank.banken` ist nach der Migration leer, T2 füllt sie über `bankenErzeugen`. |
| T2 Bankrechnung K31 bis K35, Profile, Konditionen | siehe `git log` | fertig. `bank.einmalzahlung.anrechnung` entfällt (keine Einmalzahlungen im Spieler bis Z8), `bank.unterlagen.pflicht` ist eine Konstantenliste in `pruefe.ts` statt Parameter, Booleans und Aufzählungen als 0/1-Parameter. Profilparameter alle in `bank/parameter.ts` (BELEGT laut Tabelle 02 §2.6, sonst GESCHÄTZT mit LR-17/18/42). `bank.sehrGuteBonitaet.reserve`, `bank.angebot.gueltigMonate`, `bank.rueckfrage.verzugMonate` stehen schon dort (T4 nutzt sie). Banken B1 bis B3 entstehen in `neuesSpiel` und in der Migration v2 nach v3 aus dem Seed. |
