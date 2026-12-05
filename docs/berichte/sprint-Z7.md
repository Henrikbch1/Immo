# Sprint Z7 – Spiel III: Bank, Finanzierung, Kaufprozess 

Umsetzung in einer Sonnet-Sitzung (Branch `claude/dreamy-mccarthy-1staph`), Plan `docs/plan/sprints/Z07.md`.
Ausgangsstand: Z6 auf `main` (`21479ac`); ZQ-Rest (T1, T2, T3, T5, T9) ist weiter offen und nicht Teil dieses Sprints.

## Stand (je Block ein Commit, Übergabe für die nächste Sitzung)

| Block | Commit | Stand / Abweichung |
|---|---|---|
| T1 Schema 3, Buchungsarten, Merkliste | siehe `git log` | fertig. `Merkmal += BELEIHUNGSWERT` zieht in T5 um (dort wird es erst gebraucht; die Oberfläche iteriert über `MERKMALE`). `Spielstand.bank.banken` ist nach der Migration leer, T2 füllt sie über `bankenErzeugen`. |
| T2 Bankrechnung K31 bis K35, Profile, Konditionen | siehe `git log` | fertig. `bank.einmalzahlung.anrechnung` entfällt (keine Einmalzahlungen im Spieler bis Z8), `bank.unterlagen.pflicht` ist eine Konstantenliste in `pruefe.ts` statt Parameter, Booleans und Aufzählungen als 0/1-Parameter. Profilparameter alle in `bank/parameter.ts` (BELEGT laut Tabelle 02 §2.6, sonst GESCHÄTZT mit LR-17/18/42). `bank.sehrGuteBonitaet.reserve`, `bank.angebot.gueltigMonate`, `bank.rueckfrage.verzugMonate` stehen schon dort (T4 nutzt sie). Banken B1 bis B3 entstehen in `neuesSpiel` und in der Migration v2 nach v3 aus dem Seed. |
| T4 Bankentscheidung `pruefe`, `maxDarlehen`, `hebel` | siehe `git log` | fertig. Abweichungen: (1) `NEBENKOSTEN_NICHT_FINANZIERBAR` ist harter Mangel (research/10 führt es nur als Hinweis, damit wäre ein Darlehen über Kaufpreis plus Nebenkosten möglich; gefunden von INV-14). (2) `maxDarlehen` deckelt bei verlangtem Eigenkapital zusätzlich auf Kaufpreis × (1 − Wunschquote), sonst wäre das Gegenangebot selbst ablehnungsreif (INV-11 Property). (3) `pruefe` rechnet das Eigenkapital immer als Kaufpreis + Nebenkosten − Darlehen, `ekEinsatzCent` der Eingabe dient nur der Anzeige. Abdeckung `bank/` nicht messbar (`@vitest/coverage-v8` fehlt, ZQ T1). |
| T3 Kaufprozess-Automat und Pipeline | siehe `git log` | fertig (ein Commit statt zwei). Neu: `akquise/{deal,verkaeufer,kaufprozess}.ts`, `dealSicht`/`zahlungsplan` in `select.ts`, Befehle `dealStarten`, `kaufangebot`, `gegenangebotAnnehmen`, `beurkunden`, `dealAbbrechen`, Schritte A07 und B06, Invariante `deal-konsistent`. Abweichungen: (1) `validieren`/`anwenden` bekommen optional die `Welt` (Reservationspreis braucht `wertKern`, Nebenkosten das Bundesland); der Store reicht `weltDerApp()` durch. (2) `reservationspreis` nimmt zusätzlich den Wurf `u` und die Parameter. (3) Der Notarentwurf (Unterzustand TERMIN) entsteht in B06, nicht in A07, weil der Spieler am Monatsanfang schon beurkunden können muss. (4) Annehmen im Entscheidungsdialog (`ereignisEntscheiden` mit `annehmen` auf `VERKAEUFER_ANTWORT`) ruft denselben Code wie `gegenangebotAnnehmen`. (5) Beurkundete Angebote sperrt der Markt (`gesperrt`), `acq.wegkauf.verhandlungsBonus` senkt die Wegkaufrate bei Käufen mit Gebot. (6) `erwartung` enthält nur Miete (bestes Wissen) und Kapitaldienst der Zusage, nicht umlagefähiges Hausgeld folgt mit Z8. (7) `acq.dauer.knkNachBeurkundung` = 1 (Widerspruch 02/03 aufgelöst: KNK einen Monat nach Beurkundung, Fälligkeit des Kaufpreises 1 bis 2 Monate danach; 02 und 03 angeglichen). Alle neuen `acq.*`-Parameter: Dauern GESCHÄTZT (LR-13), Nachlass je Phase GESCHÄTZT (LR-14), Rest DESIGN (Vorschlag Z7). Offen für T5: Kaufpreis ohne Darlehen belastet das Konto voll, `ANTRAG`-Ereignis und `antragIds`/`darlehenId` setzt die Bank-Engine. |
| T5 Bank-Engine | siehe `git log` | fertig. Neu: `bank/{antrag,engine}.ts`, Befehle `kreditanfrage`, `unterlagenNachreichen`, `kreditangebotAnnehmen`, `kreditangebotAblehnen`, `antragEingabe`, `darlehenSicht`, Schritte A05 (Auszahlung im Monat der Kaufpreisfälligkeit, ab Folgemonat Zins und Tilgung) und A07 (Entscheidung, Ablauf, Löschen von Zusagen zu beendeten Käufen), Merkmal `BELEIHUNGSWERT` (Quelle `BANK`, nur Anzeige). Reihenfolge: `bankEngine` steht vor `akquiseEngine`, damit die Auszahlung vor dem Kaufpreis bucht. Abweichungen: (1) `kreditanfrage` kennt kein `'VERMITTLER'` und keine AP (kommt mit dem Vermittler in P5). (2) Antworten kommen im Monat `antwortMonat` (Nachricht im Antwortmonat, entschieden in A07 des Vormonats); `RUECKFRAGE` verlängert um `bank.rueckfrage.verzugMonate` ab `unterlagenNachreichen`. (3) Der Antrag friert den Basiszins als `basiszinsBp` ein, `pruefe` bekommt daraus den 10-Jahres-Bauzins zurückgerechnet (kein neues Schemafeld). (4) Kalte Betriebskosten für Profil A: Hausgeld × `weg.umlagequote`. (5) `bestand` im Antrag ist leer, die Portfoliobetrachtung (PS7) fehlt bewusst (Z8). (6) Nachrichten: `BANK_ANTWORT` und `BANK_RUECKFRAGE` stoppen; Annehmen oder Ablehnen im Entscheidungsdialog (`ereignisEntscheiden`) ruft denselben Code wie die Befehle. (7) Zinsbindungsende wird in Z7 nicht ausgewertet (Prolongation P5). (8) Kaufpreis ohne Darlehen belastet das Konto voll (Folgen laut 02 §2.6 und §2.17 später). Bank deckt Ist-Miete nur auf, wenn der Mietvertrag unter den Unterlagen ist. Golden grün: 100.000 € zu 2 %/2 % nach 120 Monaten 77.880 € ± 1 €, Kaufnebenkosten 189.000 € ergeben 10.395 € und 3.780 €. |

