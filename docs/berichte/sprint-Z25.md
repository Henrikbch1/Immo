# Sprint Z25: Unterlagen selbst lesen

**Stand Teil A (Rechenkern und Texte), 28.12.2026.** Branch `claude/sleepy-darwin-8mrsaf`, Sprintplan `docs/plan/sprints/Z25.md`, Issue #12.
Teil B (Oberfläche, T7 bis T11) steht aus. Der Sprintzähler bleibt bis dahin auf Z24.

## Was sich im Spiel schon ändert

- **Zwei Schritte statt einem:** Angeforderte Unterlagen kommen zuerst als Dokumente an. Einen Monat später meldet deine Checkliste das Ergebnis. Bis Teil B die
  Seite zum Lesen bringt, dauert es also **einen Monat länger**, bis Miete, Fläche und Mängel in der Akte stehen. Für die Bank zählen die Unterlagen
  schon bei der Lieferung.
- **Exposés klingen verschieden:** Jeder der sechs Werbesätze hat drei Fassungen. Dasselbe Angebot klingt immer gleich.
- **Papier und Bestand passen zusammen:** Miteigentumsanteil, Wirtschaftsplan, Rücklage, Mietbeginn und letzte Mieterhöhung stehen schon mit dem Angebot fest und
  gelten nach dem Kauf unverändert. Bisher entstanden sie erst danach.
- **Exposé:** Die Baulast steht nicht mehr als Eintrag im Grundbuch da. „Kein Mangel belegt“ erscheint erst, wenn jemand die Unterlagen gelesen hat.
- **Glossar:** Miteigentumsanteil, Wirtschaftsplan, Baulast, Dienstbarkeit.

## Fertig im Kern, sichtbar erst mit Teil B

- Der Stapel: bis zu neun Dokumente für eine Wohnung, bis zu sechs für ein Haus, 33 Arten von Stellen mit 99 Sätzen und einer Erklärung je Urteil.
- Lesen, Anstreichen und Abschließen als Befehle, mit Rückgängig für Anstriche.
- Nur wer selbst liest, erfährt das echte Hausgeld, den Anteil an der Rücklage und die letzte Mieterhöhung.
- Überlesenes nach Q27: im Lernmodus sofort, in Standard und Profi erst nach dem Kauf oder wenn das Angebot weg ist.

## Umgesetzt

| Block | Commit | Inhalt |
|---|---|---|
| T1 | `1d659c6` | Regeln in `02`, `dokument.*` in der Registry, INV-40, LR-96 |
| T2 | `ba21ecd` | `wegVorKauf`, `vorgeschichteVorKauf` |
| T3 | `28a8922` | `dokumente/stapel.ts` |
| T4 | `05ad1ae` | drei Befehle, Lieferung und Checkliste, Schema 12 |
| T5 | `7f9d582` | Anstriche in der Akte, `dokumenteSicht` |
| T6 | `f7375c1`, `8e926a0` | Texte, Exposé-Fassungen, Glossar, Fachprüfung |

## Behobener Fehler

**Spielstände aus Z16 bis ZF ließen sich nicht mehr laden.** Seit dem Rundgang (ZR) fehlte Schema 10 in der Liste bekannter Versionen, der Speicher wies solche Stände als
unbekannt ab. Die Liste ergibt sich jetzt aus der aktuellen Version, ein Test prüft jede.

## Prüfungen

- **INV-40, 3.000 Wohnungen:** So weit liegt der erwartete Überschuss im Mittel neben der Wahrheit: nach dem Exposé rund 45 € im Monat, nach der Checkliste rund 12 €, nach
  sorgfältigem Lesen 0 €.
- **INV-09:** Ungeöffnete Dokumente erscheinen nur mit ihrer Art, offene Stapel nie mit einem Urteil. Zwei Lücken fielen beim Testen auf und sind zu: Eine Fehlermeldung
  verriet, ob es eine Stelle gibt, und das Urteil zur Rücklage verriet die Maßnahme im Protokoll.
