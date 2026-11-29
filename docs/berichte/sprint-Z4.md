# Sprint Z4 – Regionen-Explorer, Geodaten, Mietrecht NDS/NRW/HB (29.11.2026)

## Gebaut
- `@immo/geo` (neu, ADR 0011): VG250-EW des BKG, Stand 31.12.2025, Datenbezug 29.11.2026. TopoJSON Länder/Kreise 415 KB roh,
  138 KB gzip (Budget unter 300 KB). Gebietsliste mit 12.530 Gebieten (16 Länder, 400 Kreise, 1.165 Gemeindeverbände,
  10.949 Gemeinden inkl. 198 gemeindefreie Gebiete), 822 KB roh, 208 KB gzip. Suche mit Umlautfaltung unter 10 ms.
  Pflichtvermerke von BKG und Destatis wörtlich aus den Nutzungsbedingungen. Neuaufbau: `pnpm geo:build <ordner>`
  (siehe `packages/geo/README.md`). Für den Download gibt es die Cloud-Umgebung „Immo“ mit Host `daten.gdz.bkg.bund.de`.
- `@immo/data/regional`: Mietrecht Niedersachsen (57 Einträge: 51 Gemeinden, 6 Samtgemeinden), NRW (57), Bremen (nur Stadt
  Bremen). Themen: Mietpreisbremse, Kappungsgrenze, Kündigungssperrfrist, Umwandlungsschutz § 250 BauGB (nur NDS),
  Zweckentfremdung (Köln, Hannover, Münster, Bonn; Bremen unsicher). Bundesregeln als Rückfall (20 %, 3 Jahre).
  23 Referenzregionen mit ARS-Zuordnung und 7 Marktwerten aus Plan 09. Grundsteuer-B-Hebesatz als geschätzte Bandbreite
  (NRW 375 bis 700 %, NDS/HB 700 bis 900 %). Neue Lücken LR-65 bis LR-69 in 09 §10.
- Web: Route `/regionen` (lazy, 31 KB gzip) mit Kreiskarte (Einfärbung nach Einwohnerdichte oder Mietpreisbremse, Schraffur
  für „in einzelnen Gemeinden“), Regionen-Profil (Brotkrumen, Kennzahlen mit Erklär-Karte, Mietrecht-Tabelle,
  Referenzregion-Hinweis) und virtualisierte Tabelle aller 12.530 Gebiete mit Suche, Ebenenfilter und Sortierung.
  Für Länder außer NDS, NRW und HB steht „nicht erfasst“ statt „nein“. Seite „Datenquellen & Lizenzen“ (`/quellen`)
  mit allen Datensätzen, Pflichtvermerken und Vereinfachungen.
- Hauptbündel 155,7 KB gzip. 150 Tests grün, `pnpm verify` grün.

## Bewusst weggelassen / verschoben
- Gewerbesteuer-Hebesätze: keine Quelle (LR-65).
- Gemeindeflächen auf der Karte: kommen mit P7 (MapLibre).
- Kaufpreis und Miete außerhalb der Referenzregionen mit Marktwerten (LR-63).
- Landesregeln anderer Länder.
- Primärtext-Prüfung NDS/HB (Q12, LR-67).

## Bekannte Punkte
- Der Plan nennt 12.588 Gebiete (Destatis, Stand 30.09.2026), VG250-EW vom 31.12.2025 liefert 12.530.
- Samtgemeinden-Zuordnung der NDS-Liste unsicher (LR-66); Bienenbüttel wird als Einheitsgemeinde geführt.
- Bremer Kappungsgrenzen-Verordnung mit offenem Ausfertigungsdatum, daher „geschätzt“.
- Beginndaten der Zweckentfremdungssatzungen gerundet (LR-68).
- Tabelle ohne Pfeiltasten-Navigation. Kartenklick auf dem Handy setzt den Fokus nicht aufs Profil.
- ECharts aus ADR 0007 ist für die Karte durch SVG mit d3-geo ersetzt (ADR 0011).
- Der Mod „model-router“ hat Subagenten entgegen der Vorgabe hochgestuft (zwei Haiku-Recherchen auf Sonnet, der UI-Agent von Sonnet auf Opus).

## Abnahme-Checkliste
Live-URL `https://henrikbch1.github.io/Immo/#/regionen` (Menü „Regionen“).
1. Suche „Bremen“: Stadt Bremen zeigt Mietpreisbremse ja, Kappungsgrenze 15 %. Bremerhaven zeigt nein und 20 %.
2. Delmenhorst: nein, 20 %, Sperrfrist 3 Jahre. Achim: ja, 15 %, Sperrfrist 5 Jahre, Umwandlungsschutz ja.
3. Köln: Zweckentfremdungsverbot ja, mit Hinweis auf die Satzung.
4. Tabelle ohne Suche: 12.530 Gebiete, flüssiges Scrollen. Suche „münster“ und „koln“ findet sofort.
5. „Datenquellen & Lizenzen“ listet die Pflichtvermerke von BKG (mit Links) und Destatis.
6. Karte auf „Mietpreisbremse“: Niedersachsen, NRW und Bremen eingefärbt, übrige Länder „nicht erfasst“. Klick auf einen Kreis öffnet sein Profil.
7. Kennzahl antippen öffnet die Erklär-Karte mit Quelle und Stand.
8. Fußzeile zeigt Sprint Z4 und den Commit.

## Nachtrag 29.11.2026 (Nutzerwunsch nach der ersten Abnahme)
- Karte größer (Layout 3 : 2 zugunsten der Karte) und Vollbild-Dialog „Karte groß anzeigen“ mit Zoom und Verschieben.
- Mietrecht jetzt für alle 16 Länder (Mietpreisbremse, Kappungsgrenze, Sperrfrist; § 250 BauGB für Berlin und Hamburg), überwiegend aus Haufe-Übersichten (Sicherheit B). Abdeckung je Land und Thema; ungeprüfte Themen zeigen den Bundeswert mit „geschätzt“. Saarland und Sachsen-Anhalt ohne Mietpreisbremse.
- Landesdurchschnitte Gewerbesteuer 2025 und Grundsteuer B 2021 (Destatis) im Profil, beide „geschätzt“, weil noch nicht im Vault.
- Offen: Sperrfrist in BB, MV, SN, ST, TH, RP, SL, SH ungeprüft (LR-70); RLP-Kreise nur als Ganzes (LR-71); BW-Neufassung 2027 (LR-72); Primärtexte aller Länder (LR-73). Mehrere Landesportale und mieterbund.de sind in der Cloud-Umgebung gesperrt.
- Abnahme zusätzlich: München zeigt Mietpreisbremse ja, 15 %, Sperrfrist 10 Jahre; Saarbrücken nein; Karte groß öffnen, zoomen, Kreis antippen, „Profil öffnen“.