| T6 Undo, Vorschau, Katalog | `git log` | fertig. Undo = Monatsanfangs-Snapshot plus Replay ohne letzten Befehl, Barrieren über `KATALOG`; `vorschau` wendet auf einer Kopie an (Hash vorher gleich nachher). |
| T7 bis T8 Oberfläche S-16/S-17, O-04, O-05 | `git log` | fertig (Finanzierungsanfrage, Entscheidung, Prüfschritt, Posteingang-Ziele). |
| T9 Kauf (S-18, S-19), Merkliste | `21d6ec4` | fertig: Gebotsdialog, Tracker mit 9 Schritten, Zahlungsplan, Käufe-Liste, Merkliste mit Notiz. |
| T10 E2E | `8a0c72a` | fertig: `kauf`, `finanzierung`, `merkliste`, `a11y` (Desktop und Handy). |

## Abschluss (T11)

`pnpm verify:kurz` grün (61 Dateien, 637 Tests), `pnpm e2e:kurz` grün (77 bestanden). Code-Review (medium): 7 Befunde,
1 behoben (Fehlertext im Rücktrittsdialog), 1 nicht zutreffend (Darlehen kennen nur ZUGESAGT und AUSGEZAHLT), 5 bewusst
offen (siehe unten).

### Abweichungen und offene Punkte
- ~~Gebotsdialog nutzt `Dialog` direkt; `Entscheidungsdialog` ungenutzt.~~ Behoben in der Opus-Nacharbeit.
- Haushaltszeilen in der Anfrage sind nur lesbar. „Vergleichen“ in der Merkliste fehlt. (Beides weiter offen, Z8.)
- Vorkaufsrecht und Vormerkung sind nur Information, ohne Modellereignisse.
- Reserve = 3 Monate Lebenshaltung: DESIGN, jetzt Parameter `spieler.reserve.monate`. ~~Höchstpreis ignoriert offene Zahlungen
  paralleler Käufe.~~ Behoben in der Opus-Nacharbeit.
