# Sprint Z3 – Daten I, nachträglich dokumentiert (29.11.2026)

Der Code entstand in einer früheren Sitzung und wurde am 29.11.2026 nach `main` gemergt (Commit fe1073b).

## Gebaut
- Paket `@immo/data`: Zod-Schemas für den Datenvertrag v1, Loader, Build-Skript mit Grenze von 1 MB gzip.
- Schätzkaskade, Qualitätsindikator und Regel-Gültigkeitsfilter (nur Regeln, die zum Spieldatum gelten).
- Seite „Daten“ mit Lade-, Leer- und Fehlerzustand (`apps/web/src/seiten/Daten.tsx`, `komponenten/DatenAnsicht.tsx`), Menüeintrag.
- Tests mit Testdaten-Fixture (`testdaten-v1`) für das Paket und für die Aufbereitung in der Web-App.

## Bewusst weggelassen / verschoben
- Der IC-Export (`tools/export-spiel.mjs` im Repo `henrikbch1/ic`) fehlt. Damit gibt es keine echten Zeitreihen (Bauzins, VPI, HPI) und keine Regelstände.
- Die Seite „Daten“ zeigt deshalb den Leerzustand.

## Bekannte Punkte
- Die Z3-Abnahme ist erst mit dem Export möglich. Bis dahin ist nur die Technik (Schema, Loader, Kaskade, Filter) über die Fixture getestet.

## Abnahme-Checkliste (offen, erst mit IC-Export)
1. Kurven für Bauzins, VPI und HPI erscheinen mit Quelle.
2. GrESt NRW stimmt mit dem Datenpaket überein.
3. Die Paketgröße bleibt unter 1 MB gzip.
4. Der Qualitätsindikator zeigt den Anteil belegter und geschätzter Werte.
