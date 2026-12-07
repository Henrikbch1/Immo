# Sprint Z11 Bewirtschaftung III: Gebäude, Versicherung, Ereignissystem

Umsetzung in einer Sonnet-Sitzung (Branch `ccr-f79ea5d9-5ef9cn`), Plan `docs/plan/sprints/Z11.md` (Ergebnis von T0 dort am
Ende der Aufgaben), je Block ein Commit `Z11: …`.

## Stand

| Block | Stand | Commit |
|---|---|---|
| T0 Plan verfeinern | fertig (Abschnitt „T0-Ergebnis“ in `Z11.md`) | siehe `git log` |
| T1 Bauteile, Alterung, Hazard | fertig: `gebaeude/{typen,parameter,bauteile,hazard,select,erklaerung,engine}.ts`, Schema 7 (`gebaeude`, `projekte`, `versicherung`, `ereignisse`), Strom `BUILDING`; Heizungsausfall mindert die Miete (`minderungBp` in A02); WEG-Sonderumlage und Rücklagen-Soll lesen den Bauteilplan, Gemeinschaftseigentum wird aus der Rücklage oder per Sonderumlage erneuert. Golden-Hash der migrierten Fixture geändert, Ursache: die neuen Felder und `schemaVersion` 7 | siehe `git log` |
| T3 Versicherungen und Schäden | fertig: `versicherung/{typen,parameter,deckung,schaden,select,erklaerung,befehle,engine}.ts`, Strom `INSURANCE`, Buchungsarten `VERSICHERUNG_PRAEMIE`, `VERSICHERUNG_LEISTUNG`, `INSTANDHALTUNG`, `MODERNISIERUNG`, `FOERDERZUSCHUSS`; Befehle `policeAbschliessen`, `policeKuendigen`, `leerstandMelden`, `schadenMelden`, `schadenSelbstTragen`; Nr. 13 nur mit Police | siehe `git log` |
| T2 Maßnahmen, Projekte, Umlage § 559 | fertig: `gebaeude/{massnahmen,projekte,umlage559,umlageProjekt,befehle,parameterProjekt}.ts`; Befehle `massnahmePlanen`, `angeboteEinholen`, `beauftragen`, `umlageErklaeren`, `bauteilNotreparatur`; Projektzustände `GEPLANT` bis `ABGENOMMEN` mit Abschlägen, verdeckten Mehrkosten (Wurf beim Baubeginn), Mietminderung im Bau, Förderzuschuss Heizung, Ankündigung (§ 555c). § 559 (8 %, Kappung 3 und 2 EUR je m²), § 559e, § 559c (Sperre fünf Jahre), § 559d als reine Rechnung mit Goldens; Weg `MODERNISIERUNG_559` in `pruefeErhoehung` freigeschaltet, Wirkung als einseitige Erklärung (B06) ohne Sperre nach § 558; INV-20 als Property (`wertzuwachsCent`) | siehe `git log` |
| T4 Ereigniskatalog: Schema, Linter, Lader | fertig: `packages/data/src/ereignisse/{schema,linter,lader}.ts`, Katalogdateien `katalog/<kategorie>.json` (Beispiele E-01 und E-22), Tests je Linterregel in `test/ereignisse.test.ts`. Bedingungen als strukturierte Ausdrücke (`gleich`, `mindestens`, `hoechstens`, `und`, `oder`, `nicht`), Befehle, Felder, Textschlüssel und Parameter kommen als `LintKontext` herein. Katalog-Hash: fließt über die Welt in `welt.hash` (T5), nicht in `paket.ts` (der Katalog liegt nicht im Vault-Export) | siehe `git log` |
| T5 Ereignis-Engine | fertig: `ereignisse/{typen,parameter,felder,bedingung,ausloeser,select,engine}.ts` (A10), `befehle/{argumente,ereignisBefehl,standardfolge}.ts` (`BEFEHL_ARGUMENTE`, Katalogbefehl, A11 führt die Standardfolge aus), `Welt.ereignisse` im Welt-Hash (nur mit Katalog), Nachrichtencode `EREIGNIS`, Strom `EVENTS`. Properties: Fristablauf ergibt die Standardfolge samt Wirkung, Dichte skaliert nur Raten, Vorschau ohne Zufall, Determinismus und Katalogreihenfolge, Kette, `stoppt`/Frist; Schichtregel `ereignisse/` ohne `befehle/` als Prüfung in `tools/check-sim-core.mjs` (kein dependency-cruiser im Repo) | siehe `git log` |
| T6 Ereigniskatalog 26 Typen | fertig: sieben Katalogdateien in `packages/data/src/ereignisse/katalog/`, Texte in `apps/web/src/texte/ereignisse.ts` (Titel, Text, Lerntext, Antwortbeschriftung je Ereignis), Raten `events.rate.*` in `sim-core/ereignisse/katalogParameter.ts` (GESCHÄTZT, LR-25, LR-37), Welt der App lädt und lintet den Katalog beim Bau (`spiel/ereigniskatalog.ts`), Test über den ganzen Katalog (≥25, alle Kategorien außer Politik und Steuer, jede Option beschriftet). Neue Felder für Bedingungen: `mv.art`, `mv.monateUnveraendert`, `schaden.gefahr`, `police.*`, `projekt.*`, `objekt.elementarAktiv`. Auslöser EXTERN binden die Nachrichten aus Z7 bis Z10 (Text und Optionen aus dem Katalog) | siehe `git log` |
| T7 Posteingang an den Katalog | fertig: `posteingang/{ansicht.ts,Folgenvorschau.tsx}` (Katalogtitel und -text über `NACHRICHT_TEXTE.EREIGNIS`, Antwortbeschriftung je Ereignis, Folgenvorschau mit Erwartung, Hinweis auf Unsicherheit, Sofortkosten aus `vorschau`, Rücknahme bis „Weiter“, Standardfolge benannt, Lerntext als Karte „Gut zu wissen“). `Katalog.test.tsx` rendert alle 26 Einträge: Titel, Text, jede Antwort mit Folgenvorschau, per Tastatur erreichbar, kein Knopf „OK“, „Ja“ oder „Nein“ | siehe `git log` |
| T8 Instandhaltung, Maßnahmen, Versicherungen (S-24) | fertig: Route `/spiel/$spielId/bestand/$objektId/instandhaltung`, verlinkt aus dem Reiter „Kosten und Instandhaltung“; `seiten/instandhaltung/{ansicht.ts,texte.ts,Instandhaltung.tsx,Bauteilplan.tsx,MassnahmenPlaner.tsx,Versicherungen.tsx}`. Bauteilplan als Tabelle (Alter, Zustand nach deinem Wissen als Spanne, Erneuerung als Spanne, Kosten; wahrer Zustand nie sichtbar). Planer: Bauteil im Sondereigentum und Umfang wählen, drei Angebote, je Angebot Kosten, Förderung, Mehrmiete nach § 559 mit Kappung, Wertzuwachs und Risiko in Worten (AK-S24-1), Mieterhinweis mit Minderung und Ankündigungsfrist vor der Beauftragung (AK-S24-2), Tracker K-14 mit `aria-current`, Umlage regulär oder vereinfacht nach der Abnahme, Notreparatur. Versicherungen: Policen mit Deckung, Prämie, Selbstbehalt, Abschließen und Kündigen, Leerstand melden, Schadenfälle mit Deckungsergebnis. Steuerliche Einordnung als Leerzustand (Z12) | siehe `git log` |
| T9 Messung „Weiter“ und Worker-Entscheidung | fertig: `pnpm messung` (`tools/messung-weiter.ts`) und `e2e/messung.spec.ts`. 12 Monate Kern in Node: eine ETW 9 ms, fünf Wohnungen 37 ms, zehn Wohnungen 77 ms (Median aus 15 Läufen). Browser: Median je Monat 37 ms (Desktop) und 41 ms (Handy-Fenster), größter Klick 112 ms, Summe der zwölf Klicks 411 ms inklusive Rendern. Entscheidung: **kein Worker** (alle Szenarien unter 100 ms), Wiedervorlage Z13 T1, dokumentiert in ADR 0013 | siehe `git log` |
| T10 E2E Schaden und Ereignis | fertig: `e2e/gebaeude.spec.ts` mit Stand `standMitSchaeden()` (kein Test-Hook, der Schaden steht im geladenen Spielstand; die Ereignisse entstehen im Monatsschritt): Deckung mit Begründung (Leitungswasser gedeckt, Starkregen ohne Elementarschutz nicht), Melden und Selbst tragen, Ereignis im Posteingang mit Folgen, Standardfolge und Lerntext, „Weiter“ hält an, Frist verstreichen (E-V2 Leerstand), Maßnahme planen bis Tracker, axe auf `/objekt/O1/instandhaltung` und im a11y-Lauf. `pnpm e2e:kurz`: 147 grün | siehe `git log` |

