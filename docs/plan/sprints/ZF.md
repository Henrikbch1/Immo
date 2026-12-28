# ZF – Folgen: übersehene Mängel werden echt (Paket 1 aus `13-erlebnis-und-lernen.md`)

**Ziel:** Was du vor dem Kauf nicht prüfst, holt dich nach dem Kauf ein, mit Betrag und Ursache. Wer prüft, fährt im
Mittel besser als wer blind kauft.

**Anlass (gemessen am 22.12.2026):** Dieselbe Wohnung, fünf Jahre simuliert, einmal ohne und einmal mit vier Mängeln zu je
40.000 €: Der Kontostand war auf den Cent gleich. Dazu zieht der Generator die verdeckten Mängel schon vom Angebotspreis ab.
Der blinde Käufer zahlt also einen fairen Preis, und Prüfen ist nur Kosten.

**Vorbedingungen:** Z22 auf `main`. **Neue Abhängigkeiten:** keine. **Detailgrad:** fein. **Nutzerentscheid:** Q19 (22.12.2026):
„Mit Folgen starten“.

## Lesen
- `13` §4 (Paket 1), `02` §1.9, §2.3, §2.4, §2.10, §2.11, §2.16
- Code: `angebote/logik.ts`, `akquise/{aufdeckung,verkaeufer,kaufprozess}.ts`, `gebaeude/{engine,bauteile,hazard}.ts`,
  `weg/versammlung.ts`, `bewertung/{wertkern,sichten}.ts`, `projektion/objektDetail.ts`

## Entscheidungen
1. **Preis nach dem sichtbaren Zustand.** Angebotspreis und Reservationspreis rechnen ohne die verdeckten Mängel. Der
   Verkäufer nennt sie nicht, also stehen sie nicht im Preis. Der Wegkauf rechnet weiter mit dem wahren Wert: Andere Käufer
   prüfen, Angebote mit Mängeln bleiben länger liegen.
2. **Ein Haus, eine Wahrheit.** Der Mangel „Gewerk“ und die „Sonderumlage“ nennen ein Bauteil (`Mangel.bauteil`). Nach dem
   Kauf ist genau dieses Bauteil fällig, und der Austausch kostet den Betrag des Mangels.
3. **Zustand am Objekt.** `Objekt.maengel` führt je Mangel den Stand `VERDECKT`, `BEKANNT`, `AKUT` oder `ERLEDIGT`. Fehlt das
   Feld (Spielstände vor diesem Sprint), gilt das alte Verhalten ohne Folgen.
4. **So kommt es heraus:**

| Mangel | Wann | Folge | Erledigt durch |
|---|---|---|---|
| Gewerk | Schlüsselübergabe (Typenschild, Baujahr) | fälliges Bauteil, erhöhte Ausfallrate, E-26 | Austausch des Bauteils |
| Feuchte | Monatswurf, im Winter häufiger | Mangelanzeige des Mieters, Minderung | Sanierung (`mangelBeheben`) |
| Sonderumlage | erste Versammlung nach dem Kauf | Beschluss, Einzug nach MEA | Einzug der Umlage |
| Baulast | erstes Gebot beim Verkauf | Wert sinkt um die Baulast | bleibt |
| Mietrückstand | Schlüsselübergabe | Alte Schuld bleibt beim Verkäufer (§ 566 BGB), der Mieter zahlt auch bei dir schlechter | Mahnwesen (Z9) für neue Rückstände |

5. **Rückblick mit Ursache.** Beim Entdecken kommt einmal eine Nachricht. Sie nennt den Prüfschritt, der den Mangel gezeigt
   hätte, und ob du ihn gemacht hast. Nur wahre Sätze, kein Vorwurf.
6. **Gutachter vor dem Kauf** als dritter Prüfschritt (Matrix in `02` §2.4). Papier belegt Alter und Beschlüsse, der Besuch
   zeigt den Zustand: Die Unterlagen nennen den Sanierungsbedarf nur noch als Spanne, belegt wird er vom Gutachter.
7. **Belegte Mängel verhandeln.** Der Reservationspreis sinkt um einen Anteil der belegten Kosten. Ein bloßer Verdacht zählt
   nicht.
8. **Wert nach deinem Wissen.** Bestand, Portfolio und Jahresabschluss ziehen nur Mängel ab, die du kennst. Am Ende einer
   Partie kommt alles auf den Tisch, damit Unwissen keine Punkte bringt.

Häufigkeiten, Raten und Kosten bleiben GESCHÄTZT (LR-12, LR-43, neu LR-91). Im IC-Vault gibt es dazu keine Zahlen.

## Aufgaben
- **T1** Dieser Plan, `02` nachziehen (§2.3, §2.4, §2.10, §2.11, §2.16, LR-91).
- **T2** Preis nach sichtbarem Zustand, Bauteil am Mangel, `Objekt.maengel`, Gebäude und WEG aus derselben Wahrheit.
- **T3** Engine `maengel/`: Entdecken, Feuchte, Rückblick, `mangelBeheben`, Baulast beim Verkauf, Mietrückstand der ETW.
- **T4** Prüfart `GUTACHTER`, getrennte Stärken der Prüfschritte.
- **T5** Verhandlungshebel mit belegten Mängeln.
- **T6** Marktwert nach Wissen, Kassensturz am Ende.
- **T7** Oberfläche: dritter Prüfschritt, Mängel am Objekt mit Behebung, Nachrichten, Hinweis im Gebot.
- **T8** Invariante INV-38 „Prüfen lohnt sich“ als Test, Balance-Lauf, Goldens mit Ursache, Bericht, STATUS.

## Definition of Done
- Das Experiment vom Anlass zeigt jetzt einen Unterschied, Zahl im Bericht.
- INV-38 grün: gleicher Seed, gleiche Kaufregel, einmal mit und einmal ohne Prüfung.
- INV-09 bleibt grün: Kein verdeckter Mangel steht in einer Projektion, bevor er entdeckt ist.
- Alte Spielstände laden und laufen ohne Folgen weiter.
- `pnpm verify` und `pnpm e2e:kurz` grün.
