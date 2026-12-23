# ADR 0014: Grundriss und Lageplan aus dem Seed

**Status:** Entwurf (22.12.2026). Der Nutzer beurteilt zuerst das Aussehen, dann folgt der Rundgang (`plan/13` Paket 2).

## Kontext
Ein Angebot bestand aus Zahlen. Der Nutzer will sehen, wie eine Wohnung geschnitten ist, von oben, im Browser erzeugt, und der
Schnitt soll zählen. Echte Grundrisse oder Portalbilder scheiden aus (Urheberrecht, Verbot in `CLAUDE.md`).

## Entscheidung
1. **Vorlage je Haustyp, Maße gewürfelt.** `sim-core/src/grundriss/`: `ZEILE` (Zweispänner), `EINSEITIG` (Mehrspänner),
   `REIHENHAUS` (Bremer Haus mit Anbau), `FLUEGEL` (Gründerzeit mit Berliner Zimmer). Aus bis zu 28 gültigen Varianten wählt ein Wurf
   eine aus. So kommen gute und schlechte Schnitte vor.
2. **Räume sind lichte Rechtecke in Zentimetern**, Wände sind der Rest. Die Summe trifft die Fläche aus dem Exposé auf 0,5 m²,
   der Balkon zählt zu einem Viertel (§ 4 Nr. 4 WoFlV).
3. **Bewertet wird die Geometrie, kein Etikett.** `schnitt.ts` misst Raumform, gefangene Zimmer, Fluranteil, Licht, Bad, Balkon
   und Stellflächen. Jeder Satz in der Oberfläche lässt sich in der Zeichnung nachmessen.
4. **Nur öffentliche Angaben** (Seed, Kennung, Fläche und Baujahr laut Exposé, Bremen ja oder nein). Kein Hinweis auf Mängel oder Mikrolage
   (INV-09). Eigener Zufallsstrom `GRUNDRISS`, bestehende Angebote bleiben gleich. Nichts davon steht im Spielstand.
5. **Zeichnung als SVG** im Stil von ADR 0012: eine Tinte, einzige Zusatzfarbe ist das Sonnenlicht. Der Sonnenstand ist gerechnet
   (Tagundnachtgleiche, 52° Nord, Sonnenzeit).

## Alternativen
- Freies Aufteilen eines Rechtecks (Treemap, BSP): einfach, ergibt aber unglaubwürdige Räume ohne Flurlogik.
- Gelernte Modelle: nicht offline, nicht deterministisch, Herkunft der Trainingsdaten unklar.
- Feste Sammlung handgezeichneter Pläne: schön, wiederholt sich nach wenigen Angeboten.

## Folgen
- Miete, Nachfrage und Preis hängen **noch nicht** am Schnitt. Eine belastbare Zahl dafür fehlt (LR-92).
- Ändert sich der Generator, sehen Wohnungen in laufenden Spielen anders aus. Vor dem Rundgang die Fassung festlegen oder speichern.
- Mehrfamilienhäuser haben noch keine Zeichnung.