## Abweichungen

- `building.archetypen.co2` entfällt: die Archetypen stehen seit Z10 als `opex.co2.archetyp.*` in der Registry, T1 prüft sie nur gegen die Stufen.
- Die Police der WEG (Gebäude) entsteht beim ersten Monat im Bestand mit Prämie im Hausgeld (`ueberWeg`), du kannst sie nicht kündigen.
- Dach und Leitungen behebt die Gemeinschaft im Folgemonat (Notreparatur); die Heizung wartet auf deine Entscheidung (Mietminderung läuft).
- Die Heizung ist im Spiel Sondereigentum (Therme der Wohnung), damit du den Tausch selbst entscheidest (E-26); Dach, Fassade, Fenster und Leitungen bleiben Gemeinschaftseigentum und werden von der WEG beschlossen. Eine Umlage nach Gemeinschaftsmaßnahmen (Sonderumlage als Modernisierung) ist nicht Teil von Z11.
- Die Solarpflicht bei Dachsanierung (T2 Schritt 1) entfällt: das Dach ist Gemeinschaftseigentum, und `REGEL_THEMEN` kennt kein Thema Solar. Das Thema kommt mit dem Katalog (T6) als Ereignis, Stichtage in LR-45 (GModG) und L-28.
- Duldung (§ 555d) wird nicht gewürfelt: Eine angekündigte Modernisierung läuft nach drei Monaten an. § 559d (Beginn später als zwölf Monate nach dem angekündigten Beginn) steht als `pflichtverletzungVermutet` bereit und speist Ereignis E-40 in T6.
- Die Minderung während der Bauzeit ist vereinfacht (innen 50 %, außen 15 %), der Ausschluss bei energetischer Modernisierung (§ 536 Abs. 1a BGB) fehlt (LR-43).
- Ereignis-Engine und Standardfolge sind zwei Schritte (A10 in `ereignisse/`, A11 in `befehle/`), weil die Schichtregel `ereignisse/` den Import von `befehle/` verbietet; A10 markiert, A11 führt aus.
- Die Frist eines Katalog-Ereignisses zählt ab dem Monat, in dem du es siehst (Frist 1 heißt: ein Monat zum Entscheiden). Externe Ereignisse (`EXTERN`) behalten die Frist und Standardfolge der Automaten aus Z7 bis Z10; der Katalog liefert dort Text, Optionen und Befehle.
- `events.dichte.<Schwierigkeit>` ist als Parameter da, die Schwierigkeit selbst gibt es im Spielstand noch nicht (kommt mit den Einstellungen in Z13); die Engine rechnet mit `NORMAL`.
- Legacy-Zweige in `folgebefehl` (Z7 bis Z10) bleiben als Rückfall für Welten ohne Katalog; mit Katalog gilt der Katalogbefehl zuerst. Das ist eine Abweichung von „Sonderpfade entfernen“, weil Tests und alte Stände ohne Katalog weiterlaufen müssen.
- E-40 (§ 559d) und das Thema Solarpflicht sind nicht im Katalog (kein Spielzustand, der sie auslöst); beide stehen als Lücke LR-43 und LR-45 und kommen mit dem Bericht.
- E-P1 (Lebensereignis) hat noch keine Geldwirkung; der Text sagt das offen.
- T7: Aktionspunkte stehen im Katalog, aber nicht in der Oberfläche (es gibt noch keinen AP-Zustand im Spiel); die Vorschau nennt nur Geld. Alle Katalogbefehle sind bis „Weiter“ rücknehmbar (`irreversibel: false`), deshalb gibt es keinen Prüfschritt O-05 im Posteingang; die Folgen stehen vor der Wahl. Bankangebote gehen weiter über den Prüfschritt (AK-S17-5).
- T8: Beauftragen und Abschließen wirken sofort (rücknehmbar bis „Weiter“), nicht als „vorgemerkt bis Monatsende“ mit Prüfschritt; die Befehle sind im Kern keine Vormerkungen. Die Bauteil-Zeitleiste entfällt (laut Plan optional), die CO₂-Stufe fehlt (kommt mit der Wertentwicklung in Z12). Gemeinschaftseigentum (Dach, Fassade, Fenster, Leitungen) lässt sich nicht selbst planen; die Seite verweist auf die Eigentümerversammlung.
- T10: Die Standardfolge nach Fristablauf zeigt der E2E an einem Ereignis ohne Stopp (E-V2); Ereignisse mit Stopp (Schäden, Heizungsausfall) halten „Weiter“ an, bis du antwortest, ihre Standardfolge mit Wirkung prüft die Kernprüfung (Property in `ereignisse.test.ts`).

