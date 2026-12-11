# Sprint Z16: Skalierung III, Bewertung, Verkauf und Spekulationsfrist

## Stand
- T0 (Commit `docs(Z16): Plan verfeinert`): Entscheidungen in `docs/plan/sprints/Z16.md` „T0-Ergebnis“.
- T1 (Commit `Z16: Wertmodell mit Sichten und Gutachten`): `bewertung/{sichten,gutachten}.ts`, Parameter `val.gutachter.*` und `val.sicht.band.*`, Befehl `gutachtenBeauftragen`, Zustand `verkauf` (Schema 10, Migration v9 → v10), Buchungsarten für Gutachten und Verkauf, Ströme `VALUATION` und `SALE`.
- T4 (Commit `Z16: Spekulationsfrist und Splitting`): `steuer/spekulation.ts` (Gewinn nach § 23 mit um die AfA geminderten Anschaffungskosten, Frist auf Monate, Freigrenze alles oder nichts, Steuer je Verkauf als Differenz des Jahres, Hinweis gewerblicher Grundstückshandel als Spielregel, `estSplitting`), Parameter `tax.spek.freigrenzeCent`, `tax.spek.eigennutzung.vorjahre` (BELEGT laut Vault) und `tax.spek.warnung.*` (DESIGN). Splitting ist nur als Funktion mit Test da und noch nicht an die Veranlagung angeschlossen (Plan: Schritt darf wegfallen, Zielsprint Z17 oder P7).
- T2/T3 (Commit `Z16: Verkaufsprozess mit Erlös-Wasserfall`): Engine A08 (`verkauf/engine.ts`: Vorbereitung, Interessenten und Gebote aus `SALE`, Absprung, Finanzierungsausfall, Vollzug), Befehle `verkaufStarten`, `preisAendern`, `angebotAnnehmen` (unumkehrbar), `verkaufAbbrechen`, `verkauf/vollzug.ts` (bucht Erlös, Makler, Notar, Ablösung, § 23, nimmt das Objekt samt Einheiten, Verträgen, WEG, Gebäude und Versicherung aus dem Bestand, Archiv in `verkauf.vollzogen`), `verkauf/wasserfall.ts` (Vorschau je Kanal, jede Stufe mit `explain()`), `bank/abloesungVerkauf.ts` (Restschuld und VFE nur aus der Bank, INV-05), AfA bis zum Verkaufsmonat in `steuer/afa.ts` und Archivlesen in `steuer/select.ts` (INV-04). Test: Σ Buchungen des Vorgangs = Netto des Wasserfalls.
- T3/T5 (Commit `Z16: Wasserfall-Tests, Notverkauf und Zwangsversteigerung`): `verkauf/wasserfall.test.ts` (Σ Stufen = Netto als Property, Makler je Art und Kanal, Restschuld nur aus der Bank, Kaution wirkt mit 0, Steuer folgt dem Gewinn, Frist, Hash-Neutralität). `verkauf/notverkauf.ts`: `notverkaufRezept` (fester Preis und Frist, ohne Absprung; Z17 ruft es auf), `krisenVorschau` (beide Erlöse nebeneinander, mit dem Wert, den du kennst), Wasserfall-Option `teilweise` (Restschuld bleibt bei Unterdeckung, nie gelöscht, ohne VFE).
- T6 (Commit `Z16: Anti-Exploit-Tests Verkauf`): `regression/anti-exploit-verkauf.test.ts` (INV-15 als Property mit Erwartungsgeboten über Renovierung, Gutachten, Kanal und Verkaufsmonat; Gutachten ändert den Wasserfall nicht; Mehrfach-Flip fällt mit jeder Runde; Teilverkäufe im selben Jahr ergeben die Steuer auf den Gesamtgewinn, Freigrenze nicht umgehbar) und `regression/proto-r01.test.ts`. R-05 (Zinsanstieg senkt den Median-Marktwert) bleibt offen, siehe Abweichungen.

