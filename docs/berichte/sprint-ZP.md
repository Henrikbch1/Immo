# Sprint ZP – Plattformen und Marktvergleich

28.12.2026, Branch `claude/sleepy-darwin-8mrsaf`. Plan: `docs/plan/sprints/ZP.md`. Auftrag von Henrik vom selben Tag („so etwas wie ImmoMetrica“).

## Ergebnis
- **Vier erfundene Plattformen.** Ein Objekt steht auf einer oder mehreren, der Markt zeigt es trotzdem nur einmal, mit dem echten Beginn. Zwei Fallen aus der Praxis sind dabei:
  gelöschte und neu eingestellte Inserate, die frisch aussehen, und Plattformen, die nach einer Senkung noch den alten Preis zeigen.
- **Preisverlauf.** Jede Preissenkung bleibt gespeichert. Das Exposé zeigt Verlauf und Inserate und sagt, was das für dein Gebot heißt.
- **Preis im Vergleich.** Preis je m² gegen ähnliche Angebote der Region, als Streifen mit Tabelle. Unter fünf Vergleichen gibt es kein Urteil.
- **Markt:** Filter nach Plattform, Preissenkung, Dauer und Rendite, Sortierung „Günstig im Vergleich“ und „Am längsten am Markt“.
- **Angebote vergleichen (S-15).** Bis zu vier nebeneinander, mit demselben Eigenkapital, Zins und derselben Tilgung. Der beste Wert je Zeile steht als Wort da.
- **Marktanalyse.** Alle 60 Regionen mit Preis, Miete, Rendite, Dauer und Anteil gesenkter Preise, sortierbar und nach Land, dazu Preis gegen Rendite als Punktwolke und die
  Plattformen im Vergleich.
- **Suchaufträge (S-12).** Aus dem Filter gespeichert, höchstens fünf. Je Monat und Auftrag eine Nachricht, auch wenn ein Angebot erst durch eine Senkung passt. Auf Wunsch hält das
  Spiel an, wenn du mehrere Monate weiterspielst.

## Behobene Fehler
- **Der Kalkulator rechnete ohne Maklerprovision** (3,57 % bei Wohnungen, 5,95 % bei Häusern) und mit 280 € Hausgeld für jede Größe. Betroffen waren auch Höchstpreis und
  Musterprüfung. Jetzt gilt die Provision des Angebots und ein Richtwert nach Fläche.
- **Seiten mit Suchparametern luden beim ersten Aufruf ohne Vorladen.** React meldete das als Fehler in der Konsole. Der Router lädt sie jetzt wie die übrigen vorab.

## Abweichungen vom Plan
- Die Nachricht kommt je Auftrag, nicht eine für alle: So führt sie direkt zu den passenden Angeboten.
- Der Suchauftrag kennt keine Zimmerzahl und keine Finanzierungsbestätigung. Beim Speichern steht dabei, welche Filter nicht übernommen werden.

## Technik
- Inserate sind abgeleitet und stehen nicht im Spielstand (`packages/sim-core/src/inserate/`). Gespeichert sind `Angebot.preise` und `Spielstand.suchauftraege`, beide optional, ohne
  neues Schema.
- **Vergleichswerte der Tests neu:** Angebotspreise sind jetzt glatte Beträge. Mit der alten Rundung und ohne `preise` kommen alle alten Hashes wieder heraus.
- Suchaufträge ändern den Markt nicht, ein Test vergleicht beide Läufe.

## Prüfungen
@@PRUEFUNG@@

## Offen
- LR-97: Wie oft Objekte mehrfach oder neu inseriert werden, ist geschätzt.
- Der IC-Vault lag nicht vor.
- Z28 T5 bis T9 (guter Schnitt vermietet sich besser).