## Ereigniskatalog (Stand T6)

| ID | Kategorie | Status | Quelle oder Lücke |
|---|---|---|---|
| E-01-zahlungsverzug | VERMIETUNG | DESIGN | 12 §6 E-01; 02 §2.8 Eskalation; LR-37 |
| E-02-zahlungsausfall | VERMIETUNG | DESIGN | 12 §6 E-02; LR-37 |
| E-04-stundungsanfrage | VERMIETUNG | GESCHAETZT | 12 §6 E-04; LR-37 |
| E-09-mangelanzeige | VERMIETUNG | GESCHAETZT | 12 §6 E-09; LR-06 |
| E-11-erhoehungsfenster | VERMIETUNG | DESIGN | 12 §6 E-11; 02 §2.8 Mieterhöhung |
| E-12-indexanpassung | VERMIETUNG | DESIGN | 12 §6 E-12 |
| E-13-erhoehung-abgelehnt | VERMIETUNG | DESIGN | 12 §6 E-11; 02 §2.8 |
| E-14-nka-frist | BETRIEB | BELEGT | 12 §6 E-14; BGH VIII ZR 249/15 |
| E-19-grundsteuer | BETRIEB | GESCHAETZT | 12 §6 E-19; LR-25 |
| E-22-sonderumlage | WEG | GESCHAETZT | 02 §2.10 Beschlüsse; 12 §6 E-22; LR-43 |
| E-24-elementarschutz | WEG | GESCHAETZT | 12 §6 E-24; LR-37 |
| E-26-heizungsausfall | GEBAEUDE | GESCHAETZT | 12 §6 E-26; LR-44 |
| E-27-leitungswasser | VERSICHERUNG | GESCHAETZT | 12 §6 E-27; LR-44 |
| E-28-sturm-hagel | VERSICHERUNG | GESCHAETZT | 12 §6 E-28; LR-44 |
| E-29-starkregen | VERSICHERUNG | GESCHAETZT | 12 §6 E-29; LR-44 |
| E-33-zaehler | BETRIEB | BELEGT | 12 §4.6 Heizkostenabrechnung; 12 §6 E-33 |
| E-35-haftpflicht | VERSICHERUNG | GESCHAETZT | 12 §6 E-35; LR-44 |
| E-36-gewaesserschaden | VERSICHERUNG | GESCHAETZT | 12 §6 E-36; LR-44 |
| E-38-versicherer-kuendigt | VERSICHERUNG | GESCHAETZT | 12 §6 E-38; LR-44 |
| E-G1-mehrkosten-im-bau | GEBAEUDE | GESCHAETZT | 02 §2.11 Maßnahmen; LR-43 |
| E-G3-modernisierung-abgenommen | GEBAEUDE | ABGELEITET (Opus-Review, vorher BELEGT) | 02 §2.11 Modernisierungsumlage; 12 §4.4 |
| E-M1-bankangebot | MARKT | DESIGN | 02 §2.5 Finanzierung |
| E-M2-verkaeufer-gegenangebot | MARKT | DESIGN | 02 §2.4 Kaufprozess |
| E-P1-lebensereignis | PERSON | DESIGN | 02 §2.7 Spieler, Lebensereignisse; LR-37 |
| E-V1-brand | VERSICHERUNG | GESCHAETZT | 02 §2.12 Versicherungen; LR-44 |
| E-V2-leerstand | VERSICHERUNG | GESCHAETZT | 02 §2.12 Obliegenheit Leerstand; LR-44 |

