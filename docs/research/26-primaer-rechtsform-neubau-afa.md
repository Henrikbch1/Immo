# 26 Primärprüfung Rechtsform und Neubau-AfA (Z22)

**Abgerufen:** 21.12.2026 von `www.gesetze-im-internet.de` (amtliche Fassung, Bundesministerium der Justiz).
**Zweck:** Belege für die Parameter `tax.kst.*`, `tax.soli.*`, `tax.gewst.*`, `tax.kapest.*`, `tax.kst8b.*`,
`tax.afa.degressiv.*` und `tax.afa.7b.*` in `packages/sim-core/src/steuer/strukturParameter.ts`. Die Konzepte
(vvGmbH, Holding, erweiterte Kürzung, Beteiligungsprivileg, Thesaurierung) stehen im IC-Vault
(`vault/30-Wissen/Rechtsformen/`, Stand 2026-09-27 bzw. 2026-09-30). Keine Steuerberatung.

## 1. Körperschaftsteuer (§ 23 Abs. 1 KStG)

„Die Körperschaftsteuer beträgt für 1. Veranlagungszeiträume bis 2027 15 Prozent, 2. den Veranlagungszeitraum 2028
14 Prozent, 3. den Veranlagungszeitraum 2029 13 Prozent, 4. den Veranlagungszeitraum 2030 12 Prozent, 5. den
Veranlagungszeitraum 2031 11 Prozent und 6. Veranlagungszeiträume ab 2032 10 Prozent des zu versteuernden
Einkommens.“

Folge: Der Satz von 15 %, den die Vault-Quellen nennen, gilt nur bis 2027. Das Spiel führt die Jahresreihe.

## 2. Solidaritätszuschlag (§ 3 Abs. 3, § 4 SolZG 1995)

- § 4 Satz 1: 5,5 Prozent der Bemessungsgrundlage. Satz 2: höchstens 11,9 Prozent des Unterschieds zwischen
  Bemessungsgrundlage und Freigrenze (Milderungszone). Satz 4: auf die Abgeltungsteuer (§ 32d Abs. 1 EStG) stets 5,5 %.
- § 3 Abs. 3: bei Einkommensteuerpflichtigen nur, wenn die Bemessungsgrundlage 20.350 Euro (Splitting 40.700 Euro)
  übersteigt. Für Körperschaften gilt keine Freigrenze (§ 3 Abs. 3 nennt nur einkommensteuerpflichtige Personen).

## 3. Gewerbesteuer (§§ 9, 11, 16 GewStG)

- § 11 Abs. 1: Gewerbeertrag auf volle 100 Euro abrunden; Freibetrag 24.500 Euro nur für natürliche Personen und
  Personengesellschaften. § 11 Abs. 2: Steuermesszahl 3,5 Prozent.
- § 16 Abs. 1 und 4: Steuer = Messbetrag × Hebesatz der Gemeinde; mindestens 280 Prozent.
- § 9 Nr. 1 Satz 2 (erweiterte Kürzung): auf Antrag bei Unternehmen, die ausschließlich eigenen Grundbesitz verwalten
  und nutzen, Kürzung um den Teil des Gewerbeertrags, der auf Verwaltung und Nutzung des eigenen Grundbesitzes
  entfällt. Satz 3: unschädlich sind Stromeinnahmen bis 20 % und andere unmittelbare Mieterleistungen bis 5 % der
  Einnahmen aus der Gebrauchsüberlassung. Satz 5 Nr. 1: nicht, wenn der Grundbesitz dem Gewerbebetrieb eines
  Gesellschafters dient.
- § 9 Nr. 1 Satz 1 (einfache Kürzung): seit der Grundsteuerreform um die als Betriebsausgabe erfasste Grundsteuer.

## 4. Abgeltungsteuer (§ 32d Abs. 1, § 20 Abs. 9 EStG)

- § 32d Abs. 1 Satz 1: 25 Prozent auf Einkünfte aus Kapitalvermögen.
- § 20 Abs. 9: Sparer-Pauschbetrag 1.000 Euro, bei Zusammenveranlagung 2.000 Euro.

## 5. Beteiligungsprivileg (§ 8b KStG)

