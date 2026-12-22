/**
 * Strategie-Bots (02 §4.1, Z16): regelbasierte Spieler, die nur die öffentliche `SimApi` kennen (Sicht und Befehle, nie die
 * Wahrheit oder den Zufall). Jeder Bot wird einmal je Monat vor dem Monatswechsel aufgerufen. Die Bots sind bewusst einfach:
 * sie prüfen, ob eine Strategie einen Vorteil gegenüber dem Spiel erzwingen kann (Anti-Exploit), nicht, wie ein guter Spieler
 * spielt.
 */

import type { SimApi, SimSicht } from '../api/simApi.ts';
import { OBJEKT_UNTERLAGEN, PERSOENLICHE_UNTERLAGEN } from '../kalkulation/bankkennzahlen.ts';
import { bp, cents } from '../kern/geld.ts';

export type StrategieId =
  | 'nichtstun'
  | 'buy-hold-etw'
  | 'flip'
  | 'hochhebel'
  | 'nichtstun-dann-kaufen'
  | 'vorsichtig'
  | 'streuung'
  | 'mfh-klumpen'
  | 'rendite'
  | 'netzwerk'
  | 'zufall';
/** Die Strategien des P4-Gates (`--gate`); die P5-Bots (Z17) laufen im Nightly und über `--strategie`. */
export const STRATEGIEN: readonly StrategieId[] = [
  'nichtstun',
  'buy-hold-etw',
  'flip',
  'hochhebel',
  'nichtstun-dann-kaufen',
  'vorsichtig',
  'streuung',
  'mfh-klumpen',
  'rendite',
  'netzwerk',
  'zufall',
];

export type Bot = (api: SimApi) => void;

const UNTERLAGEN = [...PERSOENLICHE_UNTERLAGEN, ...OBJEKT_UNTERLAGEN];
const KNK_PUFFER_BP = 1_400;

interface KaufOptionen {
  /** Anteil des Kaufpreises, der über ein Darlehen läuft (Basispunkte); 0 = ohne Darlehen. */
  kreditBp: number;
  maxObjekte: number;
  /** Objektart der Käufe; Standard ETW. */
  art?: 'ETW' | 'MFH';
  /** Wählt das Angebot mit der höchsten Bruttorendite laut Exposé statt des günstigsten. */
  nachRendite?: boolean;
}

interface KaufZustand {
  fehlschlaege: number;
}

/** Ein Schritt des Kaufprozesses je Monat: höchstens ein Kauf zugleich. Liefert true, wenn ein Kauf läuft. */
function kaufSchritt(api: SimApi, opt: KaufOptionen, z: KaufZustand): void {
  const s: SimSicht = api.sicht();
  const laufend = s.deals.find(
    (d) => d.status !== 'ABGELEHNT' && d.status !== 'VERLOREN' && d.status !== 'BESTAND',
  );
  if (laufend) {
    const a = s.angebote.find((x) => x.id === laufend.angebotId);
    const antraege = s.antraege.filter((k) => k.dealId === laufend.id);
    if (opt.kreditBp > 0 && a && antraege.length === 0) {
      const f = api.tue({
        typ: 'kreditanfrage',
        dealId: laufend.id,
        bankIds: ['B1', 'B2', 'B3'],
        wunsch: {
          darlehenCent: cents(Math.round((a.preisCent * opt.kreditBp) / 10_000)),
          zinsbindungJahre: 10,
          anfTilgungBp: bp(200),
        },
        unterlagen: UNTERLAGEN,
      });
      if (f) {
        api.tue({ typ: 'dealAbbrechen', dealId: laufend.id });
        z.fehlschlaege += 1;
      }
      return;
    }
    if (opt.kreditBp > 0 && antraege.length > 0 && !laufend.darlehenId) {
      if (antraege.some((k) => k.status === 'LAEUFT')) return;
      const zusage = antraege.find((k) => k.zusage && k.status === 'BEANTWORTET');
      if (zusage) api.tue({ typ: 'kreditangebotAnnehmen', antragId: zusage.id });
      else {
        api.tue({ typ: 'dealAbbrechen', dealId: laufend.id });
        z.fehlschlaege += 1;
      }
      return;
    }
    if (laufend.aktionen.gegenangebotAnnehmen) api.tue({ typ: 'gegenangebotAnnehmen', dealId: laufend.id });
    else if (laufend.aktionen.beurkunden) api.tue({ typ: 'beurkunden', dealId: laufend.id });
    else if (laufend.aktionen.bieten && a)
      api.tue({ typ: 'kaufangebot', dealId: laufend.id, preisCent: a.preisCent });
    return;
  }
  if (s.objekte.length >= opt.maxObjekte || z.fehlschlaege >= 3) return;
  const grenze =
    opt.kreditBp > 0 ? Number.POSITIVE_INFINITY : (s.giroCent * 10_000) / (10_000 + KNK_PUFFER_BP);
  const wahl = s.angebote

    .filter((a) => a.objektart === (opt.art ?? 'ETW') && a.status === 'AKTIV' && a.preisCent <= grenze)
    .sort(
      (a, b) =>
        (opt.nachRendite ? b.expose.istMieteCent / b.preisCent - a.expose.istMieteCent / a.preisCent : 0) ||
        a.preisCent - b.preisCent ||
        (a.id < b.id ? -1 : 1),
    )[0];
  if (wahl) api.tue({ typ: 'dealStarten', angebotId: wahl.id });
}