## Abschluss: Review am Sprintende (07.12.2026)

Gate: `pnpm verify:kurz` grün (133 Testdateien, 1193 Tests), `pnpm e2e:kurz` grün (147 Tests). Commit `Z11: Review-Fixes`.

Gelaufen sind `fach-pruefer`, `ux-reviewer` und die vier Cleanup-Agenten von `/simplify` (Reuse, Vereinfachung, Effizienz, Altitude).

**Fachprüfung, umgesetzt**
- `building.ankuendigung.frist` (§ 555c) auf GESCHÄTZT mit LR-46, `building.umlage.wirksam` (§ 559b) auf ABGELEITET mit LR-46; Hinweis „Gesetzesstand 2019“ bei den Parametern des vereinfachten Verfahrens durch „Annahme für das Spiel“ ersetzt.
- Lerntexte: Räumung, Textform, Kappung „im Monat“, Betriebskosten im Mietvertrag, Mehrkosten ohne „bei Altbauten häufiger“; E-01 und E-02 ohne die unbelegte Auszugsaussage.

**Fachprüfung, offen (Opus-Review oder Z12)**
- E-G3 steht im Katalog auf BELEGT, sollte ABGELEITET sein; der Erhaltungsanteil (Alter durch Lebensdauer) braucht ein eigenes Flag DESIGN.
- Parameter mit Stand-Vermerk 2026-09-30 in `quelle` ergänzen; `building.petersche.geAnteil` ABGELEITET; Heizungsverteilung (`fernwaermeAnteil`, `oelBisBaujahr`, `gasBisBaujahr`) GESCHÄTZT statt DESIGN; `events.rate.EP1` und Katalogstatus E-P1 vereinheitlichen; Kommentar zu den Raten (Mittel 21 bis 42 Jahre).
- Texte: E-27, E-28, E-V1, E-38 bei ETW „Police der Gemeinschaft“ und „kann kündigen“; E-35 und E-36 weicher; Meldefrist als Spielregel kennzeichnen; E-11 Frist (12 und 15 Monate); „grundsätzlich“ bei der Fünfjahressperre; `pflichtverletzungVermutet` ist ungenutzt (E-40 nicht umgesetzt); Wärmepumpe nach GModG nicht modelliert.