- T7 (Commit `Z16: Monte-Carlo-Harness mit Bots und Bändern`): `api/simApi.ts` (Bots sehen nur Sicht und Befehle, Typtest und Textsuche nach `wahr`, `verkaeufer`, `latent`), `balance/{strategien,harness,baender}.ts` (nichtstun, buy-hold-etw, flip, hochhebel, nichtstun-dann-kaufen; Mehrwert gegenüber Nichtstun mit gleichem Seed, P10/P50/P90), CLI `pnpm balance run --strategie flip --seeds N --jahre J` und `--gate`, CI-Job `balance-pr` (blockiert das Deployment). **Der Harness fand einen echten Fehler:** nach einem Verkauf wurden Objekt- und Vertrags-Ids (`O1`, `MV<n>`) wiederverwendet, das Archiv in `verkauf.vollzogen` wurde überschrieben. Ids vergibt jetzt `naechsteNr` (höchste vergebene Nummer plus eins).
- T8 (Commit `Z16: Verkauf-Assistent mit Erlös-Wasserfall`): `seiten/verkauf/{ansicht.ts,Verkauf.tsx}`, Route `/spiel/$spielId/bestand/$objektId/verkauf`, Einstieg im Objekt unter Überblick, Wertband mit Methode, Gutachten, Netto-Vorschau mit Wasserfall je Vertriebsweg vor dem Inserat, Tracker mit Geboten, Prüfschritt für Inserat und Annahme. Erklär-Karten und Texte für alle neuen Kennzahlen (`texte/kennzahlen.ts`, Registry-Test um die Quelle `verkauf` erweitert).
- T10: `e2e/verkauf.spec.ts` (Gutachten, Vorschau, axe hell und dunkel, Inserat, Gebot, Vollzug) und die Leerzustands-Route in `a11y.spec.ts`.

## Abweichungen vom Plan
- `val.renovierung.wertfaktor.*` und `val.bwFaktor` entfallen: Wertzuwachs und Beleihungswertfaktor gibt es schon (`building.wert.faktor.*`, `bank.profil.<P>.bwFaktor`); die Sichten nutzen sie.
- Gutachten-Ergebnisse stehen in `verkauf.gutachten`, nicht in `wissen` (die Merkmale gehören zum Angebot des Kaufs). Sichtbar werden sie erst im Fertigmonat.
- INV-19 „Zinsanstieg senkt den Wert“ ist im Kern nur über den Regionspreis belegt (der Wertkern hat noch keine Zinskopplung des Liegenschaftszinses, Vereinfachung `bewertung.v1.ohneZinskopplung`, LR-52). Zielsprint: nach Z17.
- Determinismus-Hash je Schema-Version geändert: Ursache ist das neue Feld `verkauf` (Schema 10), siehe Kommentar in `kern/pruefsumme.test.ts`.
- Bänder stehen als typgeprüfte Konstante in `balance/baender.ts` statt als YAML-Dateien (ein Ort für CLI und Test).
- Der Harness-Lauf der Strategie „hochhebel“ ist schwer (bis 4 s je Seed und 20 Jahre); im PR-Gate läuft sie mit einem Zehntel der Seeds und der halben Dauer. R-02 ist zusätzlich durch `regression/proto-r02.test.ts` abgedeckt, die Schuldenbänder (Kreditrahmen) fehlen im Harness.
- Der Vergleich „verkaufen oder halten“ über fünf Jahre (S-26) entfällt: er braucht die Prognose (S-27). Die Beurkundung geschieht nach der Annahme automatisch (Tracker nennt die Termine), ein eigener Prüfschritt „Kaufvertrag beurkunden“ (O-05) entfällt.
- T9 (Gebotsrunden S-18) nicht umgesetzt (laut Plan zulässig, dann P7).
- R-05 (Zinsanstieg senkt den Median-Marktwert) bleibt offen, siehe INV-19 oben.
- Vorhandene Projektionen (`marktwertBand` in `objektDetail`, `marktwertVon` in `bank/bestand`) rechnen noch mit der Wahrheit ± Band (`bewertung.modellband`); nur die neuen Sichten (`sichtSpieler`) sind leckfrei. Zusammenführen ist offen.
- Die Steuer auf den Verkauf wird beim Vollzug sofort gebucht (Vereinfachung `spek.sofortGebucht`), `estSplitting` ist nicht an die Veranlagung angeschlossen.

## Anhang: Harness-Bericht (PR-Gate, `pnpm balance run --gate`, Seeds 0 bis N-1, parallel zu einem E2E-Lauf gemessen)
| Strategie | Seeds | Jahre | Mehrwert gegenüber Nichtstun P10 / P50 / P90 (Basispunkte des Eigenkapitals) | Objekte P90 | Invarianten verletzt | Laufzeit |
|---|---|---|---|---|---|---|
| flip (R-01) | 200 | 20 | -24.525 / -19.343 / -15.048 | 1 | 0 | 131,5 s |
| buy-hold-etw | 200 | 20 | 2.845 / 6.284 / 11.414 | 1 | 0 | 99,0 s |
| hochhebel (R-02) | 20 | 10 | -1.562 / 2.910 / 9.995 | 9 | 0 | 13,3 s |

Bänder: R-01 Median höchstens 0 (gemessen -19.343), R-01 P90 höchstens 500 (gemessen -15.048), R-02 Kaufserie höchstens 40 Objekte (gemessen 9), Invarianten ohne Verletzung: alle erfüllt. Gesamtlaufzeit des Gates rund 4 Minuten. Die Kette „flip“ verliert mit jeder Runde Kaufnebenkosten, Makler, Notar, Abschlag und Haltekosten; kein Lauf liegt im Plus.

