# ADR 0011 – Karte und Geodaten: Paket `@immo/geo`, VG250-EW, SVG mit d3-geo

**Status:** angenommen (Umsetzung Z4, Roadmap-Paket 2.3) · ergänzt ADR 0007

**Kontext.** Der MVP braucht eine Deutschlandkarte (Länder, Kreise) für Regionenwahl und Choropleth sowie eine durchsuchbare Gebietsliste bis zur Gemeinde. Die Offline-PWA hat ein Bundle-Budget; Geodaten müssen lizenzkonform sein.

**Entscheidung.**
- Neues Paket `@immo/geo`. Das Runtime-Modul (`src/`) nutzt keine Node-API und läuft im Browser. Das Build-Skript `packages/geo/build.ts` (`pnpm geo:build <ordner>`) liest das BKG-Shapefile und schreibt nach `apps/web/public/geo/<version>/`.
- Quelle ist VG250-EW (Stand 31.12.2025) des BKG, Koordinaten in UTM32N (EPSG:25832) und planar. Daraus entsteht `karte.topo.json` (TopoJSON mit den Objekten `laender` und `kreise`, planar vereinfacht und quantisiert, Ziel unter 300 KB gzip, Build bricht sonst ab) sowie `gebiete.json` (spaltenorientierte Liste aus Ländern, Kreisen, Gemeindeverbänden und Gemeinden mit Einwohnern und Fläche in Hektar als Integer).
- Es gibt keine Umprojektion. Die Darstellung im MVP erfolgt als SVG mit `d3-geo` (`geoIdentity().reflectY(true)`), nicht mit ECharts. Gründe: Bundle-Größe, rund 400 Pfade genügen, kein WebGL nötig.
- Gemeinden erscheinen nur als Liste mit Suche, nicht als Fläche (Datenbudget).
- Pflichtvermerke (BKG, Destatis, Veränderungshinweis) stehen als Konstanten in `lizenz.ts` und sind in der Oberfläche sichtbar anzuzeigen.

**Alternativen.**
- ECharts-Geo/Choropleth: zu groß für die Shell, zusätzliche Kartenregistrierung. Bleibt laut ADR 0007 für spätere Diagramme (Zeitreihe, Wasserfall, Sankey).
- Gemeindegrenzen als Fläche im MVP: etwa zehnmal mehr Geometrie, sprengt das Budget.
- MapLibre mit PMTiles (P7): unverändert vorgesehen für eine spätere Detailkarte.

**Folgen.** Eine Datenversion liegt unter `public/geo/<version>/`, `index.json` nennt die aktuelle. Aktualisierung bedeutet neuer Download, neuer Build, neue Version. Rohdaten gehören nicht ins Repo. Vereinfachung ist für Übersicht gedacht, nicht für Flächenmessung; Flächen und Einwohner kommen aus den Sachdaten.