**UX, umgesetzt:** Überschriften h3 und h4 mit Gewicht 600; Bauteilplan schmaler (Alter und Nutzungsdauer in zwei Zeilen, Tabelle ab 36 rem), „in bis zu x Jahren“ statt „0 bis x“; Optionstitel im Posteingang fett, Radio an der ersten Zeile; „Sprint Z12“ ohne Umbruch; Fehlerzeile mit Wort „Fehler:“ auf S-24.

**UX, offen:** Zeitleiste und Netto-Fazit je Angebot (AK-S24-1, nach Z12); Folgenvorschau beim Starkregen mit der echten Deckung des Stands und Kennzeichnung der Standardfolge an der Option; Kostenvorschau im Planer; Kontrast des leeren Radiokreises im dunklen Thema messen; Leerzustand bei unbekanntem Objekt unterscheiden; mobile Ansicht des Bauteilplans als Zeilenblock.

**Cleanups, umgesetzt:** Hook `useBefehlMitFehler` und `FehlerZeile` (beide S-24-Abschnitte), `useMemo` für die Instandhaltungsansicht, `memo` für die Folgenvorschau, geteilter `axePruefen` in `e2e/hilfen.ts`, Messwerkzeug nutzt `ladeEreigniskatalog()`, toter Code entfernt (Fallback `berechneUmlage`, Zweig „Beendet“, `wikilinks`, Literal „ausgefallen“).

