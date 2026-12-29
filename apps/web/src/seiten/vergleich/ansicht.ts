/**
 * Vergleich von zwei bis vier Angeboten (S-15, ZP). Alle Spalten rechnen mit denselben Annahmen (AK-S15-1) und mit deinem besten
 * Wissen: Geprüftes vor Spanne vor Exposé (INV-09). „Bester Wert“ steht je Zeile, ein Gesamturteil gibt es nicht.
 */
import {
  type AngebotSicht,
  angebotSichten,
  type PlanAngebot,
  regionSicht,
  type Spielstand,
  schnitteZu,
  spielerSicht,
  type Welt,
} from '@immo/sim-core';
import { formatProzentAusBp, formatZahl } from '@immo/ui';
import { SCHNITT_URTEIL } from '../../spiel/schnitt.ts';
import { euro, flaeche } from '../../spiel/texte.ts';
import { geprueftAnzahl } from '../expose/ansicht.ts';
import { kalkulatorAnsicht } from '../kalkulator/ansicht.ts';
import { vorbelegungAusSicht } from '../kalkulator/vorbelegung.ts';
import { type MarktZeile, zeileAus } from '../markt/ansicht.ts';
import { mietvergleich } from '../markt/mietvergleich.ts';
import { PLATTFORM_NAME } from '../markt/plattformen.ts';
import { vergleiche } from '../markt/vergleichspreis.ts';
import type { Annahmen } from './annahmen.ts';

export interface Zelle {
  text: string;
  /** Zahl für „bester Wert“; `null`, wenn sie fehlt. */
  wert: number | null;
  best: boolean;
  /** Du zahlst jeden Monat drauf: steht mit Minus und in der Warnfarbe (ADR 0012). */
  minus?: true;
}

export interface Zeile {
  name: string;
  /** Wie der Wert entsteht, falls das nicht am Namen zu sehen ist. */
  hinweis?: string;
  /** Der Wert beruht auf geschätzten Kosten. */
  geschaetzt?: true;
  /** Statt „bester Wert“, wenn das falsch klänge. */
  bestText?: string;
  zellen: Zelle[];
  gleich: boolean;
}

export interface Gruppe {
  titel: string;
  zeilen: Zeile[];
}

export interface Spalte {
  id: string;
  titel: string;
  region: string;
  aktiv: boolean;
}

export interface VergleichAnsicht {
  spalten: Spalte[];
  gruppen: Gruppe[];
}

const UNBEKANNT = 'unbekannt';

function daten(s: Spielstand, welt: Welt, sicht: AngebotSicht, an: Annahmen) {
  const region = welt.regionen.find((r) => r.id === sicht.regionId);
  const ort = region ?? { name: sicht.regionId, land: 'HB' as const };
  const z = zeileAus(sicht, ort);
  const markt = region ? angebotSichten(s, region.id).map((a) => zeileAus(a, region)) : [];
  const e = vorbelegungAusSicht(sicht, region, s.einstellungen.annahmen).eingabe;
  const r = kalkulatorAnsicht({ ...e, ...an }, s.uhr.monat, s.einstellungen.annahmen).ergebnis?.r ?? null;
  const m = mietvergleich(sicht, regionSicht(s, welt, sicht.regionId), welt, s.uhr.monat);
  return { sicht, z, r, m, v: vergleiche(z, markt), ort };
}
type Daten = ReturnType<typeof daten>;

type Roh = { text: string; wert?: number | null };
const monatlich = (jahrCent: number): Roh => ({ text: euro(jahrCent / 12, true), wert: jahrCent });
const prozent = (bp: number, nk = 1): Roh => ({ text: formatProzentAusBp(bp, nk), wert: bp });
const OHNE: Roh = { text: UNBEKANNT };

function zeile(
  name: string,
  spalten: readonly Daten[],
  f: (d: Daten) => Roh,
  besser: 'hoch' | 'niedrig' | null = null,
  hinweis?: string,
): Zeile {
  const roh = spalten.map(f);
  const werte = roh.map((r) => r.wert ?? null);
  const da = werte.filter((w): w is number => w !== null);
  const ziel = besser === 'hoch' ? Math.max(...da) : Math.min(...da);
  // „Bester Wert“ nur, wenn es etwas zu vergleichen gibt und nicht alle gleich sind.
  const markiert = besser !== null && da.length > 1 && new Set(da).size > 1;
  return {
    name,
    ...(hinweis ? { hinweis } : {}),
    zellen: roh.map((r, i) => ({
      text: r.text,
      wert: werte[i] ?? null,
      best: markiert && werte[i] === ziel,
    })),
    gleich: new Set(roh.map((r) => r.text)).size <= 1,
  };
}

