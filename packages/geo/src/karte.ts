import type { Feature, FeatureCollection, Geometry } from 'geojson';
import { feature } from 'topojson-client';
import type { GeometryCollection, Topology } from 'topojson-specification';

export interface GebietProps {
  ars: string;
  name: string;
}
export type KarteTopologie = Topology<{
  laender: GeometryCollection<GebietProps>;
  kreise: GeometryCollection<GebietProps>;
}>;
export type GebietFeature = Feature<Geometry, GebietProps>;
export type GebietCollection = FeatureCollection<Geometry, GebietProps>;

export function parseKarte(json: unknown): KarteTopologie {
  const t = json as { type?: unknown; objects?: Record<string, unknown>; arcs?: unknown } | null;
  if (t?.type !== 'Topology' || typeof t.objects !== 'object' || t.objects === null) {
    throw new Error('Karte: keine TopoJSON-Topologie');
  }
  if (!t.objects.laender || !t.objects.kreise) throw new Error('Karte: Objekte laender/kreise fehlen');
  if (!Array.isArray(t.arcs)) throw new Error('Karte: arcs fehlen');
  return json as KarteTopologie;
}

/** Wandelt die Topologie in GeoJSON (planar UTM32, Meter; weiter quantisiert dekodiert). */
export function kreiseUndLaender(topo: KarteTopologie): {
  laender: GebietCollection;
  kreise: GebietCollection;
} {
  return {
    laender: feature(topo, topo.objects.laender) as GebietCollection,
    kreise: feature(topo, topo.objects.kreise) as GebietCollection,
  };
}
