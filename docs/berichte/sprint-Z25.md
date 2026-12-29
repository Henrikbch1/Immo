# Sprint Z25: Unterlagen selbst lesen

**Fertig, 28.12.2026.** Branch `claude/sleepy-darwin-8mrsaf`, Sprintplan `docs/plan/sprints/Z25.md`, Issue #12. Der Kaufvertragsentwurf (T9) ist wie vorgesehen
herausgenommen und kommt nach Z27, dem Notartermin.

## Was du jetzt tun kannst

- **Lesen und anstreichen:** Die Unterlagen liegen als Stapel auf einer eigenen Seite. Du öffnest ein Dokument und streichst Stellen an, der Strich steht in Karmin am Rand.
  Solange der Stapel offen ist, verrät nichts, was zählt.
- **Abschließen:** Danach steht an jedem Anstrich, ob er wichtig war und warum. Beim Protokoll rechnet die Seite deinen Anteil an der Maßnahme vor.
- **Nicht lesen:** Öffnest du bis zum Monatsende nichts, geht deine Checkliste den Stapel durch. Das echte Hausgeld, die Rücklage und die letzte Mieterhöhung findet sie nicht.
- **Damit arbeiten:** Das Exposé nennt den Stand des Stapels und zu jedem Mangel die Fundstelle. Kalkulator und Höchstpreis rechnen mit dem gelesenen Hausgeld. Im Gebot
  steht dein Beleg („Protokoll, Tagesordnungspunkt 3“).
- **Vor dem Notar:** Fehlende, ungelesene oder offene Unterlagen stehen als Risiko da. Gesperrt wird nichts.
- **Rückblick:** Kommt nach dem Kauf ein Mangel heraus, sagt die Nachricht, wo er stand und was du mit der Stelle gemacht hattest.
- **Keller:** In einer Eigentumswohnung sitzt Feuchte nur noch in Bad und Außenecke. Ein Zeichen im Keller gehört der Gemeinschaft und ist ein Verdacht auf eine Umlage.

## Zum Abnehmen

Auf der Live-Demo ist jedes Spiel anders. In den Browsertests liefert das Spiel mit Seed `5eed0000000000000000000000000a01` beim Angebot `A-R02-320-3` (Bremerhaven, 56,52 m²)
nach einem Monat ein Protokoll mit vertagter Maßnahme.

1. Fordere zu drei oder vier Wohnungen die Unterlagen an und schalte einen Monat weiter. Cockpit, Post und Exposé führen dich zum Stapel.
2. Lies Protokoll und Wirtschaftsplan, streiche an, schließe ab: Zu jedem Anstrich steht ein Urteil, das Hausgeld steht in der Tabelle „Was du weißt“.
3. Lass einen Stapel liegen: Einen Monat später hat ihn die Checkliste abgearbeitet, das Hausgeld bleibt unbekannt.
4. Starte den Kauf und gib ein Gebot ab: Der Dialog nennt deinen Beleg.

## Was sich nebenbei ändert

- **Zwei Schritte statt einem:** Angeforderte Unterlagen kommen zuerst als Dokumente an. Lässt du sie liegen, dauert es einen Monat länger als früher, bis Miete, Fläche und
  Mängel in der Akte stehen. Für die Bank zählen die Unterlagen schon bei der Lieferung.
- **Exposés klingen verschieden:** Jeder der sechs Werbesätze hat drei Fassungen. Dasselbe Angebot klingt immer gleich.
- **Papier und Bestand passen zusammen:** Miteigentumsanteil, Wirtschaftsplan, Rücklage, Mietbeginn und letzte Mieterhöhung stehen schon mit dem Angebot fest und
  gelten nach dem Kauf unverändert. Bisher entstanden sie erst danach.
- **Exposé:** Die Baulast steht nicht mehr als Eintrag im Grundbuch da. Hast du selbst gelesen und nichts angestrichen, steht genau das da und nicht „kein Verdacht“.
- **Handy:** Lange Wörter in der Tabelle „Was du weißt“ trennen sich. Bei 320 und 360 px lief die Seite sonst 21 px über den Rand.
- **Glossar:** Miteigentumsanteil, Wirtschaftsplan, Baulast, Dienstbarkeit.

