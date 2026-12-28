# ZP – Plattformen und Marktvergleich

**Ziel:** Du siehst, was ein Angebot wirklich wert ist: wo es überall inseriert ist, wie lange schon, wie oft der Preis fiel und was ähnliche Objekte kosten.

**Auftrag:** Henrik, 28.12.2026 („so etwas wie ImmoMetrica, Vergleich auf verschiedenen Plattformen“). Zieht T1 bis T4 aus `Z28.md` vor.
**Vorbedingungen:** ZL. **Neue Abhängigkeiten:** keine.

## Entscheidungen
1. **Erfundene Plattformen, keine Portaldaten.** Vier Orte: „Klingelschild“ (bundesweites Portal), „Schwarzes Brett“ (Kleinanzeigen, viel von privat), „Regionalzeitung“ und
   „Seite des Maklers“. Keine Namen, Logos oder Daten echter Anbieter. Welche Plattform wie oft vorkommt, ist geschätzt (LR-97).
2. **Ein Objekt, mehrere Inserate.** Inserate sind abgeleitet: Sie folgen aus Angebots-Id, Kanal, Einstellmonat und Preisverlauf, nie aus Verdecktem (INV-09). Sie stehen nicht im
   Spielstand. Neu gespeichert wird nur der Preisverlauf (`Angebot.preise`).
3. **Zwei Fallen aus der Praxis:** Ein Inserat wird nach Monaten gelöscht und neu eingestellt und trägt dann wieder „neu“. Nach einer Preissenkung zeigt eine zweite Plattform noch
   einen Monat den alten Preis.
4. **Markt = alle Plattformen zusammen, ohne Doppelte.** Wer auf eine Plattform einschränkt, sieht nur, was sie zeigt, mit ihrem Datum und ihrem Preis.
5. **Einordnung mit ähnlichen Objekten:** gleiche Region und Objektart, Fläche ± 30 %, sonst alle der Region. Nur Angaben aus Exposés, mit Anzahl. Unter fünf Vergleichen kein Urteil.
6. **Vergleich mit gleichen Annahmen** für alle Spalten (AK-S15-1). Unbekanntes heißt „unbekannt“. Kein Gesamturteil.
7. **Runde Preise:** Verkäufer nennen glatte Beträge. Ab 100.000 € auf 1.000 €, darunter auf 500 € (`offers.preis.rundung.*`). Laufende Angebote bleiben, wie sie sind.

## Aufgaben
| Block | Inhalt | Akzeptanz |
|---|---|---|
| T1 | Kern: Preisverlauf und runde Preise | Verlauf endet immer beim heutigen Preis; alte Stände laden; Goldens mit genannter Ursache |
| T2 | Kern: `inserateVon(a, monat, seed)`, Parameter `inserat.*`, `AngebotSicht.inserate` und `.preise` | Typtest INV-09; jedes öffentliche Angebot steht irgendwo; das älteste Inserat nennt den echten Beginn |
| T3 | Exposé: „Inserate und Preisverlauf“ mit Tabelle je Plattform, echte Dauer am Markt, Verlauf | Handy ohne Überlauf; Werte auch als Text |
| T4 | Exposé: Einordnung zu ähnlichen Objekten (Preis je m², Rendite) mit Streifendiagramm | Median, Anzahl, eigener Wert als Text; Tabelle |
| T5 | Markt: Filter „Plattform“, „Preis gesenkt“, „länger als 3 Monate“; Zeile nennt Dauer und Plattformen | Deep-Link; Trefferzahl |
| T6 | Marktanalyse `markt/analyse`: alle Regionen mit Preis, Miete, Rendite, Dauer, Anteil gesenkt; Punktwolke Preis gegen Rendite | sortierbar, nach Land filterbar, Klick führt in den Markt der Region |
| T7 | Vergleich `markt/vergleich?ids=`: bis zu vier Angebote, gleiche Finanzierung, „nur Unterschiede“ | echte Tabelle, Handy mit Umschalter |
| T8 | Merkliste: Preisänderung seit dem Merken, Auswahl zum Vergleich | – |
| T9 | Suchaufträge (Z28 T1, T2): anlegen aus dem Filter, eine gebündelte Nachricht je Monat | ohne Aufträge bleibt der Hash gleich |
| T10 | Browsertests, `ux-reviewer`, Bericht, STATUS | – |

## Nicht dabei
Verkauf über Plattformen, Nutzerbewertungen, Benachrichtigungen aufs Handy, echte Marktdaten.
