/** Worte zu „Dein Auge“ (Z26 T3). Gezählt wird in `aufloesung/auge.ts`. */
import { AUGE_BEREICHE, type AugeBereich, auge, type Erkennbar, type Spielstand } from '@immo/sim-core';
import { gross, zahlwort } from './aufloesung.ts';

export interface AugeAnsicht {
  satz: string;
  spalten: string[];
  zeilen: Array<{ titel: string; strich: 'voll' | 'gestrichelt' | 'blass'; werte: number[] }>;
  rat: string;
}

const SPALTE: Readonly<Record<AugeBereich, string>> = {
  HAUS: 'Haus',
  GEMEINSCHAFT: 'Papiere',
  MIETE: 'Miete',
};

const ZEILEN: ReadonlyArray<{
  e: Erkennbar;
  titel: string;
  strich: AugeAnsicht['zeilen'][number]['strich'];
}> = [
  { e: 'ERKANNT', titel: 'Erkannt', strich: 'voll' },
  { e: 'UEBERSEHEN', titel: 'Übersehen', strich: 'gestrichelt' },
  { e: 'NICHT_GEPRUEFT', titel: 'Nicht geprüft', strich: 'blass' },
  { e: 'VERBORGEN', titel: 'Nicht zu erkennen', strich: 'blass' },
];

type Luecke = Extract<Erkennbar, 'UEBERSEHEN' | 'NICHT_GEPRUEFT'>;

const RAT: Readonly<Record<AugeBereich, Readonly<Record<Luecke, string>>>> = {
  HAUS: {
    UEBERSEHEN:
      'Am häufigsten siehst du am Haus ein Zeichen und streichst es nicht an. Streich im Zweifel an, ein Gutachter klärt, was dahintersteckt.',
    NICHT_GEPRUEFT:
      'Am häufigsten fehlt dir der Blick ins Haus. Geh beim nächsten Rundgang alle Stellen ab, bevor du entscheidest.',
  },
  GEMEINSCHAFT: {
    UEBERSEHEN:
      'Am häufigsten überliest du etwas in Protokoll und Baulasten. Such dort nach aufgeschobenen Arbeiten und nach Eintragungen.',
    NICHT_GEPRUEFT:
      'Am häufigsten fehlen dir Protokoll und Baulasten. Fordere die Unterlagen an, bevor du bietest.',
  },
  MIETE: {
    UEBERSEHEN:
      'Am häufigsten überliest du Rückstände beim Mieter. Vergleiche in den Unterlagen die Zahlungen mit der Miete.',
    NICHT_GEPRUEFT:
      'Am häufigsten bleibt offen, ob der Mieter zahlt. Fordere die Unterlagen an, dort stehen die Zahlungseingänge.',
  },
};

/** `null`, solange kein Mangel herausgekommen ist. */
export function augeAnsicht(s: Spielstand): AugeAnsicht | null {
  const a = auge(s);
  if (a.gesamt === 0) return null;
  const erkannt = AUGE_BEREICHE.reduce((n, b) => n + a.bereiche[b].ERKANNT, 0);
  let luecke: { b: AugeBereich; e: Luecke; n: number } | null = null;
  for (const b of AUGE_BEREICHE)
    for (const e of ['UEBERSEHEN', 'NICHT_GEPRUEFT'] as const) {
      const n = a.bereiche[b][e];
      if (n > (luecke?.n ?? 0)) luecke = { b, e, n };
    }
  return {
    satz:
      a.gesamt === 1
        ? `Bisher kam ein Mangel heraus, den ein Verkäufer nicht genannt hatte. Du hast ihn vorher ${erkannt === 1 ? 'erkannt' : 'nicht erkannt'}.`
        : `Bisher kamen ${zahlwort(a.gesamt)} Mängel heraus, die ein Verkäufer nicht genannt hatte. ${
            erkannt === 0
              ? 'Keinen davon'
              : erkannt === a.gesamt
                ? 'Alle'
                : `${erkannt === 1 ? 'Einen' : gross(zahlwort(erkannt))} davon`
          } hast du vorher erkannt.`,
    spalten: AUGE_BEREICHE.map((b) => SPALTE[b]),
    zeilen: ZEILEN.map((z) => ({
      titel: z.titel,
      strich: z.strich,
      werte: AUGE_BEREICHE.map((b) => a.bereiche[b][z.e]),
    })),
    rat: luecke ? RAT[luecke.b][luecke.e] : 'Was zu erkennen war, hast du erkannt.',
  };
}
