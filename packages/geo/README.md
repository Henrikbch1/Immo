# @immo/geo

Verwaltungsgebiete für die Karte und die Gebietssuche (ADR 0011). Runtime-Modul in `src/` (Browser, keine Node-API),
Build-Skript `build.ts` (Node, nur für den Neuaufbau der Daten).

## Daten neu aufbauen
1. Herunterladen: `https://daten.gdz.bkg.bund.de/produkte/vg/vg250-ew_ebenen_1231/aktuell/vg250-ew_12-31.utm32s.shape.ebenen.zip`
   (Produktstand 31.12.2025).
2. Prüfsumme: `md5sum` muss `0b27116a2d4599b07241f3ba84d31c73` ergeben (bei neuem Produktstand die Prüfsumme der
   `.md5`-Datei des BKG verwenden).
3. In einen leeren Ordner entpacken (Unterordner `vg250-ew_ebenen_1231`). Rohdaten nicht ins Repo legen.
4. `pnpm geo:build <ordner>/vg250-ew_ebenen_1231` (optional zweiter Parameter: Ausgabewurzel, Standard `apps/web/public/geo`).
   Der Build prüft die Anzahlen (16 Länder, 400 Kreise, 1.165 Gemeindeverbände, 10.949 Gemeinden) und bricht ab,
   wenn die Karte gzip 300 KB erreicht. Feintuning der Vereinfachung über `GEO_MIN_GEWICHT` (m², Standard 150000) und
   `GEO_QUANT` (Standard 100000).

Ausgabe: `karte.topo.json`, `gebiete.json` (je unter `<version>/`) und `index.json`.

## Lizenz
Datenlizenz Deutschland Namensnennung 2.0 (dl-de/by-2-0). Quellenvermerke, Veränderungshinweis und Linkpflicht
stehen als Konstanten in `src/lizenz.ts` und müssen in der Oberfläche sichtbar sein. Quellen: BKG, VG250-EW;
Einwohnerzahlen, Katasterflächen und Schlüssel von Destatis (Gemeindeverzeichnis).
