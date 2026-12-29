# ADR 0014: Grundriss und Lageplan aus dem Seed

**Status:** angenommen (27.12.2026, Aussehen von Henrik freigegeben, Q23). Entwurf vom 22.12.2026, ergänzt am 24.12.2026 nach Rückmeldung des Nutzers: Farbe draußen, Einrichtung nach Belegung,
Mehrfamilienhäuser. Der Rundgang (`sprints/ZR.md`) baut darauf auf.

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
   (INV-09). Eigener Zufallsstrom `GRUNDRISS`, bestehende Angebote bleiben gleich. Nichts davon steht im Spielstand,
   außer den Punkten des Schnitts am Inserat (`schnittPunkte`, seit Z28 T5): Das Urteil von heute gilt bis zum nächsten Inserat.
5. **Zeichnung als SVG.** Drinnen Tusche und Sonnenlicht, draußen die Farben einer kolorierten Flurkarte: grüne Gärten und Bäume,
   Dächer in Ziegel, Rot, Braun, Schiefer, Ocker, Kupfer, Kies oder Grün (`--plan-*` in `tokens.css`, je Thema). Der Grundriss liegt in
   derselben Umgebung wie der Lageplan. Der Sonnenstand ist gerechnet (Tagundnachtgleiche, 52° Nord, Sonnenzeit).
6. **Nur Festes wird gezeichnet** (Rückmeldung 27.12.2026): Bad immer, Küchenzeile in vermieteten Wohnungen oder wenn die Einbauküche zur
   Wohnung gehört (`grundriss.einbaukueche.anteil`, DESIGN). Bewegliche Möbel stehen nur in der Akademie, wo es darum geht, was hineinpasst.
   Die Bewertung des Schnitts rechnet weiter mit allen Stellflächen.
7. **Mehrfamilienhaus: erst das Haus, dann die Wohnungen** (`haus.ts`, `aufteilung.ts`). Bis drei Einheiten eine Wohnung je Geschoss,
   sonst zwei am gemeinsamen Treppenhaus; bei ungerader Zahl liegen im Erdgeschoss rechts Nebenräume. Wohnungen übereinander haben
   denselben Grundriss. Deshalb würfelt der Angebotsgenerator die Fläche je Stapel statt je Einheit. Die Fassade zeigt Fenster und
   Balkone dort, wo der Grundriss sie hat.

## Alternativen
- Freies Aufteilen eines Rechtecks (Treemap, BSP): einfach, ergibt aber unglaubwürdige Räume ohne Flurlogik.
- Gelernte Modelle: nicht offline, nicht deterministisch, Herkunft der Trainingsdaten unklar.
- Feste Sammlung handgezeichneter Pläne: schön, wiederholt sich nach wenigen Angeboten.

## Folgen
- Miete, Nachfrage und Preis hängen **noch nicht** am Schnitt. Eine belastbare Zahl dafür fehlt (LR-92).
- Ändert sich der Generator, sehen Wohnungen in laufenden Spielen anders aus. Der Rundgang speichert deshalb nur
  Stellen, keine Koordinaten; `grundriss/stellen.ts` berechnet die Lage beim Zeichnen, sechs Referenzpläne machen eine Verschiebung sichtbar.
- Neue Mehrfamilienhäuser haben andere Flächen als vorher (zwei Golden-Hashes geändert, Ursache im Test). Angebote in laufenden
  Spielen behalten ihre Flächen. Haben dort Wohnungen übereinander verschiedene Flächen, bekommt jede ihren eigenen Plan.
- Passen eine sehr kleine und eine sehr große Wohnung nicht in dieselbe Haustiefe, springt die Hofseite zurück.
- Der Plan steht auch im Bestand (Reiter „Einheiten und Mieter“), gezeichnet nach dem Exposé. Zieht ein Mieter aus, ist die Wohnung leer.
