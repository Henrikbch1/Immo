import { type Grundriss, pw, type RaumArt, type Schnitt, type SchnittMerkmal } from '@immo/sim-core';
import { raumName } from './GrundrissZeichnung.tsx';

const eine = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const zwei = new Intl.NumberFormat('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const NBSP = '\u00a0';
const meter = (cm: number) => `${zwei.format(cm / 100)}${NBSP}m`;

export const HIMMEL = [
  'Norden',
  'Nordosten',
  'Osten',
  'Südosten',
  'Süden',
  'Südwesten',
  'Westen',
  'Nordwesten',
];

const SONNE = [
  'kaum direkte Sonne',
  'Sonne nur am frühen Morgen',
  'Sonne am Vormittag',
  'Sonne bis zum Mittag',
  'Sonne fast den ganzen Tag',
  'Sonne vom Mittag bis zum Abend',
  'Sonne am Nachmittag und Abend',
  'Sonne nur am späten Abend',
];

/** „durch das Wohnzimmer“, „ins Schlafzimmer“. */
const DURCH: Readonly<Partial<Record<RaumArt, string>>> = {
  WOHNEN: 'das Wohnzimmer',
  WOHNKUECHE: 'die Wohnküche',
  SCHLAFEN: 'das Schlafzimmer',
  ZIMMER: 'ein anderes Zimmer',
  KUECHE: 'die Küche',
  BAD: 'das Bad',
};
const INS: Readonly<Partial<Record<RaumArt, string>>> = {
  WOHNEN: 'Ins Wohnzimmer',
  WOHNKUECHE: 'In die Wohnküche',
  SCHLAFEN: 'Ins Schlafzimmer',
  ZIMMER: 'In ein Zimmer',
  KUECHE: 'In die Küche',
  BAD: 'Ins Bad',
};

export interface Befund {
  code: string;
  text: string;
  /** Raum, um den es geht; die Zeichnung hebt ihn hervor. */
  raum?: string | undefined;
}

/** Befund mit seiner Seite: spricht dafür oder dagegen. Sie folgt aus dem Satz, nicht aus der Punktzahl. */
type Zeile = Befund & { fuer: boolean };

const NAME: Readonly<Partial<Record<RaumArt, string>>> = {
  WOHNEN: 'Das Wohnzimmer',
  WOHNKUECHE: 'Die Wohnküche',
  SCHLAFEN: 'Das Schlafzimmer',
  ZIMMER: 'Ein Zimmer',
};

function saetze(m: SchnittMerkmal, g: Grundriss): Zeile | Zeile[] | null {
  const n = (k: string) => Number(m.werte[k] ?? 0);
  const s = (k: string) => String(m.werte[k] ?? '');
  const raumVon = (id: string) => g.raeume.find((r) => r.id === id);
  const name = (id: string) => {
    const r = raumVon(id);
    if (!r) return 'Ein Zimmer';
    return r.id === 'berliner' ? `Das ${raumName(r)}` : (NAME[r.art] ?? raumName(r));
  };
  const gut = m.urteil === 'GUT';
  switch (m.code) {
    case 'FORM': {
      if (gut)
        return {
          code: m.code,
          fuer: true,
          text: 'Alle Zimmer haben eine Form, die sich gut möblieren lässt.',
        };
      const wer = name(s('raum'));
      const masse = `${meter(n('breiteCm'))} breit und ${meter(n('laengeCm'))} lang`;
      if (s('grund') === 'KLEIN') {
        const r = raumVon(s('raum'));
        const m2 = r ? eine.format((r.b * r.t) / 10_000) : '';
        return {
          code: m.code,
          fuer: false,
          raum: s('raum'),
          text: `${wer} hat nur ${m2}${NBSP}m². Zum Vergleich: Geförderte Wohnungen in NRW brauchen je Zimmer mindestens 10${NBSP}m².`,
        };
      }
      return {
        code: m.code,
        fuer: false,
        raum: s('raum'),
        text:
          n('verhaeltnis') >= 200
            ? `${wer} ist ein Schlauch: ${masse}. Möbel passen dort fast nur an eine Wand.`
            : `${wer} ist lang und schmal: ${masse}.`,
      };
    }
    case 'WEGE': {
      if (n('gefangen') === 0)
        return g.zimmer === 1
          ? null
          : { code: m.code, fuer: true, text: 'Jedes Zimmer hat eine eigene Tür zum Flur.' };
      // Eine Küche am Wohnzimmer spricht weder dafür noch dagegen.
      if (!n('stoert')) return null;
      const art = s('art') as RaumArt;
      const durch = raumVon(s('durch'));
      const weg =
        durch?.id === 'berliner' ? 'das Berliner Zimmer' : (DURCH[s('durchArt') as RaumArt] ?? 'ein Zimmer');
      const folge =
        art === 'KUECHE'
          ? ''
          : s('durchArt') === 'KUECHE'
            ? 'Die Küche wird so zum Flur.'
            : art === 'BAD'
              ? 'Nachts läuft jeder dort durch.'
              : 'Getrennt nutzen lassen sich die beiden kaum.';
      return {
        code: m.code,
        fuer: false,
        raum: s('raum'),
        text: `${INS[art] ?? 'In ein Zimmer'} kommst du nur durch ${weg}.${folge ? ` ${folge}` : ''}`,
      };
    }
    case 'LICHT': {
      const zeilen: Zeile[] = [
        {
          code: 'AUSRICHTUNG',
          fuer: n('sonne') >= 60,
          text: `Das Wohnzimmer schaut nach ${HIMMEL[n('richtung')]}: ${SONNE[n('richtung')]}.`,
        },
        n('quer')
          ? { code: 'LUEFTEN', fuer: true, text: 'Fenster gibt es auf zwei Seiten, du kannst quer lüften.' }
          : {
              code: 'LUEFTEN',
              fuer: false,
              text: 'Alle Fenster liegen auf einer Seite, quer lüften geht nicht.',
            },
      ];
      if (n('dunkel') > 0)
        zeilen.unshift({
          code: 'DUNKEL',
          fuer: false,
          raum: s('dunkelRaum'),
          text: `${name(s('dunkelRaum'))} bekommt wenig Tageslicht. Die Fenster machen weniger als ein Achtel der Bodenfläche aus.`,
        });
      return zeilen;
    }
    case 'FLUR': {
      // Im üblichen Rahmen spricht der Flur weder dafür noch dagegen.
      if (!gut && n('anteilBp') <= pw('grundriss.flur.viel')) return null;
      const anteil = `${Math.round(n('anteilBp') / 100)}${NBSP}%`;
      return {
        code: m.code,
        fuer: gut,
        raum: g.raeume.find((r) => r.art === 'FLUR')?.id,
        text: gut
          ? `Der Flur braucht nur ${anteil} der Wohnfläche.`
          : `Der Flur nimmt ${anteil} der Wohnfläche ein. Üblich sind geschätzt 10 bis 15${NBSP}%.`,
      };
    }
    case 'BAD':
      return {
        code: m.code,
        fuer: n('fenster') > 0,
        raum: g.raeume.find((r) => r.art === 'BAD')?.id,
        text: n('fenster')
          ? `Das Bad hat ein Fenster${n('wanne') ? ' und Platz für eine Wanne' : ''}.`
          : 'Das Bad hat kein Fenster. Feuchte Luft muss über einen Lüfter hinaus.',
      };
    case 'BALKON': {
      if (!n('da')) return { code: m.code, fuer: false, text: 'Es gibt keinen Balkon.' };
      const lage = `Der Balkon liegt nach ${HIMMEL[n('richtung')]} und ist ${meter(n('tiefeCm'))} tief.`;
      return {
        code: m.code,
        fuer: gut,
        text: `${lage} ${n('passt') ? 'Ein Tisch mit Stühlen passt darauf.' : 'Für einen Tisch ist das knapp.'}`,
      };
    }
    case 'MOEBEL': {
      const fehlt = s('fehlt').split(',').filter(Boolean);
      if (fehlt.length === 0)
        return {
          code: m.code,
          fuer: true,
          text: 'Bett, Schrank, Sofa, Küchenzeile und Esstisch finden Platz.',
        };
      const wort: Record<string, string> = {
        DOPPELBETT: 'ein Doppelbett',
        SOFA: 'ein Sofa',
        KUECHENZEILE: 'eine volle Küchenzeile',
        ESSTISCH: 'einen Esstisch',
      };
      return {
        code: m.code,
        fuer: false,
        text: `Für ${fehlt.map((f) => wort[f]).join(' und ')} fehlt der Platz.`,
      };
    }
  }
}

/** Sätze zum Schnitt, getrennt nach Vorteil und Nachteil. Wichtigstes zuerst. */
export function befunde(g: Grundriss, s: Schnitt): { dafuer: Befund[]; dagegen: Befund[] } {
  const rang = [...s.merkmale].sort((a, b) => a.punkte - b.punkte);
  const seite = (fuer: boolean, merkmale: readonly SchnittMerkmal[]) =>
    merkmale.flatMap((m): Befund[] => [saetze(m, g) ?? []].flat().filter((z) => z.fuer === fuer));
  return { dafuer: seite(true, s.merkmale), dagegen: seite(false, rang) };
}
