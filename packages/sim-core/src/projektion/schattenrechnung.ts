/**
 * Schattenrechnung (03 §3.7.4, Z20 T8): Was hätte eine andere Finanzierungszusage in fünf Jahren gekostet? Entscheidung v1
 * ist die Annahme einer Zusage. Gerechnet wird nur mit dem Informationsstand der Entscheidung: dem eingefrorenen
 * Kreditantrag (Basiszins und Zusage). Ohne diesen Snapshot gibt es kein Ergebnis (AK-O09-3), etwa bei Anschluss und
 * Familiendarlehen. Die Rechnung liest nur, sie ändert den Spielstand nicht (INV-08), und nutzt keine verdeckten Werte.
 *
 * Alternativen sind die anderen Zinsbindungen bei gleicher Tilgung (Zins: Zusage minus Aufschlag der eigenen Bindung
 * plus Aufschlag der anderen). Eine höhere Tilgung spart immer Zinsen und ist nur eine Frage der Liquidität; sie zählt
 * deshalb nicht als Alternative (Lektion 15). Vermögen: Wege mit gleichem Betrag unterscheiden sich nach dem Horizont
 * genau um die gezahlten Zinsen; die Liquidität zeigt der Unterschied der Monatsrate.
 */
import { berechneDarlehen, monatsrate } from '../kalkulation/darlehen.ts';
import { type Bp, bp, type Cents, cents } from '../kern/geld.ts';
import { jahrVon, type MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';

const BINDUNGEN = [5, 10, 15, 20] as const;
type Bindung = (typeof BINDUNGEN)[number];

export interface SchattenWeg {
  bindungJahre: number;
  sollzinsBp: Bp;
  anfTilgungBp: Bp;
  rateCent: Cents;
  /** Zinsen im Horizont. */
  zinsenCent: Cents;
  /** Restschuld am Ende des Horizonts. */
  restschuldCent: Cents;
}

export type DamalsErkennbar = 'JA' | 'NEIN' | 'TEILWEISE';
/** Begründung als Code; den Satz formt die Oberfläche. */
export type SchattenGrund =
  | 'GUENSTIGER_GLEICHE_BINDUNG'
  | 'GUENSTIGER_KUERZERE_BINDUNG'
  | 'DEIN_WEG_GUENSTIGER';

export interface Schattenrechnung {
  darlehenId: string;
  antragId: string;
  /** Monat der Entscheidung (Antwort der Bank, angenommen). */
  monat: MonthIndex;
  horizontMonate: number;
  deinWeg: SchattenWeg;
  alternative: SchattenWeg;
  /** Alternative minus dein Weg, je Monat (positiv: die Alternative kostet monatlich mehr). */
  deltaRateCent: number;
  /** Vermögen der Alternative minus deines nach dem Horizont (positiv: die Alternative wäre besser). */
  deltaVermoegenCent: number;
  damalsErkennbar: DamalsErkennbar;
  grund: SchattenGrund;
}

function weg(
  betrag: Cents,
  zinsBp: number,
  tilgungBp: number,
  bindung: number,
  horizont: number,
): SchattenWeg {
  const d = berechneDarlehen({
    betrag,
    sollzins: bp(zinsBp),
    anfangstilgung: bp(tilgungBp),
    zinsbindungJahre: bindung,
  });
  const plan = d.plan.slice(0, horizont);
  return {
    bindungJahre: bindung,
    sollzinsBp: bp(zinsBp),
    anfTilgungBp: bp(tilgungBp),
    rateCent: monatsrate(betrag, bp(zinsBp), bp(tilgungBp)),
    zinsenCent: cents(plan.reduce((a, z) => a + z.zins, 0)),
    restschuldCent: plan.at(-1)?.restschuld ?? betrag,
  };
}

const aufschlag = (j: Bindung) => pw(`bank.basiszins.aufschlag.${j}`);

/** Schattenrechnung zu einem Darlehen; `undefined` ohne angenommenen Kreditantrag mit Zusage (kein Snapshot). */
export function schattenrechnung(s: Spielstand, darlehenId: string): Schattenrechnung | undefined {
  const d = s.darlehen[darlehenId];
  if (!d) return undefined;
  const antrag = Object.values(s.bank.antraege).find(
    (a) => a.dealId === d.dealId && a.status === 'ANGENOMMEN' && a.entscheidung?.typ === 'ZUSAGE',
  );
  const z = antrag?.entscheidung;
  if (!antrag || z?.typ !== 'ZUSAGE') return undefined;
  const eigene = z.zinsbindungJahre as Bindung;
  if (!BINDUNGEN.includes(eigene)) return undefined;
  const horizont = pw('debrief.schatten.horizont');
  const dein = weg(z.darlehenCent, z.sollzinsBp, z.anfTilgungBp, eigene, horizont);
  const kandidaten = BINDUNGEN.filter((j) => j !== eigene).map((j) =>
    weg(z.darlehenCent, z.sollzinsBp - aufschlag(eigene) + aufschlag(j), z.anfTilgungBp, j, horizont),
  );
  // Stärkste Alternative: größter Vorteil im Vermögen; bei Gleichstand die niedrigere Rate, dann die feste Reihenfolge.
  let alt = kandidaten[0] as SchattenWeg;
  for (const k of kandidaten.slice(1)) {
    const v = dein.zinsenCent - k.zinsenCent;
    const vAlt = dein.zinsenCent - alt.zinsenCent;
    if (v > vAlt || (v === vAlt && k.rateCent < alt.rateCent)) alt = k;
  }
  const deltaVermoegenCent = dein.zinsenCent - alt.zinsenCent;
  const deltaRateCent = alt.rateCent - dein.rateCent;
  let grund: SchattenGrund;
  let damalsErkennbar: DamalsErkennbar;
  if (deltaVermoegenCent <= 0) {
    grund = 'DEIN_WEG_GUENSTIGER';
    damalsErkennbar = 'NEIN';
  } else if (alt.bindungJahre < eigene) {
    grund = 'GUENSTIGER_KUERZERE_BINDUNG';
    damalsErkennbar = 'TEILWEISE';
  } else {
    grund = 'GUENSTIGER_GLEICHE_BINDUNG';
    damalsErkennbar = 'JA';
  }
  return {
    darlehenId,
    antragId: antrag.id,
    monat: antrag.antwortMonat,
    horizontMonate: horizont,
    deinWeg: dein,
    alternative: alt,
    deltaRateCent,
    deltaVermoegenCent,
    damalsErkennbar,
    grund,
  };
}

/**
 * Schattenrechnungen für einen Debrief: Entscheidungen im Jahr `jahr` (Monat der Antwort), nach Wirkung sortiert,
 * höchstens `debrief.schatten.anzahl`.
 */
export function schattenrechnungenImJahr(s: Spielstand, jahr: number): Schattenrechnung[] {
  return Object.keys(s.darlehen)
    .sort()
    .flatMap((id) => {
      const r = schattenrechnung(s, id);
      return r && jahrVon(r.monat) === jahr ? [r] : [];
    })
    .sort((a, b) => Math.abs(b.deltaVermoegenCent) - Math.abs(a.deltaVermoegenCent))
    .slice(0, pw('debrief.schatten.anzahl'));
}
