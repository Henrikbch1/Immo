/**
 * Ansicht des Lernpfads (S-33, Z18): Karten für K1 bis K9 mit Lernzielen, Dauer, Status und bestem Ergebnis. Gesperrte
 * Kapitel bleiben sichtbar und nennen ihre Voraussetzung (keine versteckten Inhalte). K4 bis K9 sind Leerzustände mit Sprint-Hinweis.
 */
import type { Kapitel } from '@immo/content';
import type { LernpfadFortschritt } from '../../lernpfad/fortschritt.ts';

/** `geschafft`: das Kapitel läuft noch, die Lernziele sind aber schon erreicht (oder das Szenario-Ende). */
export type KapitelStatus = 'abgeschlossen' | 'laeuft' | 'geschafft' | 'offen' | 'gesperrt' | 'geplant';

export interface KarteAnsicht {
  id: string;
  titel: string;
  beschreibung: string;
  lernziele: { id: string; titel: string }[];
  dauer: string | null;
  status: KapitelStatus;
  /** Text der Voraussetzung bei gesperrten Kapiteln. */
  voraussetzung: string | null;
  /** Bestes Ergebnis, zum Beispiel „2 von 2 Lernzielen“. */
  ergebnis: string | null;
  /** Hinweis bei geplanten Kapiteln. */
  sprint: string | null;
}

/** Geplante Kapitel (01 §4.1) und der Sprint, ab dem sie kommen (K4, K5 in Z19, der Rest später). */
export const GEPLANTE_KAPITEL: readonly {
  id: string;
  titel: string;
  beschreibung: string;
  sprint: string;
}[] = [
  {
    id: 'K4',
    titel: 'Das erste Jahr',
    beschreibung: 'Hausgeld, Nebenkostenabrechnung, Anlage V und Steuererstattung.',
    sprint: 'Sprint Z19',
  },
  {
    id: 'K5',
    titel: 'Mieterhöhung rechtssicher',
    beschreibung: 'Vergleichsmiete, Kappungsgrenze, Fristen und Begründungsmittel.',
    sprint: 'Sprint Z19',
  },
  {
    id: 'K6',
    titel: 'Sanierungsstau im Mehrfamilienhaus',
    beschreibung: 'Bauteile, Modernisierung und was sich umlegen lässt.',
    sprint: 'einem späteren Sprint',
  },
  {
    id: 'K7',
    titel: 'Anschlussfinanzierung nach Zinsanstieg',
    beschreibung: 'Zinsbindung, Forward-Darlehen und eine Rate, die deutlich steigt.',
    sprint: 'einem späteren Sprint',
  },
  {
    id: 'K8',
    titel: 'Skalieren',
    beschreibung: 'Portfolio betrachten, Beleihungsreserven und Puffer.',
    sprint: 'einem späteren Sprint',
  },
  {
    id: 'K9',
    titel: 'Krise',
    beschreibung: 'Mietausfall und einen Großschaden überstehen.',
    sprint: 'einem späteren Sprint',
  },
];

export function dauerText(d: readonly [number, number]): string {
  return `${d[0]} bis ${d[1]} Minuten`;
}

function ergebnisText(k: Kapitel, f: LernpfadFortschritt): string | null {
  const e = f.kapitel[k.id];
  if (!e) return null;
  return `${e.erreicht.length} von ${k.lernziele.length} Lernzielen${e.versuche > 1 ? `, ${e.versuche} Versuche` : ''}`;
}

export function kapitelStatus(
  k: Kapitel,
  f: LernpfadFortschritt,
  laeuft: string | null,
  laufFertig = false,
): KapitelStatus {
  if (laeuft === k.id) return laufFertig ? 'geschafft' : 'laeuft';
  if (f.kapitel[k.id]?.abgeschlossen) return 'abgeschlossen';
  const offen = k.voraussetzungen.filter((v) => !f.kapitel[v]?.abgeschlossen);
  return offen.length > 0 ? 'gesperrt' : 'offen';
}

export function lernpfadAnsicht(
  kapitel: readonly Kapitel[],
  f: LernpfadFortschritt,
  laeuft: string | null,
  laufFertig = false,
): KarteAnsicht[] {
  const aktiv: KarteAnsicht[] = kapitel.map((k) => {
    const status = kapitelStatus(k, f, laeuft, laufFertig);
    const offen = k.voraussetzungen.filter((v) => !f.kapitel[v]?.abgeschlossen);
    return {
      id: k.id,
      titel: k.titel,
      beschreibung: k.beschreibung,
      lernziele: k.lernziele.map((z) => ({ id: z.id, titel: z.titel })),
      dauer: dauerText(k.dauerMinuten),
      status,
      voraussetzung:
        status === 'gesperrt' ? `Baut auf ${offen.join(' und ')} auf. Du kannst trotzdem beginnen.` : null,
      ergebnis: ergebnisText(k, f),
      sprint: null,
    };
  });
  const bekannt = new Set(kapitel.map((k) => k.id));
  const geplant: KarteAnsicht[] = GEPLANTE_KAPITEL.filter((g) => !bekannt.has(g.id)).map((g) => ({
    id: g.id,
    titel: g.titel,
    beschreibung: g.beschreibung,
    lernziele: [],
    dauer: null,
    status: 'geplant',
    voraussetzung: null,
    ergebnis: null,
    sprint: `Dieses Kapitel kommt in ${g.sprint}.`,
  }));
  return [...aktiv, ...geplant];
}

export const STATUS_TEXT: Record<KapitelStatus, string> = {
  abgeschlossen: 'Abgeschlossen',
  laeuft: 'Läuft gerade',
  geschafft: 'Läuft, Ziele erreicht',
  offen: 'Bereit',
  gesperrt: 'Empfohlen nach der Voraussetzung',
  geplant: 'Geplant',
};

/** Fading der Musterlösung (03 §3.8.3): erste Begegnung mit einer Aktion vorgerechnet, zweite verkürzt, danach ausgeblendet. */
export type Fading = 'voll' | 'kurz' | 'aus';

export function fadingFuer(frueherGesehen: number): Fading {
  return frueherGesehen <= 0 ? 'voll' : frueherGesehen === 1 ? 'kurz' : 'aus';
}
