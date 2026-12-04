# Offene Schritte Marktdaten (Stand 04.12.2026)

Hintergrund: `docs/berichte/sprint-Z6.md`, Nachtrag Marktdaten. Alle Schritte ändern Parameterwerte oder Kaskade und verschieben Goldens (`region.test.ts`, `angebote.test.ts`, `welt.test.ts`). Determinismus-Hash nur mit genannter Ursache aktualisieren.

1. **Kaskadenstufe LAND:** `KaskadenStufe` in `packages/sim-core/src/welt/typen.ts` und `kaskade()` in `apps/web/src/spiel/welt.ts` auf Gemeinde, Kreis, Land, Stadttyp/Lageklasse, Bund erweitern. Zensus-Länderwerte (5,38 bis 8,74 €/m²) als Anker. `quelle` führt die Kette, Status ist der schwächste der Kette.
2. **Mietanker trennen:** `welt.bund.bestandsmieteJeM2` (728 ct, Zensus 2022, B) und `welt.bund.angebotsmieteStaedteJeM2` (1.460 ct, GREIX, 37 Städte, Q3 2026, A). Angebotsmiete für Lage B bis D per Faktor ableiten.
3. **ETW-Preis aus Miete ableiten:** Preis/m² = 12 × Miete/m² × F_lage, F_lage A 30, B 24, C 20, D 16 (Mitte der Bänder aus 02 §2.2, GESCHÄTZT, LR-05). Gegenprobe an den NRW-Ankerwerten (Erstverkauf, daher zu hoch für Bestand).
4. **Weitere Parameter:** `macro.start.leitzinsBp` = 250 (EZB-Einlagesatz), `macro.start.bund10Bp` = 350 (beide Web, B).
5. **Stützstellen VPI, HPI, Miete** in `packages/sim-core/src/historie/` (Index ×100, log-linear über `lnDet/expDet`); Bauzins ab 2021 quartalsweise.
6. **AR(1)-Kalibrierung:** μ Bauzins aus Mittel der Stützstellen 2003 bis 2026 (ABGELEITET), σ bleibt GESCHÄTZT.
7. **Echte Reihen:** `tools/`-Skript für Bundesbank SUD119 und SU0046 (Bruch 2003 kennzeichnen), Destatis 61111 und 61262. Braucht Freischaltung der Hosts `api.statistiken.bundesbank.de` und `www-genesis.destatis.de` (Rückfrage an Henrik). Lizenz GREIX, vdp und EPX offen (LR-03): nur Einzelzahlen mit Quelle, keine Reihen einbetten.
8. **Vault:** Web-Werte in den IC-Vault übernehmen, danach Status BELEGT; LR-Nummern in `docs/plan/02` §5 ergänzen.
9. **Weitere Z6-Reste:** `meta.weltHash` mit der aktuellen Welt vergleichen; `simplify` und `ux-reviewer`; a11y-Test der Exposé-Route mit echtem Angebot; Einstiegsbündel 223 auf 180 KB gzip (ZQ T9).