- ~~Schnellannahme im Posteingang umgeht den Prüfschritt.~~ Behoben in der Opus-Nacharbeit.
- ~~Offene Absage- oder Zusage-Nachrichten blockieren „Weiter“.~~ Absagen und Angebote nach einer Annahme halten nicht mehr an.
- ~~Das Standardprofil S1 bekommt von allen Banken eine Absage.~~ Falsch: Ursache war der Seed, dahinter ein Cent-Fehler im
  Gegenangebot. Kauf-E2E läuft jetzt mit S1 (Opus-Nacharbeit).
- Echter Fehler gefunden und behoben: Objektunterlagen wurden nicht mitgeschickt (`vorhanden`), die Bank fragte immer zurück.
- Formularentscheidung: react-form mit zod; Bundle-Größe nicht separat gemessen.
- Einstieg 250 KB gzip (Budget 180 KB, vorher 223 KB): Rest ist ZQ T9 (sim-core-Barrel, Start).
- Zielzins-Bandprüfung und DESIGN-Vorschläge aus T3 stehen in den Parameterkommentaren.
- Widerspruch KNK (02 gegen 03) aufgelöst: `acq.dauer.knkNachBeurkundung` = 1 Monat.
- ~~Undo-Replay prüft Befehle nicht erneut mit `validieren`.~~ Behoben in der Opus-Nacharbeit.

## Übergabe

Z7 ist abgeschlossen. Nächster Sprint: ZQ-Rest, danach Z8. Hinweise zur Pipeline aus der früheren Übergabe gelten weiter:
- Befehle laufen über `validieren`/`anwenden(stand, b, welt)`; Oberflächen lesen nur `dealSicht`, `zahlungsplan`,
  `darlehenSicht`, `spielerSicht`, nie `deal.verdeckt`.
- Für Kerntests: Muster `start()` aus `akquise/kaufprozess.test.ts` und `bank/engine.test.ts`.

## Fachprüfung (Subagent, 20 Befunde)

Behoben im Code und in Texten:
- **Wohnkosten doppelt gezählt** (Befund 1): Die Lebenshaltung des Profils enthält die Warmmiete, die Bank addierte die
  Wohnkosten noch einmal. Jetzt geht `lebenshaltung − wohnkosten` in die Bankrechnung (`bank/antrag.ts`).
- Texte angepasst: Beschäftigung, Schufa, Vollfinanzierung (20 bis 30 Prozent als üblicher Wunsch), Liquiditätspuffer
  (Praxisempfehlung statt Banknorm), „finanziert“ statt „beleiht“, Eigentum und Nutzen-Lasten-Wechsel, Rücktritt und
  Rückzieher „im Spiel“, Fälligkeit „geschätzt“.

Offen, für den Lücken-Register und eine Parameterrunde (ZQ-Rest oder Z8):
- Flags und Stände: Profil A hat Stand 2021-04 (Befund 12); `bwFaktor` B und `ekQuoteWunsch` B ABGELEITET (13, 14);
  `minJahreSelbststaendig` B DESIGN (15); Hinweis zur Belastungsquote ohne 2 bis 5 Prozent (16); Zielband als effektiv
  benennen (17); Angebotsgültigkeit und Rückfrageverzug DESIGN, Spreads GESCHÄTZT (18); `weg.umlagequote` enthält Heizung
  (19); Euro-Spannen der Auskünfte unbelegt, Zwischenphasen ABGELEITET (20).
- Profil A ist faktisch keine 100-Prozent-Finanzierung (Befund 2, DESIGN-Auflösung des Vault-Widerspruchs, in 02 §2.6
  dokumentieren). Vormerkung und Fälligkeitsmitteilung ohne Vault-Beleg (LR-15 erweitern).
- Kleinigkeiten: `PROBEZEIT`/`BEFRISTET` entstehen für Spieler nie (toter Text), die geerbte Bestandsimmobilie (S5) zählt
  in der Bankrechnung nicht (PS7), zwei Gründe zum selben Sachverhalt bei Nebenkosten, LR-51 nur im Hinweistext.