/** Verkaufsschritt des Flips: Gutachten, Inserat zum geschätzten Wert, Preis nachziehen, bestes Gebot annehmen. */
function flipVerkaufSchritt(api: SimApi): void {
  const s = api.sicht();
  for (const o of s.objekte) {
    if (o.vorgang === null) {
      if (!o.gutachtenGueltig) api.tue({ typ: 'gutachtenBeauftragen', objektId: o.id });
      else if (o.wertMitteCent !== null)
        api.tue({ typ: 'verkaufStarten', objektId: o.id, kanal: 'MAKLER', listenpreisCent: o.wertMitteCent });
      continue;
    }
    const v = o.vorgang;
    if (v.status !== 'VERMARKTUNG') continue;
    const offene = v.gebote.filter((g) => g.status === 'OFFEN').sort((a, b) => b.preisCent - a.preisCent);
    const bestes = offene[0];
    if (bestes && bestes.preisCent >= (v.listenpreisCent * 9_000) / 10_000)
      api.tue({ typ: 'angebotAnnehmen', vorgangId: v.id, geboteId: bestes.id });
    else if (s.monat - v.beginn >= 3 * (v.preisaenderungen + 1))
      api.tue({
        typ: 'preisAendern',
        vorgangId: v.id,
        listenpreisCent: Math.round(v.listenpreisCent * 0.97),
      });
  }
}

export function erzeugeBot(id: StrategieId): Bot {
  const z: KaufZustand = { fehlschlaege: 0 };
  switch (id) {
    case 'nichtstun':
      return () => undefined;
    case 'buy-hold-etw':
      return (api) => kaufSchritt(api, { kreditBp: 0, maxObjekte: 1 }, z);
    case 'flip':
      return (api) => {
        flipVerkaufSchritt(api);
        kaufSchritt(api, { kreditBp: 0, maxObjekte: 1 }, z);
      };
    case 'hochhebel':
      return (api) => kaufSchritt(api, { kreditBp: 10_000, maxObjekte: 40 }, z);
    case 'vorsichtig':
      // Hälfte Eigenkapital, höchstens zwei Objekte: das Gegenstück zu `hochhebel` (02 §4.2, INV-30).
      return (api) => kaufSchritt(api, { kreditBp: 5_000, maxObjekte: 2 }, z);
    case 'streuung':
      return (api) => kaufSchritt(api, { kreditBp: 8_000, maxObjekte: 5 }, z);
    case 'mfh-klumpen':
      // Wenige große Objekte mit hohem Hebel: das Klumpenrisiko gegenüber `streuung` (02 §4.2, S3).
      return (api) => kaufSchritt(api, { kreditBp: 8_000, maxObjekte: 2, art: 'MFH' }, z);
    case 'rendite':
      return (api) => kaufSchritt(api, { kreditBp: 8_000, maxObjekte: 5, nachRendite: true }, z);
    case 'netzwerk':
      // `rendite`, dazu jeden Monat jedes mögliche Treffen: das Gegenstück, das den Wert des Netzwerks zeigt (02 §2.7).
      return (api) => {
        kaufSchritt(api, { kreditBp: 8_000, maxObjekte: 5, nachRendite: true }, z);
        for (const kontaktId of ['MAKLER-R01', 'BANKBERATER-B1', 'BANKBERATER-B2', 'BANKBERATER-B3'])
          api.tue({ typ: 'netzwerkPflegen', kontaktId });
      };
    case 'zufall': {
      // Fuzz (02 §4.4): wechselnde, aber deterministische Aktionen aus einem eigenen linearen Generator. Er nutzt weder
      // Spielzufall noch Uhr; der Zustand liegt im Bot, also ist ein Lauf mit gleichem Seed gleich.
      let x = 12_345;
      const naechste = () => {
        // 32-Bit-Arithmetik über Math.imul: ein Produkt als Double verliert über 2^53 die unteren Bits (dann nur gerade Werte).
        x = (Math.imul(x, 1_103_515_245) + 12_345) & 0x7fff_ffff;
        return x;
      };
      return (api) => {
        const r = naechste() % 10;
        if (r < 4) kaufSchritt(api, { kreditBp: 5_000 + (naechste() % 5_000), maxObjekte: 6 }, z);
        else if (r < 6) flipVerkaufSchritt(api);
      };
    }
    case 'nichtstun-dann-kaufen': {
      let start: number | null = null;
      return (api) => {
        const m = api.sicht().monat;
        start ??= m;
        if (m - start >= 48) kaufSchritt(api, { kreditBp: 10_000, maxObjekte: 40 }, z);
      };
    }
  }
}
