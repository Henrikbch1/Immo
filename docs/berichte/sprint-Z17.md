# Sprint Z17 – Skalierung IV: Marktpfad v2, Stresstest, Krisen-Flow und Meilenstein M-D

Status: **in Arbeit** (Umsetzungssitzung Sonnet, 12.12.2026, Branch `claude/epic-euler-miunk5`, Start auf dem Stand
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