## Nacharbeit nach UX-Review (05.12.2026)

Der UX-Review (25 Befunde, `ux-reviewer`) ist in dieser Sitzung abgearbeitet. `pnpm verify:kurz` grün (637 Tests),
`pnpm e2e:kurz` grün (77). Der Kauf-E2E war schon vor der Nacharbeit rot (Stand nach der Fachprüfung: weitere Banken
antworten später und halten „Weiter“ an); Hilfe `raeumeBankAntwortenAuf` und zwei Texte angepasst.

Behoben (Nummer = Befund):
- **1, 7, 8 Tracker:** Zahlungsplan ist eine Liste (Wann und Was über dem Betrag), kein Seitenscroll bei 320 px (E2E
  prüft es). Karte „Jetzt dran“ mit Primärknopf oben, erledigte und wartende Schritte eine Zeile mit „Details“, je Schritt
  „Was passiert hier?“. Zeiten als „zwischen Juli und September 2027“, Status für Screenreader „Status: erledigt. Stand: …“.
- **2, 3, 4 Bankentscheidung:** Karten nach Ergebnis sortiert (Zusage, Gegenangebot, Rückfrage, Absage, Bank prüft). Kopf je
  Ergebnisart („Hauptgrund“, „Die Bank bietet weniger an, weil“, „Zur Zusage“). Neuer Hebel `DARLEHEN_ERHOEHEN` im Kern
  (Liquiditätsabsage: mehr Darlehen, weniger Eigenkapital); `EK_ERHOEHEN` heißt jetzt „mehr Erspartes auf dem Konto“.
  „Überschuss +0,00 €“ entfällt. Beim Gegenangebot fehlt der Hebel „Darlehen senken“ (das ist das Angebot).
- **5, 6, 16, 20, 21 Entscheidung und Anfrage:** Objektname statt „Kauf D1“, Zurück-Link, Hinweis Prüfzins und Kaufpreis der
  Anfrage, Link „Im Kalkulator durchrechnen“, Lektion als Hinweis „später“. Laufende Anfrage zeigt ihre Eckdaten nur lesbar,
  „neu anfragen“ erst nach der Antwort. Haushaltstabelle mit Spalte „Unterschied“. Vergleich mit einem Angebot ohne
  „Nur Unterschiede“. Minuszeichen U+2212 jetzt im `@immo/ui`-Formatter.
- **9 Käufe-Liste:** ohne Einigung „Noch kein Preis vereinbart“ und keine Zahlungen, dazu Erwartet und offenes Risiko.
- **10, 11 Prüfschritt:** Titel „Kaufvertrag über … beurkunden?“, Doppelungen weg, Offene Punkte vor Vorher/Nachher.
  Vorher/Nachher ohne Nullzeilen, einheitlich ohne Cent, Reichweite jetzt nach allen Zahlungen.
- **12, 13, 14 Merkliste:** Namen mit Objekt („Entfernen: …“), Fokus nach Entfernen auf die Überschrift, Notizfeld mobil volle
  Breite, Stern als Umschaltknopf mit gleichbleibendem Namen und `aria-pressed`. „Vergleichen“ als Hinweis „später“.
- **15, 24 Gebot:** Satz repariert, Fokus im Gebotsfeld, Grund im Fuß, Warnsymbol, während einer offenen Runde kein zweiter
  Primärknopf (nach Ablehnung „Neu bieten“).
- **17, 18, 19, 23:** Microcopy Unterlagen, Banken-Hinweise je Bank im Vergleich (Prüfzins, Eigenkapital, Puffer), „später“
  statt Sprintname, Einheit „% im Jahr“ umbricht nicht, Absage im Posteingang mit Knopf „Absage der Bank zur Kenntnis nehmen“.
- **25 (fachlich):** Ursache geklärt: Die Bank rechnet mit dem Preis der Anfrage (Einigung oder letztes Gebot), die Liste zeigt
  den aktuellen Angebotspreis. Die Entscheidungsseite nennt jetzt den Kaufpreis der Anfrage. Fachprüfung (`fach-pruefer`)
  nicht erneut gelaufen.

Bewusst nicht geändert oder offen:
- **22 Toast:** bleibt (O-07 verlangt mindestens 8 Sekunden). Der Rückgängig-Knopf in der Zeitleiste bleibt bis zum
  Monatswechsel (Z7 T6).