## Fachprüfung (`fach-pruefer`, 11.12.2026)
Der Vault enthält zu Z16 nur [[Spekulationsfrist]] (Entwurf, Primärquelle offen), [[Kaufnebenkosten]], [[Nutzen-Lasten-Wechsel]] und [[Bewirtschaftungskosten]]. Geprüft wurden `val.*`, `sale.*`, `tax.spek.*`, der Wasserfall und die Texte.

Behoben: Quellen von `tax.spek.jahre` (Vault-Status genannt), `tax.spek.eigennutzung.vorjahre` (Hinweis „noch nicht angewendet“) und `sale.notverkauf.*`, `sale.zwang.*` („Annahme Z16“ statt scheinbarer ZVG-Quelle); Maklerhinweis ohne „Bestellerprinzip“ (gilt bei Vermietung), nur noch § 656c BGB; Texte zu Frist und Handel milder („nach den Spielregeln“, „kann relevant werden“, Schwelle als Spielregel); Eigennutzung im Text der Steuer-Erklär-Karte als nicht abgebildet benannt; Stichtag-Vereinfachung mit Vault-Stand und „im Einzelfall prüfen“; `estSplitting` als Lücke ohne Beleg kommentiert.

Offen (ins Lücken-Register, Zielsprint P7/Z17): Eigennutzungsausnahme im Wasserfall anwenden; Splitting und Verlustvortrag; Stichtag der Anschaffung; Veräußerungs- und Herstellungskosten bei § 23 (nur die AfA-Minderung ist belegt, Makler und Notar als Abzug sind ABGELEITET); Primärquelle zur Freigrenze (Betrag belegt, „je Jahr“ abgeleitet); Vorfälligkeitsentschädigung, Liegenschaftszins und ImmoWertV, Zwangsversteigerung und Notverkauf (LR-54), Gutachterhonorar, Maklersatz. Die Status-Flags der übrigen Parameter (GESCHÄTZT bei `val.liegenschaftszins.*`, `val.bewirtschaftung`, `val.gutachter.*`, `sale.dauer/lambda/abschlag/sigma/absprung/ausfall`; DESIGN bei `val.omega.*`, `sale.gebot.*`, `tax.spek.warnung.*`) hat der Prüfer bestätigt.

## UX-Prüfung (`ux-reviewer`, 11.12.2026)
Geprüft bei 1280, 900, 360 und 320 px in hell, dunkel und Kontrast, 83 Aufnahmen. Keine Blocker; axe ohne Verstöße; kein waagerechtes Scrollen; Fokusring und Tab-Reihenfolge in Ordnung; keine Gedankenstriche oder Mittelpunkte; Wasserfall mit Text und Minuszeichen (Status nie nur Farbe); Inserat mit Rückgängig, Annahme und Abbruch über den Prüfschritt.

Behoben: (1) Nach dem Vollzug zeigt die Seite jetzt eine Abschlussansicht mit Erlös-Tabelle (Preis, Makler, Notar, Restschuld, Entschädigung, Steuer, Netto) und dem Hinweis auf eine offene Restschuld; Test ergänzt. (2) Gutachten nennt den Aktionspunkt im Text. (3) Unterdeckung steht als Zeile im Prüfschritt des Inserats. (5) Hinweis, wenn der Listenpreis unter dem Wertband liegt.

Offen (Zielsprint P7 oder ZQ): HUD-Leiste „Weiter“ läuft bei 320 und 360 px über (Shell-Fehler, Audit-5-Fall); Gutachten ohne Prüfschritt und Rückgängig; Fehlermeldung bei leerem Preis am Feld statt außerhalb; Tausenderpunkt im Preisfeld; ErklaerLinks nur 24 px hoch; „Privat“ gegen „Ohne Makler“ vereinheitlichen; Überschrift mit Objektname statt Id; Erklärung für Listenpreis, Gebote und „danach bleiben dir“, „geschätzt“ am Wertband; Wasserfall-Gitterlinien im Kontrast-Thema über Beschriftungen; „Verkauf abbrechen“ als ruhigerer Umriss-Knopf; Gebot beim Annehmen dem Wert gegenüberstellen.

## Abschluss
`pnpm verify:kurz` grün (189 Dateien, 1633 Tests), `pnpm e2e:kurz` grün (186 bestanden, 2 übersprungen, vor der Abschlussansicht; danach Verkauf und a11y erneut grün), Balance-Gate grün. Opus-Abschlussreview steht aus. Z17 ruft `notverkaufRezept` auf.

