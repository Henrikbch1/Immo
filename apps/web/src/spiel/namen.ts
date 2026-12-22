/**
 * Namen für Objekte und Einheiten (U-06): überall derselbe kurze Name aus Art, Ort und Größe, „Wohnung Bremen, 80 m²“ oder
 * „Haus Bremen, 7 Einheiten“. Die interne Kennung (`O3`, `E3-2`) sieht niemand. Heißen zwei Objekte gleich, kommt ihre Nummer
 * dazu: „Haus Bremen, 7 Einheiten, Nr. 3“. Verkaufte Objekte behalten ihren Namen, damit Auszug und Steuer lesbar bleiben.
 */
import { type Einheit, einheitenVon, type Objekt, objektArt, type Spielstand } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { weltDerApp } from './welt.ts';

type Quelle = Pick<Spielstand, 'objekte' | 'einheiten' | 'verkauf'>;

/** Ort ohne Zusätze: „Stadt Bremen“ wird „Bremen“, „Weyhe/Stuhr/Achim (Umland HB)“ wird „Weyhe/Stuhr/Achim“. */
export function ortsname(regionId: string): string {
  const name = weltDerApp().regionen.find((r) => r.id === regionId)?.name ?? regionId;
  return name.replace(/^Stadt /, '').replace(/ \(.*\)$/, '');
}

function grundname(o: Objekt, einheiten: readonly Einheit[]): string {
  const ort = ortsname(o.regionId);
  if (objektArt(o) === 'MFH') return `Haus ${ort}, ${einheiten.length} Einheiten`;
  const m2 = Math.round((einheiten[0]?.flaecheM2x100 ?? 0) / 100);
  return m2 > 0 ? `Wohnung ${ort}, ${formatZahl(m2)} m²` : `Wohnung ${ort}`;
}

/** Spielstände sind unveränderlich: je Stand einmal rechnen, danach nachschlagen. */
const gemerkt = new WeakMap<object, ReadonlyMap<string, string>>();

function namen(s: Quelle): ReadonlyMap<string, string> {
  const da = gemerkt.get(s);
  if (da) return da;
  const grund = new Map<string, string>();
  for (const [id, o] of Object.entries(s.objekte)) grund.set(id, grundname(o, einheitenVon(s, id)));
  for (const [id, v] of Object.entries(s.verkauf.vollzogen)) grund.set(id, grundname(v.objekt, v.einheiten));
  const anzahl = new Map<string, number>();
  for (const n of grund.values()) anzahl.set(n, (anzahl.get(n) ?? 0) + 1);
  const aus = new Map(
    [...grund].map(([id, n]) => [id, (anzahl.get(n) ?? 0) > 1 ? `${n}, Nr. ${id.replace(/\D/g, '')}` : n]),
  );
  gemerkt.set(s, aus);
  return aus;
}

/** Reihenfolge nach Nummer: O2 vor O10. */
export function nachNummer(a: string, b: string): number {
  return Number(a.replace(/\D/g, '')) - Number(b.replace(/\D/g, ''));
}

/** „Mehrfamilienhaus, 556,96 m², Baujahr 1957“: was der kurze Name weglässt. */
export function objektBeschreibung(s: Quelle, objektId: string): string {
  const o = s.objekte[objektId];
  if (!o) return '';
  const einheiten = einheitenVon(s, objektId);
  const art = objektArt(o) === 'MFH' ? 'Mehrfamilienhaus' : 'Eigentumswohnung';
  const m2x100 = einheiten.reduce((a, e) => a + e.flaecheM2x100, 0);
  const baujahr = einheiten[0]?.baujahr;
  return `${art}, ${formatZahl(m2x100 / 100)} m²${baujahr ? `, Baujahr ${baujahr}` : ''}`;
}

export function objektName(s: Quelle, objektId: string): string {
  return namen(s).get(objektId) ?? 'Unbekanntes Objekt';
}

/** Wie `objektName`, mit „verkauft“ bei Objekten, die dir nicht mehr gehören. */
export function objektNameMitStand(s: Quelle, objektId: string): string {
  const name = objektName(s, objektId);
  return Object.hasOwn(s.verkauf.vollzogen, objektId) ? `${name} (verkauft)` : name;
}

/** Einheit innerhalb ihres Objekts: „Einheit 2“ im Haus, „Wohnung“ bei einer Eigentumswohnung. */
export function einheitKurz(einheitId: string): string {
  const nr = einheitId.split('-')[1];
  return nr ? `Einheit ${nr}` : 'Wohnung';
}

/** Einheit für sich allein: „Einheit 2, Haus Bremen, 7 Einheiten“ oder der Name der Wohnung. */
export function einheitName(s: Quelle, einheitId: string): string {
  const objekt = objektName(s, `O${einheitId.slice(1).split('-')[0]}`);
  return einheitId.includes('-') ? `${einheitKurz(einheitId)}, ${objekt}` : objekt;
}
