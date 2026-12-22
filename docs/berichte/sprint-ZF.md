# Sprint ZF: Folgen, übersehene Mängel werden echt

Sitzung 22.12.2026, Branch `claude/keen-fermi-k3klw2`. Paket 1 aus `docs/plan/13-erlebnis-und-lernen.md`, Auftrag „Mit Folgen
starten“ (Q19). Sprintplan `docs/plan/sprints/ZF.md`.

## Vorher und nachher (gemessen)

Dieselbe Wohnung, fünf Jahre simuliert, Kontostand mit Mangel gegen ohne Mangel:

| Mangel | Vorher | Nachher, Mangel zu 15.000 €, vier Seeds, nichts repariert |
|---|---|---|
| Sonderumlage | 0 € | 12.006 bis 18.023 € |
| Heizung | 0 € | 0 bis 3.392 € laufende Folgekosten |
| Feuchte | 0 € | 0 bis 2.985 € Mietminderung (0 €, solange die Wohnung leer steht) |
| Baulast | 0 € | 0 € auf dem Konto, mindert aber den Verkaufspreis |

Lohnt sich Prüfen? 2.787 Eigentumswohnungen in Bremen, Mittel je Wohnung:

| Schritt | Kosten | Nachlass in der Verhandlung |
|---|---|---|
| Unterlagen (ohne Makler) | 150 € | 1.020 € |
| Gutachter | 500 € | 2.186 € |
| alle drei Schritte | 700 € | 3.206 € |

Der mittlere Schaden liegt bei 4.007 €. Die Beträge hängen an geschätzten Häufigkeiten und Kosten (LR-12, LR-91).

## Umgesetzt

| Block | Commit | Inhalt |
|---|---|---|
| T1 bis T6 Kern | `d947148` | Preis nach sichtbarem Zustand, Bauteil am Mangel, Engine `maengel/`, Gutachter als dritter Prüfschritt, Verhandlungshebel, Marktwert und Jahresabschluss nach deinem Wissen |
| T7 Oberfläche | `d6fde08` | Prüfschritte als Zeilen statt Karten, Bereich „Mängel“ im Objekt, Nachrichten mit Rückblick, Option „Belegte Mängel ganz abziehen“ im Gebot |
| T8 Abschluss | `ZF: Abschluss …` | INV-38, LR-91, Plan `02`, Balance-Lauf, Bericht |

## Geänderte Goldens und feste Fälle

- **Hash GEMISCHT und H4:** Beide Stände wurden feldweise verglichen (GEMISCHT). Geändert sind nur `angebote.*.preisCent` und
  das neue Feld `wahr.maengel[].bauteil`. Zufallsströme und Marktreihen sind gleich.
- **Feste Seeds K1 bis K5 und C3 bis C5:** Mit der neuen Preisbildung kostete die Wohnung aus Kapitel 2 mehr, und keine Bank
  sagte zu (429 € Puffer fehlten). Statt die Bankregeln zu lockern, haben die Fälle neue Seeds. In Kapitel 2 belegen die
  Unterlagen jetzt eine Sonderumlage, das passt zum Lerntext. Laufende Spiele behalten ihre Wohnung und ihre Hinweise; nur die
  Musterlösung daneben rechnet dann schon mit dem neuen Fall.

## Prüfungen

- 2.252 Unit-Tests in 274 Dateien, Lint, Typprüfung und Build grün.
- E2E, voller Lauf: 314 grün, 14 übersprungen (nur für ein Gerät gedacht oder das Design-Inventar), 4 rot. Die vier waren zwei Tests auf zwei
  Geräten mit alten Erwartungen: „6 von 7 Merkmalen“ (die Unterlagen belegen den Sanierungsbedarf nicht mehr) und ein
  Vergleich der Navigation samt Zahl offener Nachrichten. Nach der Anpassung liefen die betroffenen und benachbarten Dateien
  grün (50 Tests); den vollen Lauf wiederholt die CI. Neu: `folgen.spec.ts` mit drei Wegen, axe ohne Befund.
- Balance-Gate mit 60 Seeds (hochhebel 10 Seeds, 10 Jahre): alle Bänder eingehalten, 0 verletzte Invarianten.
- Balance-Nachtlauf mit 20 Seeds: S3 „Klumpen verliert stärker als Streuung“ warnte. Mit 80 Seeds hält S3 (P10 Klumpen −4.861 bp,
  Streuung −1.428 bp). Der Abstand ist aber kleiner als vor ZF (−18.198 bp gegen +387 bp), im Nachtlauf beobachten.
- Kein Agent für Fachprüfung oder UX-Review eingesetzt; Sichtprüfung mit Screenshots (Desktop und Handy, hell und dunkel).

## Abweichungen vom Plan

- Die Mietminderung bei Feuchte läuft bis zur fertigen Sanierung; ein bekannter, noch nicht sichtbarer Schaden mindert nichts.
- INV-37 war schon vergeben, die neue Invariante heißt INV-38. Die neue Lücke ist LR-91.

## Offen

- Alle Häufigkeiten, Fristen und Kosten der Mängel sind GESCHÄTZT. Im IC-Vault steht dazu nichts; dafür braucht es Q21.
- Objekte aus älteren Spielständen bekommen keine Folgen, ihr Bereich „Mängel“ fehlt.
- Der Mangel „Gewerk“ ist immer die Heizung. Fenster, Elektrik und Dach folgen mit dem Rundgang (Paket 2).
- Lektion und Lernhinweise zu Mängeln gehören zu Paket 6.

## Abnahme-Checkliste

1. Neues Spiel, Angebot in Bremen öffnen: Unter „Prüfen“ stehen drei Zeilen, der Gutachter kostet 500 €.
2. Nach dem Bericht steht der Sanierungsbedarf „laut Gutachter“ in der Tabelle, belegte Mängel erscheinen im Gebot als Abzug.
3. Ohne Prüfung kaufen: Nach der Übergabe kommt bei einer alten Heizung die Nachricht „Die Heizung ist am Ende“.
4. Bestand, Objekt, Überblick: Der Bereich „Mängel“ sieht mit und ohne verdeckten Mangel gleich aus.

## Nächster Sprint

Paket 2 aus `13`: Rundgang durch die Wohnung (Sprintplan noch zu schreiben), vorher Q20 bis Q22 klären.
