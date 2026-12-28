"""Bestandsmieten je Kreis aus dem Zensus 2022 (Sprint ZL).

Liest das 1-km-Gitter "Durchschnittliche Nettokaltmiete und Anzahl der Wohnungen" (Statistische Aemter des Bundes und
der Laender, Datenlizenz Deutschland Namensnennung 2.0) und ordnet jede Zelle ueber ihren Mittelpunkt einem Kreis der
Karte (VG250) zu. Wert je Kreis: mit der Zahl der Mietwohnungen gewichtetes Mittel.

Kontrolle: Der Bundeswert muss nahe 7,28 Euro je m2 liegen (Zensus, docs/research/20 B.3), sonst bricht das Skript ab.
Die Anzahl der Wohnungen steht in der Quelle mit Komma als Tausendertrennzeichen ("1,243"), die Miete mit Dezimalkomma.

Aufruf (braucht pyproj, shapely und numpy in einer eigenen Umgebung):
  curl -o miete.zip https://www.destatis.de/static/DE/zensus/gitterdaten/Durchschnittliche_Nettokaltmiete_und_Anzahl_der_Wohnungen.zip
  python -I tools/zensus-miete.py apps/web/public/geo/vg250ew-2025-12-31/karte.topo.json miete.zip \
    packages/data/zensus/bestandsmieten-2022.json
"""

import csv
import io
import json
import sys
import zipfile

import numpy as np
import shapely
from pyproj import Transformer
from shapely.geometry import MultiPolygon, Polygon

BUND_SOLL = 7.28
BUND_TOLERANZ = 0.05


def kreise(pfad):
    topo = json.load(open(pfad, encoding="utf-8"))
    sx, sy = topo["transform"]["scale"]
    tx, ty = topo["transform"]["translate"]
    boegen = []
    for bogen in topo["arcs"]:
        x = y = 0
        punkte = []
        for dx, dy in bogen:
            x += dx
            y += dy
            punkte.append((x * sx + tx, y * sy + ty))
        boegen.append(punkte)

    def ring(ids):
        punkte = []
        for i in ids:
            teil = boegen[i] if i >= 0 else boegen[~i][::-1]
            punkte += teil if not punkte else teil[1:]
        return punkte

    for g in topo["objects"]["kreise"]["geometries"]:
        flaechen = [g["arcs"]] if g["type"] == "Polygon" else g["arcs"]
        ringe = [[ring(r) for r in f] for f in flaechen]
        teile = [Polygon(r[0], [i for i in r[1:] if len(i) > 3]) for r in ringe if len(r[0]) > 3]
        yield g["properties"]["ars"], shapely.make_valid(MultiPolygon(teile))


def zellen(pfad):
    with zipfile.ZipFile(pfad) as z:
        name = next(n for n in z.namelist() if n.endswith("1km-Gitter.csv"))
        text = z.read(name).decode("utf-8-sig", errors="replace")
    for r in csv.DictReader(io.StringIO(text), delimiter=";"):
        miete = float(r["durchschnMieteQM"].replace(",", ".").replace("–", "0") or 0)
        anzahl = int(r["AnzahlWohnungen"].replace(",", "").replace("–", "0") or 0)
        if miete > 0 and anzahl > 0:
            yield float(r["x_mp_1km"]), float(r["y_mp_1km"]), miete, anzahl


def main(karte, gitter, ziel):
    a = np.array(list(zellen(gitter)))
    x, y = Transformer.from_crs(3035, 25832, always_xy=True).transform(a[:, 0], a[:, 1])
    baum = shapely.STRtree(shapely.points(x, y))

    def mittel(i):
        n = a[i, 3].sum()
        return round((a[i, 2] * a[i, 3]).sum() / n * 100), int(n)

    bund = mittel(slice(None))
    if abs(bund[0] / 100 - BUND_SOLL) > BUND_TOLERANZ:
        sys.exit(f"Bundeswert {bund[0] / 100} passt nicht zu {BUND_SOLL}. Trennzeichen der Quelle prüfen.")
    zeilen = sorted([ars, *mittel(baum.query(g, predicate="contains"))] for ars, g in kreise(karte))
    text = ",\n".join("    " + json.dumps(z) for z in zeilen)
    with open(ziel, "w", encoding="utf-8") as f:
        f.write(
            '{\n  "quelleId": "zensus-2022-miete",\n  "stichtag": "2022-05-15",\n'
            '  "felder": ["ars", "centJeM2", "wohnungen"],\n'
            f'  "bund": {json.dumps(["00", *bund])},\n  "zeilen": [\n{text}\n  ]\n}}\n'
        )


if __name__ == "__main__":
    main(*sys.argv[1:4])