- Abs. 1: Bezüge (Gewinnausschüttungen) bleiben bei der Einkommensermittlung außer Ansatz.
- Abs. 4: nicht bei einer Beteiligung unter 10 Prozent zu Beginn des Kalenderjahres.
- Abs. 5: 5 Prozent der Bezüge gelten als nicht abziehbare Betriebsausgaben.
- Gewerbesteuer der Holding: Schachtelprivileg § 9 Nr. 2a GewStG (ab 15 %), die 5 % nach § 8b Abs. 5 bleiben
  gewerbesteuerpflichtig (IC-Vault [[Beteiligungsprivileg]], Stand 2026-09-30, am Gesetzestext geprüft).

## 6. Degressive AfA für Wohngebäude (§ 7 Abs. 5a EStG)

- Satz 1: Wohngebäude, Herstellungsbeginn nach dem 30.09.2023 und vor dem 01.10.2029 oder Anschaffung bis Ende des
  Fertigstellungsjahres auf Grund eines Vertrags in diesem Zeitraum.
- Satz 4: unveränderlicher Satz von 5 Prozent vom jeweiligen Buchwert (Restwert).
- Satz 5 verweist auf Abs. 1 Satz 4: im Jahr der Anschaffung oder Herstellung zeitanteilig (Monate).
- Satz 7 und 8: Übergang zur linearen AfA zulässig; danach Restwert × linearer Satz nach Abs. 4 unter
  Berücksichtigung der Restnutzungsdauer.

## 7. Sonderabschreibung Mietwohnungsneubau (§ 7b EStG)

- Abs. 1: im Jahr der Anschaffung oder Herstellung und den drei Folgejahren bis zu 5 Prozent der Bemessungsgrundlage
  jährlich, neben der AfA nach § 7 Abs. 4 oder 5a.
- Abs. 2: Bauantrag nach dem 31.12.2022 und vor dem 01.10.2029, Effizienzhaus 40 mit QNG-Siegel, zehn Jahre
  entgeltliche Vermietung zu Wohnzwecken; Baukostenobergrenze 5.200 Euro je m² Wohnfläche.
- Abs. 3: Bemessungsgrundlage höchstens 4.000 Euro je m² Wohnfläche.
- Abs. 4: Rückgängigmachung, wenn die Vermietung in den zehn Jahren endet oder wenn in dieser Zeit verkauft wird und der
  Veräußerungsgewinn nicht der Einkommen- oder Körperschaftsteuer unterliegt (Nr. 2).
- Abs. 5: nur, soweit die Voraussetzungen der Verordnung (EU) 2023/2831 (De-minimis-Beihilfen) eingehalten und
  nachgewiesen sind. Satz 2: bei Bauantrag nach dem 31.12.2022 nur bei Einkünften nach §§ 13, 15 und 18 EStG, also nicht
  bei privater Vermietung (§ 21 EStG).

## 8. Sonderabschreibung und AfA danach (§ 7a Abs. 4 und 9 EStG)

- Abs. 4: Bei Sonderabschreibungen ist die AfA grundsätzlich linear (§ 7 Abs. 1 oder 4). § 7b Abs. 1 lässt die
  Sonder-AfA ausdrücklich „neben der Absetzung für Abnutzung nach § 7 Absatz 4 oder 5a“ zu; das Spiel erlaubt die
  Kombination daher.
- Abs. 9: Nach Ablauf des Begünstigungszeitraums bemisst sich die AfA bei Gebäuden nach dem Restwert und dem nach § 7
  Abs. 4 unter Berücksichtigung der Restnutzungsdauer maßgebenden Prozentsatz oder dem nach § 7 Abs. 5a
  maßgebenden Prozentsatz. Spielmodell: linear Restwert ÷ Restnutzungsdauer (Nutzungsdauer aus dem linearen Satz minus
  abgelaufene Monate), degressiv weiter 5 % vom Restwert.

## 9. Nebenbefund: Zustimmungsfrist bei der Mieterhöhung (§ 558b BGB, LR-87)

- Abs. 1: Stimmt der Mieter zu, schuldet er die erhöhte Miete mit Beginn des dritten Kalendermonats nach Zugang.
- Abs. 2: Stimmt er nicht bis zum Ablauf des zweiten Kalendermonats nach Zugang zu, kann der Vermieter auf Zustimmung
  klagen; die Klage muss innerhalb von drei weiteren Monaten erhoben werden.
- Folge: Text der Challenge C3 präzisiert. Die Vault-Notiz [[Mieterhoehung]] sollte die Fristen aufnehmen.