- **8 Abweichung mit Grund (AK-S19-2), „Zahlungsplan exportieren“, Notiz am Kauf:** fehlen; brauchen Modell (Erwartung gegen
  Ist je Schritt) und gehören zu Z8 (Kauf-Review).
- **6 Haushalt editierbar (WCAG 3.3.7), Einzelposten:** weiter 4 aggregierte Zeilen, nur lesbar (Z8).
- **17 Zeitbedarf je Unterlage, 5 „Unterlagen nachreichen“ außerhalb der Rückfrage, „keine Bank finanziert“:** offen.
- **AK-S19-4 (Warnung unter Reserve):** Logik und Text sind da (`unterReserve`), im Review nicht ausgelöst.

## Opus-Nacharbeit (05.12.2026)

Eigene Sitzung ohne Subagenten. Alle offenen Befunde aus Abschluss, Fachprüfung und UX-Review durchgegangen. `pnpm verify:kurz`
grün (649 Tests), `pnpm e2e:kurz` grün (77 Tests).

Kern (`sim-core`):
- **S1 kann kaufen (Abnahme 2).** Die Behauptung „S1 bekommt von allen Banken eine Absage“ war falsch, Ursache war der Seed.
  Dabei zwei echte Fehler gefunden: Ein Gebot in ganzen Euro traf eine Forderung mit Cent nie (der Verkäufer machte ein
  Gegenangebot über denselben Euro-Betrag), und ein Gegenangebot unter dem eigenen Gebot wurde nicht als Einigung gewertet.
  Beides behoben mit Tests. Kauf-E2E läuft mit S1 (`SEED_KAUF_S1`).
- **„Weiter“ hält nur noch an, wo eine Entscheidung nötig ist:** Absagen stoppen nicht, nach Annahme eines Angebots stoppen
  die anderen Angebote desselben Kaufs nicht mehr.
- **Undo-Replay** prüft jeden Befehl mit `validieren` und meldet `UNGUELTIG` statt einer Ausnahme.
- **Fachbefunde:** Status je Bankprofil (B: `bwFaktor`, `ekQuoteWunsch` ABGELEITET, `minJahreSelbststaendig` DESIGN),
  `gueltigMonate` und `verzugMonate` DESIGN, Stand Profil A, Marktphasen ABGELEITET, Hinweise zu Belastungsquote,
  Zielband (Effektivzins), Umlagequote; Nebenkosten-Grund nicht doppelt; LR-15 (Vormerkung, Fälligkeitsmitteilung) und
  LR-51 (Lebenshaltung) ergänzt; §2.6 in `02-simulationsmodell.md` mit Flags je Profil.
- **Reserve** als Parameter `spieler.reserve.monate` (DESIGN), genutzt in Tracker und Cockpit.

Oberfläche:
- **AK-S17-5:** Ein Bankangebot wird überall nur über den Prüfschritt angenommen (`AnnahmePruefschritt`, auch im
  Posteingang), Fokus startet auf „Zurück zur Bearbeitung“.
- **O-04 Entscheidungsdialog** ist jetzt im Einsatz: Gebot (Angebotspreis, Höchstpreis, eigener Betrag mit Monatseffekt) und
  Prüfschritte im Exposé (Kosten, Zeit, Risiko, was du lernst, Vorschau). Sperrgrund statt stummer Sperre.
- **AK-S17-2:** Sagen alle Banken ab und hilft kein Hebel, steht da „Mit diesem Profil finanziert keine Bank dieses Objekt“
  mit Hinweis auf ein günstigeres Objekt.
- **AK-S19-2:** Der Tracker zeigt Abweichungen mit Grund (späte Zusage nach Rückfrage, anderer Kaufpreis als in der
  Bankrechnung).
- **Parallele Käufe:** Höchstpreis und Liquiditätswarnung ziehen offene Zahlungen anderer Käufe ab.
- **Zeitbedarf je Unterlage** (S-17 Schritt 3) aus den Parametern.

Weiter offen (Z8): Haushalt editierbar (WCAG 3.3.7) mit Einzelposten, „Vergleichen“ in der Merkliste, „Unterlagen
nachreichen“ außerhalb einer Rückfrage, „Zahlungsplan exportieren“ und Notiz am Kauf, Vorkaufsrecht und Vormerkung als
Modellereignisse, PROBEZEIT/BEFRISTET in PS1 (wird mit S6 wirksam). Fachprüfung nicht erneut gelaufen.