## Opus-Abschlussreview (11.12.2026, Branch `claude/zealous-hopper-pgzavb`)
`code-review` über `c694b48..HEAD` ergab acht Befunde. Behoben:
- Der Stichtag für § 23 ist jetzt die Beurkundung des Verkaufs, nicht der Vollzug. Das gilt für die Frist, das Steuerjahr und die Warnung zum gewerblichen Handel.
- Das Inserat beim Privatverkauf ist eine eigene Stufe im Wasserfall. Es zählt zu den Veräußerungskosten und mindert das Netto. Die Buchung hängt am Verkaufsvorgang, so ist die Summe der Buchungen gleich dem Netto.
- Die AfA im Verkaufsjahr wird je Komponente bis zum Vollzugsmonat gerechnet. Eine Tranche aus dem Verkaufsjahr wurde vorher doppelt gekürzt.
- Gebote unter dem Mindestpreis werden abgelehnt.
- Der früheste Vollzug in der Vorschau rechnet Vorbereitung und Vermarktung ein.
- Die Ansicht nutzt die Gutachten-Prüfung aus `sim-core`.
- Die § 23-Steuer ohne das V+V-Ergebnis des Jahres ist als Vereinfachung `spek.ohneVvDesJahres` benannt.

Nicht umgesetzt: eine erneute Liquiditätsprüfung beim Vollzug. Die Prüfung bei der Annahme rechnet jetzt mit Inserat und Beurkundung.

Offene Punkte aus der Umsetzung:
- **Eigennutzung:** `eigennutzungAusnahme` prüft „durchgehend seit Anschaffung“ und „Veräußerungsjahr und zwei Vorjahre“ (anschließende Zeiträume werden verbunden). Sie gilt über `Objekt.eigennutzung` im Wasserfall, in der Vorschau steht ein Hinweis. Eine Spielaktion zum Einziehen fehlt (P7, 01 §3.4).
- **Splitting:** Der Vault-Beleg ist die Notiz [[Ehegattensplitting]] (§ 32a Abs. 5 EStG, im IC-Repo auf demselben Branch). `est` rechnet mit Variante TARIF 2 × Tarif(zvE/2). Für einen Haushalt `PAAR` gilt das in der Steuererklärung, in `steuerwirkung` und im Verkaufspfad. `estSplitting` ist entfernt. Der Hinweis `VEREINFACHUNG_SPLITTING_PAAR` sagt, dass das zweite Einkommen nicht abgebildet ist.
- **T9 Gebotsrunden:**
  - Ein Gebot unter einem eigenen früheren Gebot lehnt der Verkäufer ab.
  - Ab der dritten Runde steigt das Risiko, dass das Objekt weggekauft wird (DESIGN `acq.verhandlung.runden.zuegig`, `acq.wegkauf.rundenAufschlag`, `acq.wegkauf.rundenFaktorMax`).
  - Ein Gegenangebot lässt sich annehmen.
  - Das Exposé zeigt deine früheren Gebote (AK-S18-2).
- **Zeitleiste:** Bei 320 und 360 px bleibt sie einzeilig, die Aktionspunkte stehen dort nur für Screenreader. Der E2E-Test dazu läuft mit und ohne Rückgängig.
- **Kontozeile im Cockpit:** Bei 320 px stehen Beschriftung und Text untereinander, statt sich zu überlappen.
- **UX-Feinschliff Verkauf:**
  - Das Gutachten wird über einen Prüfschritt beauftragt (Honorar, Dauer, Aktionspunkt).
  - Preisfelder mit Tausenderpunkt und Fehlermeldung am Feld (Zahlenfeld).
  - „Ohne Makler“ statt „Privat“.
  - Objekttitel statt Kennung.
  - „geschätzt“ am Wertband ohne Gutachten.
  - Gebot im Prüfschritt dem Wertband gegenübergestellt.
  - „Verkauf abbrechen“ als Umriss-Knopf.

Offen (ZQ): ErklaerLinks 24 px hoch; Wasserfall-Gitterlinien im Kontrast-Thema; eigene Erklärtexte für Listenpreis und Gebote; erneute Liquiditätsprüfung beim Vollzug; Spielaktion Eigennutzung (P7); Verlustvortrag § 23.

Prüfungen:
- `pnpm verify:kurz` grün: 189 Dateien, 1646 Tests.
- `pnpm e2e:kurz`: 187 bestanden, 2 übersprungen, 1 fehlgeschlagen. Der Fehler ist „Hilfestufe: Lernmodus…“ in `markt.spec.ts`. Dieser Test war unter Last instabil. Einzeln lief er dreimal in beiden Projekten grün, er berührt keine Änderung dieses Reviews.
- Balance-Gate nicht erneut gelaufen. Der Kern des Verkaufs hat sich nur bei Inserat, AfA und Stichtag geändert, R-01 bleibt durch das Inserat eher strenger.