## Der Kern dahinter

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
| T7 | `c1d304c` | Seite Unterlagen |
| T8 | `087a297` | Exposé, Akte, Cockpit, Post, Kalkulator, Gebot |
| T9 | entfällt | Kaufvertragsentwurf, jetzt nach Z27 |
| T10 | `Z25: Rückblick …` | Rückblick mit Fundstelle, Risiken vor dem Notar, Keller |
| T11 | `Z25: Browsertests …` | `unterlagen.spec.ts`: Ablauf, Checkliste, 320 px, Tastatur, axe in drei Themen |

## Behobener Fehler

**Spielstände aus Z16 bis ZF ließen sich nicht mehr laden.** Seit dem Rundgang (ZR) fehlte Schema 10 in der Liste bekannter Versionen, der Speicher wies solche Stände als
unbekannt ab. Die Liste ergibt sich jetzt aus der aktuellen Version, ein Test prüft jede.

## Prüfungen

- **INV-40, 3.000 Wohnungen:** So weit liegt der erwartete Überschuss im Mittel neben der Wahrheit: nach dem Exposé rund 45 € im Monat, nach der Checkliste rund 12 €, nach
  sorgfältigem Lesen 0 €.
- **INV-09:** Ungeöffnete Dokumente erscheinen nur mit ihrer Art, offene Stapel nie mit einem Urteil. Zwei Lücken fielen beim Testen auf und sind zu: Eine Fehlermeldung
  verriet, ob es eine Stelle gibt, und das Urteil zur Rücklage verriet die Maßnahme im Protokoll.
- **Texte:** Über 2.000 Angebote hat jede Stelle einen Text für ihr Urteil, jeder Platzhalter wird gefüllt, alle Fassungen nennen dieselben Angaben.
- **Teil B, alles grün:** 2.483 Unit-Tests, 375 Browsertests im vollen Lauf, Lint, Typprüfung, Build. Die Balance ist auf die Ziffer gleich wie nach Teil A.
- **Teil A, alles grün:** 2.461 Unit-Tests, Langlauf (39), Lint, Typprüfung, Build. E2E, voller Lauf: 361 grün, 2 rot. Rot war derselbe Test auf Desktop und Handy (Spielfluss in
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
- Das Urteil ohne Betrag heißt kurz „Gut zu wissen“. „Stimmt“ ist je Stelle formuliert, etwa „Passt zu deiner Rechnung“.
- Nach dem Abschluss gibt es eine Übersicht „Was deine Anstriche wert sind“. Sie stand nicht im Plan, sonst müsstest du jedes Dokument einzeln öffnen.
- Der Rückblick kennt einen fünften Fall: angestrichen, aber den Stapel vor dem Kauf nicht abgeschlossen.
- `ux-reviewer` läuft erst nach den nächsten Arbeitspaketen, zusammen mit deren Seiten. Bis dahin gibt es meine eigene Sichtprüfung am Bild (hell, dunkel, Handy) und axe.

## Fachprüfung

Ohne IC-Vault, gegen `docs/research/11` bis `13` und die Gesetzestexte §§ 558, 566, 1090, 1191, 1192 BGB und §§ 16, 19, 24, 28 WEG. 16 Befunde, 15 eingearbeitet, vor allem zu sichere
Aussagen bei Grundschuld, Sonderumlage, Kleinreparaturen und Baulast. Nicht übernommen: Bayern kennt keine Baulasten, dort liegt aber keine der 23 Spielregionen. Kommt eine dazu,
muss `LASTEN` das unterscheiden (Hinweis steht im Glossar). **Erledigt mit ZL am selben Tag.**

## Offen

- § 1018 BGB (Grunddienstbarkeit) konnte ich nicht am Gesetzestext prüfen, die Seite brach ab. Die Sätze dazu bleiben bei „in der Regel“.
- Ob eine Kleinreparaturklausel auch eine Obergrenze je Jahr braucht, ist nicht belegt. Die Texte sagen dazu nichts.
- Wie oft etwas in solchen Unterlagen steht und welche Beträge üblich sind, ist geschätzt (LR-96).
- Spielstände aus der Zeit des Rundgangs (ZR), in denen Feuchte einer Wohnung im Keller zu sehen war: Der Rückblick ordnet das Zeichen jetzt der Gemeinschaft zu.
