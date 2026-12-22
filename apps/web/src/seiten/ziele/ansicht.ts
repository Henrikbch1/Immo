/**
 * Ansichtsmodell der Seite „Ziele, Meilensteine, Statistiken“ (S-37, Z21 T4). Alle Zahlen aus dem Kern; jede Statistik
 * trägt einen Satz „Was folgt daraus?“ (AK-S37-1). Keine Streaks, keine Rangliste, kein Vergleich mit anderen.
 */
import { LEKTION_TITEL, ZIEL_VORLAGEN, type ZielVorlage } from '@immo/content';
import {
  aktiveZiele,
  auszeichnungen,
  cashflowFenster,
  jeMonat,
  MEILENSTEIN_IDS,
  type MeilensteinId,
  type MonthIndex,
  marktwertSumme,
  meilensteinStand,
  nettovermoegenBand,
  restschuldSumme,
  type Spielstand,
  vollstaendigePruefungen,
  type Welt,
  type Ziel,
  type ZielArt,
  type ZielPrognose,
  zielFortschritt,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, monatLang } from '../../spiel/texte.ts';
import { AUSZEICHNUNG_TEXT, MEILENSTEIN_TEXT, ZIEL_TITEL } from './texte.ts';

/** Wert einer Zielart als Text (Geld in Euro, Anzahl als Zahl). */
export function zielWertText(art: ZielArt, wert: number): string {
  if (art === 'PRUEFUNGEN') return wert === 1 ? '1 Prüfung' : `${wert} Prüfungen`;
  if (art === 'STRESSTEST') return wert >= 1 ? 'bestanden' : 'nicht bestanden';
  return euro(wert, true);
}

export interface ZielZeile {
  id: string;
  art: ZielArt;
  titel: string;
  istText: string;
  zielText: string;
  bisText: string | null;
  anteilBp: number;
  zustand: 'erreicht' | 'verfehlt' | 'offen';
  /** Was folgt daraus? */
  satz: string;
  mitPrognose: boolean;
}

function zielSatz(z: Ziel, erreicht: boolean, verfehlt: boolean, ist: number, ziel: number): string {
  if (erreicht) {
    const wann = z.ausgang?.status === 'ERREICHT' ? ` im ${monatLang(z.ausgang.monat)}` : '';
    return `Erreicht${wann}. Du kannst das Ziel stehen lassen, anheben oder ein neues setzen.`;
  }
  if (verfehlt)
    return 'Das Datum ist vorbei. Verschiebe es oder gib das Ziel auf; beides bleibt im Verlauf sichtbar.';
  switch (z.art) {
    case 'CASHFLOW_MONAT':
    case 'DAVON_LEBEN':
      return ist < 0
        ? `Dein Bestand kostet dich derzeit ${euro(-ist, true)} im Monat. Erst die Lücke, dann der Überschuss.`
        : `Es fehlen ${euro(ziel - ist, true)} im Monat. Hebel sind Miete, Zins und Kosten, nicht nur weitere Käufe.`;
    case 'NETTOVERMOEGEN':
      return `Es fehlen ${euro(ziel - ist, true)}. Tilgung und Wertentwicklung wirken langsam; die Prognose zeigt eine Spanne, kein Versprechen.`;
    case 'PRUEFUNGEN':
      return `Noch ${ziel - ist} ${ziel - ist === 1 ? 'Angebot' : 'Angebote'} mit Besichtigung und Unterlagen.`;
    case 'STRESSTEST':
      return 'Rechne den Stresstest, um zu sehen, ob dein Konto einen Zinsanstieg trägt.';
  }
}

export function zielZeilen(s: Spielstand, welt: Welt | null, stressBestanden: boolean | null): ZielZeile[] {
  return aktiveZiele(s).map((z) => {
    const f = zielFortschritt(s, welt, z, stressBestanden ?? false);
    const offenStress = z.art === 'STRESSTEST' && stressBestanden === null;
    return {
      id: z.id,
      art: z.art,
      titel: ZIEL_TITEL[z.art],
      istText: offenStress ? 'noch nicht gerechnet' : zielWertText(z.art, f.ist),
      zielText:
        z.art === 'DAVON_LEBEN'
          ? `${euro(f.zielwert, true)} (deine Lebenshaltung)`
          : zielWertText(z.art, f.zielwert),
      bisText: z.bis !== undefined ? monatLang(z.bis) : null,
      anteilBp: offenStress ? 0 : f.anteilBp,
      zustand: f.erreicht ? 'erreicht' : f.verfehlt ? 'verfehlt' : 'offen',
      satz: zielSatz(z, f.erreicht, f.verfehlt, f.ist, f.zielwert),
      mitPrognose: z.bis !== undefined && !f.erreicht && !f.verfehlt && z.art !== 'STRESSTEST',
    };
  });
}

export interface PrognoseText {
  /** Spanne als Text und als Anteile am Ziel (bp), für das Band. */
  satz: string;
  vonBp: number;
  mitteBp: number;
  bisBp: number;
}

export function prognoseText(art: ZielArt, p: ZielPrognose, zielwert: number): PrognoseText {
  const anteil = (w: number) =>
    zielwert > 0 ? Math.max(0, Math.min(10_000, Math.trunc((w * 10_000) / zielwert))) : 0;
  const spanne = `${zielWertText(art, p.band.p10)} bis ${zielWertText(art, p.band.p90)}`;
  const wann = p.erreichtAb
    ? `Im mittleren Pfad erreichst du das Ziel im ${monatLang(p.erreichtAb)}.`
    : 'Im mittleren Pfad erreichst du das Ziel bis dahin nicht.';
  return {
    satz: `Im ${monatLang(p.monat)} liegt der Wert in ${p.pfade} Marktpfaden bei ${spanne}, wenn du nichts weiter tust. ${wann}`,
    vonBp: anteil(p.band.p10),
    mitteBp: anteil(p.band.p50),
    bisBp: anteil(p.band.p90),
  };
}