**Cleanups, offen:** Optionsbeschriftungen als Schemafeld; Altlast `folgebefehl` (Legacy-Zweige), Id-Maps für den Katalog, Katalog nicht beim Start linten (Einstieg wächst, Budget in ZQ T9); `policenAngebot` ohne Scheinbefehl; `E2E`-Stand cachen; `EREIGNIS_FELD_GRUPPEN` exportieren.

## Opus-Abschlussreview (07.12.2026)

Branch `ccr-6dbb5824-nxlh88` (Stand Z11 von `ccr-f79ea5d9-5ef9cn` gemergt). Gate: `pnpm verify:kurz` grün (133 Testdateien,
1198 Tests), `pnpm e2e:kurz` grün (147 Tests). Commits `Z11 Review: …`.

**Code-Review (`code-review` medium über `fb31cea..HEAD`), acht Befunde behoben**
- Eine erklärte Modernisierungsumlage (Vormerkung `MODERNISIERUNG_559`) ließ sich im selben Monat durch eine Erhöhung nach § 558 ersetzen; das Projekt galt dann als erklärt, die Umlage war verloren. Jetzt `BEREITS_VERSANDT`.
- WEG zahlte doppelt: Schritt 0 erneuerte ein Bauteil aus der Rücklage, obwohl eine Sonderumlage dafür offen war; bei deren Fälligkeit wurde es noch einmal bezahlt. Jetzt sperrt eine offene Sonderumlage für dasselbe Bauteil die Erneuerung aus der Rücklage (Test).
- Die WEG-Police entstand nur, wenn das Objekt gar keine Police hatte; eine vor der Übergabe abgeschlossene Elementarpolice verhinderte sie (Test).
- Kappung § 558 Abs. 3: Umlagen nach § 559 im Kappungszeitraum zählten gegen den Vermieter; jetzt kommen sie obendrauf (`erhoehungsMaximum(…, umlagenCent)`, Golden).
- Indexmiete: Umlage einer frei gewählten Modernisierung ist gesperrt (§ 557b Abs. 2 Satz 2 BGB, Grund `INDEX_VEREINBART` bzw. `UMLAGE_BEI_INDEXMIETE`); die Ausnahme für nicht zu vertretende Maßnahmen steht in LR-48.
- `MIETERHOEHUNG_WIRKT` meldet bei der Umlage die tatsächlich gebuchte Miete.
- Ereignisinstanzen, deren externe Nachricht verfallen ist (z. B. WEG-Einladung) oder deren Katalogeintrag fehlt, blieben für immer offen und zählten gegen `events.maxOffen`; sie verfallen jetzt mit Chronikeintrag (Test).
- Literal `3_000` als Parameter `building.hazard.notreparatur.minRest` (DESIGN).
- Abgelehnt: „Standardfolge bei EXTERN irreführend“. Die Standardoptionen der sieben EXTERN-Einträge (abwarten, verzichten, enthalten, verstanden, ok) entsprechen dem, was die Automaten aus Z7 bis Z10 ohne Antwort tun.

