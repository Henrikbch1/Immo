# Sprint ZR: Rundgang durch die Wohnung

Sitzung 27.12.2026, Branch `claude/project-thread-s79ix1`, PR 5. Paket 2 aus `docs/plan/13-erlebnis-und-lernen.md`, Sprintplan
`docs/plan/sprints/ZR.md`. Teil A (Kern) und Teil B (Oberfläche) liefen in einer Sitzung.

## Was sich im Spiel ändert

- **Besichtigung:** Statt eines Ergebnisses per Post bekommst du einen Termin und gehst selbst durch: 14 Stellen draußen, im Haus und in der
  Wohnung, auf den Zeichnungen oder in der Liste. Du siehst Zeichen, schaust genauer hin und streichst an. Aus deinen Anstrichen folgt die
  Kostenspanne. Der Termin kostet 3 statt 1 Aktionspunkt (Q22).
- **Ohne Rundgang:** Am Monatsende arbeitet deine Checkliste den Termin ab. Ab dem dritten eigenen Rundgang geht das auch auf Knopfdruck.
- **Mängel:** Auch die Elektrik kann defekt sein, im Mehrfamilienhaus auch Dach und Fenster. Jeder dieser Mängel kostet nach dem Kauf Geld.
- **Kein Verrat mehr:** „0 €“ nach Besichtigung oder Unterlagen gibt es nicht mehr. „Nicht angesehen“ ist nie „kein Verdacht“.
- **Aussehen (Q23):** keine Zimmerzahl als Text, Etage kurz an der Zeichnung, „Wohnung 7, 2. OG links“ statt „Einheit 7“, außerhalb der Akademie
  nur Bad und Küche.

## Umgesetzt

| Block | Commit | Inhalt |
|---|---|---|
| T7a | `1389656` | Grundriss ohne bewegliche Möbel, kurze Etage |
| T1, T2 | `08c90bf` | Parameter `rundgang.*`, Mängel an Elektrik, Fenstern, Dach mit Folgen |
| T3 | `b3a86d8` | Bauteile stehen vor dem Kauf fest |
| T4 | `403d2c5` | 14 Stellen und ihre Zeichen |
| T5, T6 | `929afac` | Befehle, Monatswechsel, Kostenspanne aus Anstrichen, Schema 11 mit Migration |
| T7 bis T9 | `7ff2dde` | Marken, Seite Rundgang, Exposé, Post, Cockpit und Bestand |
| T10 | `6b9562f` und Abschluss | Befunde aus Code-Review, Fachprüfung und UX-Review, Bericht |

## Gemessen

| Frage | Ergebnis |
|---|---|
| INV-39: mittlerer Abstand der geschätzten zur wahren Mangelsumme, 3.000 Angebote | eigener Rundgang 2.402 €, Checkliste 3.545 €, ohne Besichtigung 4.534 € |
| Gehört das erste Zeichen zu einem echten Mangel? | 1.138 von 2.298, 49,5 % (Band 40 bis 70 %) |
| Balance, Strategie „flip“, 50 Seeds, 20 Jahre: Mehrwert P10/P50/P90 | vorher −18.905/−15.260/−12.031 bp, nachher −18.905/−15.492/−11.300 bp, 0 verletzte Invarianten |

Damit die Quote ins Band fällt, sind die Fehlalarme seltener als zuerst gedacht: 3 % Hinweis und 0,5 % deutlich statt 5 % und 1 %. Alle Häufigkeiten
sind GESCHÄTZT (LR-94). Gemessen wurde nur „flip“, die übrigen Strategien laufen im Balance-Nachtlauf.

## Geänderte Goldens

`szenario-hash`, Marktreihen und zwei Prüfsummen: Ursache ist allein `meta.schemaVersion` 11. Mit 10 eingesetzt kommt der alte Hash heraus.

## Prüfungen

- `pnpm verify`: 287 Testdateien, 2.337 Tests, Lint, Typprüfung und Build grün.
- E2E, voller Lauf: 339 grün, 15 übersprungen, 4 rot. Zwei davon zeigten einen echten Fehler (die Nachricht nannte die Checkliste nie), zwei eine
  Wartebedingung im neuen Test. Nach der Korrektur liefen `rundgang`, `markt` und `folgen` grün, den vollen Lauf wiederholt die CI. axe über die
  neue Seite in hell, dunkel und kontrast ohne Befund.
- Code-Review: 8 Befunde, alle behoben. Die wichtigsten: Das Exposé meldete vor dem Rundgang schon „kein Verdacht“, nach einem Gutachten zählten
  noch alte Schätzungen, und die Versicherung zahlte ein verschlissenes Dach.
- Fachprüfung (ohne Vault): 11 Befunde. Behoben sind vor allem Sätze, die bei Elektrik zu sehr beruhigt haben oder dem ersten Zeichen widersprachen.
- UX-Review: 6 Befunde, alle behoben. Die Erklärung der Kosten steht als aufklappbarer Text unter dem Ergebnis statt als Erklär-Karte.

## Abweichungen vom Plan

- Der Kalkulator hat kein Feld für Reparaturen. Stattdessen zeigt die Besichtigung „Angebotspreis und mögliche Kosten zusammen“.
- T2 Schritt 4: Der Schaden am eigenen Dach stand schon auf der Rechnung des Eigentümers. Neu ist, dass die Versicherung ein Dach am Ende seiner
  Lebensdauer nicht zahlt (Grund `VERSCHLEISS`).
- Kauf und Rückblick prüfen Unit-Tests im Kern, nicht der Browsertest.

## Offen

- Im Mehrfamilienhaus gibt es keinen Mangel an Fassade und Leitungen. Ein Zeichen an der Fassade ist dort nur ein Eindruck.
- Die Beschreibungen der Zeichen sind allgemeine Baukunde ohne Beleg. Der Wissensblock dazu fehlt noch (Q21, LR-94). Der IC-Vault lag in dieser
  Sitzung nicht vor.
- Kellerfeuchte zählt bei der Eigentumswohnung zu deinen eigenen Kosten, obwohl der Keller meist der Gemeinschaft gehört. Die Seite sagt das dazu.