- **Texte:** Über 2.000 Angebote hat jede Stelle einen Text für ihr Urteil, jeder Platzhalter wird gefüllt, alle Fassungen nennen dieselben Angaben.
- **Alles grün:** 2.461 Unit-Tests, Langlauf (39), Lint, Typprüfung, Build. E2E, voller Lauf: 361 grün, 2 rot. Rot war derselbe Test auf Desktop und Handy (Spielfluss in
  `markt.spec.ts`): Er erwartete die Dokumente einen Monat zu spät. Korrigiert, danach alle 12 Tests dieser Datei grün.
- **Balance**, Mehrwert gegenüber Nichtstun im Median, vor und nach Teil A: schnell weiterverkaufen −160,1 % und −161,1 %, kaufen und halten 56,7 % und 56,7 %, mit viel Kredit 27,2 % und 27,6 %. Alle Grenzen eingehalten, keine Invariante verletzt.

## Geänderte feste Werte, mit Ursache

- **Vier feste Hashes** (`szenario-hash.test.ts`, `marktreihen.test.ts`, zwei in `pruefsumme.test.ts`): allein wegen der Versionsnummer 12. Mit 11 eingesetzt ergeben dieselben
  Stände die alten Hashes.
- **Szenarien K5, C3 und C4** haben einen neuen festen Seed (`c2c2…012d` statt `…0124`). Die Wohnung im alten Fall hat jetzt eine frische Erhöhung des Verkäufers, die Aufgabe
  wäre nach § 558 BGB nicht mehr lösbar gewesen.
- **Checkliste einen Monat später:** Unit- und Browsertests warten jetzt darauf.

## Abweichungen vom Plan

- Die letzte Mieterhöhung ist nur wichtig, solange sie dich noch sperrt, das ist etwa jede dritte. Sonst heißt es „gut zu wissen“, weil sie nur noch bei der Kappungsgrenze zählt.
- Ein ausgeglichenes Mietkonto und eine leere Einheit haben eigene Sätze statt „0 € sind offen“.
- `platzhalter` steht nicht in den Textdateien. Der Test liest sie aus den Sätzen.
- Kleine Texte im Exposé (T8) sind vorgezogen, sonst hätte es zwischen Lieferung und Checkliste Falsches behauptet.

## Fachprüfung

Ohne IC-Vault, gegen `docs/research/11` bis `13` und die Gesetzestexte §§ 558, 566, 1090, 1191, 1192 BGB und §§ 16, 19, 24, 28 WEG. 16 Befunde, 15 eingearbeitet, vor allem zu sichere
Aussagen bei Grundschuld, Sonderumlage, Kleinreparaturen und Baulast. Nicht übernommen: Bayern kennt keine Baulasten, dort liegt aber keine der 23 Spielregionen. Kommt eine dazu,
muss `LASTEN` das unterscheiden (Hinweis steht im Glossar).

## Offen

- § 1018 BGB (Grunddienstbarkeit) konnte ich nicht am Gesetzestext prüfen, die Seite brach ab. Die Sätze dazu bleiben bei „in der Regel“.
- Ob eine Kleinreparaturklausel auch eine Obergrenze je Jahr braucht, ist nicht belegt. Die Texte sagen dazu nichts.
- Wie oft etwas in solchen Unterlagen steht und welche Beträge üblich sind, ist geschätzt (LR-96).
- Für Teil B: Zahlen in die Sätze einsetzen (`fuelle`, der Name des Platzhalters sagt die Einheit), Bauteile über `BAUTEIL_GENITIV`, Dienstbarkeit und Grundschuld auf der neuen Seite
  verlinken (`OFFEN` in `fachbegriffe.ts` ist mit zehn Einträgen voll).
- **Nächster Schritt:** Teil B ab T7, vorher Skill `frontend-design` laden.