/** Vorschlag für einen neuen Zielbefehl aus einer Vorlage. */
export function zielAusVorlage(
  v: ZielVorlage,
  monat: MonthIndex,
): { typ: 'zielSetzen'; art: ZielArt; wert: number; bis?: MonthIndex } {
  const wert = v.art === 'PRUEFUNGEN' ? (v.anzahl ?? 1) : (v.wertCent ?? 0);
  return {
    typ: 'zielSetzen',
    art: v.art,
    wert,
    ...(v.jahre ? { bis: (monat + v.jahre * 12) as MonthIndex } : {}),
  };
}

export function freieVorlagen(s: Spielstand): ZielVorlage[] {
  const belegt = new Set(aktiveZiele(s).map((z) => z.art));
  return ZIEL_VORLAGEN.filter((v) => !belegt.has(v.art));
}

export interface MeilensteinZeile {
  id: MeilensteinId;
  titel: string;
  text: string;
  erreichtText: string | null;
  begriff?: string;
  lektion?: { id: string; titel: string };
}

export function meilensteinZeilen(s: Spielstand): MeilensteinZeile[] {
  const stand = meilensteinStand(s);
  return MEILENSTEIN_IDS.map((id) => {
    const t = MEILENSTEIN_TEXT[id];
    const st = stand[id];
    const titel = t.lektion ? LEKTION_TITEL[t.lektion] : undefined;
    return {
      id,
      titel: t.titel,
      text: t.text,
      erreichtText: st === 'OFFEN' ? null : `erreicht im ${monatLang(st.erreicht)}`,
      ...(t.begriff ? { begriff: t.begriff } : {}),
      ...(t.lektion && titel ? { lektion: { id: t.lektion, titel } } : {}),
    };
  });
}

export interface AuszeichnungZeile {
  id: string;
  titel: string;
  text: string;
  erreicht: boolean;
  fortschritt: string;
}

export function auszeichnungZeilen(s: Spielstand): AuszeichnungZeile[] {
  return auszeichnungen(s).map((a) => ({
    id: a.id,
    titel: AUSZEICHNUNG_TEXT[a.id].titel,
    text: AUSZEICHNUNG_TEXT[a.id].text(a.ziel),
    erreicht: a.erreicht,
    fortschritt: `${Math.min(a.ist, a.ziel)} von ${a.ziel}`,
  }));
}

export interface Statistik {
  id: string;
  titel: string;
  wert: string;
  satz: string;
}

/** Vier Statistiken, jede mit einem Satz „Was folgt daraus?“ (AK-S37-1). */
export function statistiken(s: Spielstand, welt: Welt | null): Statistik[] {
  const nv = nettovermoegenBand(s, welt);
  const f = cashflowFenster(s);
  const vor = jeMonat(f.vorSteuernCent, f.monate);
  const nach = jeMonat(f.nachSteuernCent, f.monate);
  const wert = marktwertSumme(s, welt);
  const schuld = restschuldSumme(s);
  const auslaufBp = wert > 0 ? Math.round((schuld * 10_000) / wert) : null;
  const pruef = vollstaendigePruefungen(s);
  const objekte = Object.keys(s.objekte).length;
  return [
    {
      id: 'nettovermoegen',
      titel: 'Nettovermögen',
      wert: `${euro(nv.nominal.mitteCent, true)}, in Kaufkraft vom Spielstart ${euro(nv.real.mitteCent, true)}`,
      satz:
        nv.nominal.mitteCent > nv.real.mitteCent
          ? 'Ein Teil des Zuwachses ist Inflation. Für deine Kaufkraft zählt die zweite Zahl.'
          : 'Ohne Inflation sind beide Zahlen gleich; der Marktwert ist eine Schätzung mit Spanne.',
    },
    {
      id: 'cashflow',
      titel: `Cashflow im Monat, letzte ${f.monate} Monate`,
      wert: `${euro(vor, true)} vor Steuern, ${euro(nach, true)} nach Steuern`,
      satz:
        objekte === 0
          ? 'Ohne Objekt gibt es noch keinen Cashflow aus Immobilien.'
          : vor < 0
            ? 'Du zahlst jeden Monat zu. Die Frage ist, ob dein Puffer diese Zuzahlung über Jahre trägt.'
            : nach < vor
              ? 'Steuern nehmen einen Teil des Überschusses. Für dein Konto zählt die Zahl nach Steuern.'
              : 'Nach Steuern bleibt mindestens so viel wie vorher, etwa durch Abschreibung. Das kann sich ändern, wenn die Abschreibung ausläuft.',
    },
    {
      id: 'beleihung',
      titel: 'Restschuld im Verhältnis zum Marktwert',
      wert: auslaufBp === null ? 'noch kein Objekt' : formatProzentAusBp(auslaufBp, 0),
      satz:
        auslaufBp === null
          ? 'Mit dem ersten Kauf siehst du hier, wie viel deines Bestands der Bank gehört.'
          : 'Je höher der Anteil, desto stärker trifft dich ein Wertverlust oder ein höherer Anschlusszins.',
    },
    {
      id: 'pruefungen',
      titel: 'Vollständig geprüfte Angebote',
      wert: pruef === 1 ? '1 Angebot' : `${pruef} Angebote`,
      satz:
        pruef === 0
          ? 'Besichtigung und Unterlagen vor dem Angebot sind deine billigste Versicherung gegen einen Fehlkauf.'
          : 'Jede Prüfung ist eine Gelegenheit, Nein zu sagen. Ein Nein nach Prüfung ist kein verlorener Monat.',
    },
  ];
}