**Fachprüfung, offene Punkte umgesetzt:** E-G3 ABGELEITET; Erhaltungsanteil als Vereinfachung `erhaltungsanteilLinear` in der Erklär-Karte der Umlage; Quellen mit IC-Vault-Stand 2026-09-30 ([[Instandhaltungsplanung]], [[Mieterhoehung]], [[Versicherungen-fuer-Vermieter]]); `building.petersche.geAnteil` ABGELEITET (Mitte von 65 bis 70 %); Heizungsverteilung GESCHÄTZT (LR-43); `events.rate.EP1` DESIGN wie E-P1; Kommentar der Raten (Mittel 21 bis 42 Jahre je Kontext); Texte E-27, E-28, E-V1, E-38 mit Police der Gemeinschaft und „kann kündigen“, E-35 und E-36 weicher, Meldefrist als Spielregel (Lerntext und `FRIST_VERSAEUMT`), E-11 mit 12 und 15 Monaten, Fünfjahressperre „grundsätzlich“.

**UX umgesetzt:** Folgenvorschau beim Melden eines Schadens nennt die Deckung nach dem Stand und die erwartete Leistung (Starkregen ohne Elementar: „Die Police deckt diese Gefahr nicht“, E2E); die Standardoption trägt den Satz „Gilt, wenn du bis zur Frist nicht antwortest.“; Bauteilplan unter 600 px als Registereintrag je Bauteil (Begriff und Wert), ab 600 px Tabelle; Radio in Tokenfarben, leerer Kreis im dunklen Thema gemessen 3,3 : 1 (nativ) und jetzt 3,8 : 1 auf der Karte, 4,3 : 1 beim Hover; erzwungene Farben behalten das native Radio.

**Technik umgesetzt:** Schema und Linter des Katalogs laufen nur in Entwicklung, Tests und Node; der Produktionsbuild sortiert nur (Test: beide Pfade gleich). `optionFolge` entfernt (in der App unerreichbar, jede Nachricht mit Antworten hat einen Katalogeintrag).

**Offen mit Zielsprint**
- Zeitleiste und Netto-Fazit je Angebot (AK-S24-1): Z12.
- Kostenvorschau im Planer, Leerzustand bei unbekanntem Objekt unterscheiden: ZQ.
- Legacy-Zweige in `folgebefehl`: ZQ. Entfernen setzt den Katalog in allen Testwelten von sim-core voraus (`weltMit`), dazu muss `KATALOG.ereignisEntscheiden.irreversibel` die Welt bekommen. Heute ohne Fehlwirkung: einzige unumkehrbare Folge ist `gegenangebotAnnehmen`, Katalog und Altzweig ordnen gleich zu.
- Einstieg **333 KB gzip** (nicht 250 KB wie bisher in STATUS; Budget 180 KB): ZQ T9. Der Katalog ohne Linter spart nur 1,3 KB, zod und der sim-core-Barrel stecken im Einstieg.
- Cleanups: Optionsbeschriftungen als Schemafeld, Id-Maps für den Katalog, `policenAngebot` ohne Scheinbefehl, E2E-Stand cachen, `EREIGNIS_FELD_GRUPPEN` exportieren: ZQ.
- E-40 (§ 559d, `pflichtverletzungVermutet` ungenutzt) und Wärmepumpe nach GModG: LR-43, LR-45, mit dem nächsten Gebäudesprint.
- Pages: `ccr-*`-Branches deployen nicht (Workflow nur `main` und `claude/**`); nach `main` erst auf Ansage.