/** Ein Minus ist nie ein „bester Wert“: Zahlst du überall drauf, heißt der kleinste Betrag „kleinster Zuschuss“. */
function ueberschuss(z: Zeile): Zeile {
  const nurMinus = z.zellen.every((c) => c.wert === null || c.wert < 0);
  return {
    ...z,
    geschaetzt: true,
    ...(nurMinus ? { bestText: 'kleinster Zuschuss' } : {}),
    zellen: z.zellen.map((c) => (c.wert !== null && c.wert < 0 ? { ...c, minus: true as const } : c)),
  };
}

/** Urteil über den Schnitt. Bei einem Haus steht das häufigste da, bei Gleichstand das schlechtere. */
export function grundrissText(seed: string, a: PlanAngebot): string {
  const urteile = schnitteZu(seed, a).map((x) => x.urteil);
  const zahl = (u: (typeof urteile)[number]) => urteile.filter((x) => x === u).length;
  const reihe = (['SCHWACH', 'MITTEL', 'GUT'] as const).toSorted((x, y) => zahl(y) - zahl(x));
  return SCHNITT_URTEIL[reihe[0] as (typeof urteile)[number]];
}

function gruppenAus(s: Spielstand, d: readonly Daten[]): Gruppe[] {
  const preis = (x: MarktZeile): Roh => ({ text: euro(x.preisCent, true), wert: x.preisCent });
  return [
    {
      titel: 'Preis',
      zeilen: [
        zeile('Angebotspreis', d, (x) => preis(x.z), 'niedrig'),
        zeile(
          'Preis je m²',
          d,
          (x) => ({ text: euro(x.z.preisJeM2Cent, true), wert: x.z.preisJeM2Cent }),
          'niedrig',
        ),
        zeile(
          'Abstand zu ähnlichen',
          d,
          (x) =>
            x.v === null
              ? { text: 'zu wenige im Angebot' }
              : {
                  text: `${x.v.abstandBp > 0 ? '+' : ''}${formatProzentAusBp(x.v.abstandBp, 0)}`,
                  wert: x.v.abstandBp,
                },
          'niedrig',
          'Preis je m² gegen die Mitte ähnlicher Angebote der Region',
        ),
        zeile(
          'Kaufnebenkosten',
          d,
          (x) => (x.r ? { text: euro(x.r.knk.summe.wert, true), wert: x.r.knk.summe.wert } : OHNE),
          'niedrig',
          'Steuer, Notar, Grundbuch und Makler',
        ),
      ],
    },
    {
      titel: 'Ertrag',
      zeilen: [
        zeile('Kaltmiete im Monat', d, (x) =>
          x.r
            ? {
                text: euro(x.r.bierdeckel.jahresmiete.wert / 12, true),
                wert: x.r.bierdeckel.jahresmiete.wert,
              }
            : { text: 'keine Miete' },
        ),
        zeile(
          'Miete gegen üblich',
          d,
          (x) =>
            x.m === null
              ? { text: 'keine Miete' }
              : {
                  text: `${x.m.abstandBp > 0 ? '+' : ''}${formatProzentAusBp(x.m.abstandBp, 0)}`,
                  wert: x.m.abstandBp,
                },
          null,
          'Miete je m² gegen das Übliche dort. Weniger heißt Luft nach oben, mehr heißt Risiko beim Mieterwechsel',
        ),
        zeile(
          'Bruttorendite',
          d,
          (x) =>
            x.z.bruttorenditeBp > 0 && x.r
              ? prozent(x.r.bierdeckel.bruttorendite.wert)
              : { text: 'keine Miete' },
          'hoch',
        ),
        {
          ...zeile(
            'Nettorendite',
            d,
            (x) => (x.r ? prozent(x.r.nettorendite.wert) : OHNE),
            'hoch',
            'nach Kaufnebenkosten und Kosten, die du selbst trägst',
          ),
          geschaetzt: true,
        },
      ],
    },
    {
      titel: 'Finanzierung',
      zeilen: [
        zeile(
          'Darlehen',
          d,
          (x) => (x.r ? { text: euro(x.r.darlehen.wert, true), wert: x.r.darlehen.wert } : OHNE),
          'niedrig',
        ),
        zeile(
          'Zins und Tilgung im Monat',
          d,
          (x) => (x.r ? monatlich(x.r.zinsJahr1.wert + x.r.tilgungJahr1.wert) : OHNE),
          'niedrig',
        ),
        ueberschuss(
          zeile(
            'Überschuss im Monat',
            d,
            (x) => (x.r ? monatlich(x.r.kaskade.liquiditaetNachRuecklagen.wert) : OHNE),
            'hoch',
            'nach Rate, Rücklagen und Mietausfall, vor Steuern',
          ),
        ),
      ],
    },
    {
      titel: 'Objekt',
      zeilen: [
        zeile('Lage', d, (x) => ({ text: x.ort.name })),
        zeile('Wohnfläche', d, (x) => ({ text: flaeche(x.sicht.expose.flaecheM2x100) })),
        zeile(
          'Grundriss',
          d,
          (x) => ({ text: grundrissText(s.meta.seed, x.sicht) }),
          null,
          'gezeichnet nach dem Exposé, bei einem Haus die häufigste Bewertung der Wohnungen',
        ),
        zeile('Baujahr', d, (x) => ({ text: String(x.sicht.expose.baujahr) })),
        zeile('Einheiten', d, (x) => ({ text: formatZahl(x.z.einheiten) })),
      ],
    },
    {
      titel: 'Am Markt',
      zeilen: [
        zeile('Dauer', d, (x) => ({
          text:
            x.z.alterMonate === 0 ? 'neu' : x.z.alterMonate === 1 ? '1 Monat' : `${x.z.alterMonate} Monate`,
        })),
        zeile('Preis gesenkt', d, (x) => ({
          text: !x.z.preisgesenkt
            ? 'nein'
            : x.z.senkungBp > 0
              ? `um ${formatProzentAusBp(x.z.senkungBp, 1)}`
              : 'ja',
        })),
        zeile('Inseriert', d, (x) => ({
          text:
            x.z.inserate.length === 0
              ? 'nicht öffentlich'
              : x.z.inserate.map((i) => PLATTFORM_NAME[i.plattform]).join(', '),
        })),
      ],
    },
    {
      titel: 'Was du geprüft hast',
      zeilen: [
        zeile('Geprüfte Merkmale', d, (x) => {
          const g = geprueftAnzahl(x.sicht);
          return { text: `${g.geprueft} von ${g.gesamt}`, wert: g.geprueft };
        }),
        zeile('Belegte Mängel', d, (x) => {
          const summe = Object.values(x.sicht.befunde).reduce((n, k) => n + (k ?? 0), 0);
          // Ohne Prüfung heißt „keine Mängel belegt“ nicht „keine Mängel“.
          if (summe === 0)
            return { text: geprueftAnzahl(x.sicht).geprueft === 0 ? UNBEKANNT : 'keine belegt' };
          return { text: euro(summe, true), wert: summe };
        }),
      ],
    },
  ];
}

