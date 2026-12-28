# ZL – Alle Bundesländer

**Ziel:** Du kannst in jedem Bundesland suchen und kaufen, mit Preisen, Mieten und Mietrecht, die zueinander und zur Region passen.

**Auftrag:** Henrik, 28.12.2026. **Vorbedingungen:** Z25. **Neue Abhängigkeiten:** keine. **Umfang:** eine Sitzung.

## Entscheidungen
1. **37 neue Regionen, R24 bis R60.** Je Land eine bis vier, mit verschiedenen Lageklassen. Die 23 alten Regionen behalten ihre Nummern, alte Angebots-Ids bleiben gültig.
2. **Bestandsmiete aus dem Zensus 2022** je Kreis (alle 400, amtlich, Datenlizenz Deutschland). Angebotsmiete = Bestandsmiete × `welt.struktur.miete.<Lageklasse>`, Kaufpreis =
   Jahresmiete × `welt.kaufpreisfaktor.<Lageklasse>`. Beide Faktoren sind GESCHÄTZT (LR-74), geeicht an veröffentlichten Angebotsmieten und an zwei Landeswerten.
3. **Neubaupreise zählen nicht mehr für Bestandswohnungen.** Köln, Düsseldorf, Münster, Bonn und Dortmund rechneten mit Erstverkaufspreisen. In Köln waren das 6.490 € je m² bei
   10,93 € Miete, also fast das 50-fache der Jahresmiete.
4. **Laufende Spiele behalten ihre Preise.** Die Welt hat eine Fassung, ein neues Spiel merkt sie sich (`meta.weltFassung`). Alte Stände laden Fassung 1. Die neuen Regionen gibt
   es auch dort, sie entstehen beim nächsten Monatsabschluss.
5. **Bayern kennt keine Baulasten.** Dort gibt es diesen Mangel nicht, die Unterlagen nennen dafür nur das Grundbuch.
6. **Historische Szenarien und Übungen** bleiben in ihren Regionen. Für die übrigen Länder fehlen alte Regelstände (LR-40).

## Aufgaben
| Block | Inhalt | Akzeptanz |
|---|---|---|
| T1 | Daten: `zensus/bestandsmieten-2022.json` mit Werkzeug, Regionen, Quellen, `Marktwert.gilt` | Bundeswert 7,28 bis 7,29 € je m²; jedes Land hat eine Region; jeder Kreis hat eine Miete |
| T2 | Kern und Welt: alle Länder, Fassung, Kaskade über den Kreis, Bayern ohne Baulast | Alte Stände: Preise unverändert; Kaufpreisfaktoren im Band je Lageklasse |
| T3 | Oberfläche: Regionen nach Land gruppiert (Markt, Startassistent, Suche), Regionsprofil mit Bestandsmiete | 60 Regionen bleiben auf dem Handy bedienbar |
| T4 | Texte, Doku, Browsertest: Spiel in München beginnen, Unterlagen ohne Baulastenverzeichnis | – |
| T5 | Messen: Monatsschritt, Spielstandgröße, Ladezeit | kein Schritt über 50 ms auf diesem Rechner |

## Nicht dabei
Grundsteuermodelle der Länder (weiter Hebesatz als Bandbreite, LR-58), Bodenrichtwerte, Landesförderung, historische Regelstände der neuen Länder.