export function vergleichAnsicht(
  s: Spielstand,
  welt: Welt,
  ids: readonly string[],
  annahmen: Annahmen,
  nurUnterschiede = false,
): VergleichAnsicht {
  const d = ids
    .filter((id) => Object.hasOwn(s.angebote, id))
    .map((id) => daten(s, welt, spielerSicht(s, id), annahmen));
  const gruppen = gruppenAus(s, d);
  const titel = d.map((x) => `${x.sicht.objektart === 'MFH' ? 'Haus' : 'Wohnung'} ${x.sicht.strasse}`);
  return {
    spalten: d.map((x, i) => ({
      id: x.sicht.id,
      // Zwei Angebote in derselben Straße: Erst die Fläche unterscheidet sie in der Spaltenauswahl.
      titel:
        titel.filter((t) => t === titel[i]).length > 1
          ? `${titel[i]}, ${flaeche(x.sicht.expose.flaecheM2x100)}`
          : (titel[i] as string),
      region: x.ort.name,
      aktiv: x.sicht.status === 'AKTIV',
    })),
    gruppen: nurUnterschiede
      ? gruppen
          .map((g) => ({ ...g, zeilen: g.zeilen.filter((z) => !z.gleich) }))
          .filter((g) => g.zeilen.length > 0)
      : gruppen,
  };
}
