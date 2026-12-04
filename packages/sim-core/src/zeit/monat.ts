/**
 * Monats-Pipeline (02 §1.5), Z5-Ausschnitt. Ein „Weiter“ = Teil A für Monat t, dann Teil B (Übergang nach t+1).
 * Die Reihenfolge ist Teil der rulesVersion.
 *
 * Teil A: A01 Einkommen und Lebenshaltung, A13 Liquidität (nur Hinweis bei negativem Konto, Dispo folgt),
 *         A14 Monatsabschluss (Historie, Monatsbericht).
 * Teil B: B01 Uhr t+1, B05 Jahreseröffnung (Januar), B08 Fristen offener Entscheidungen.
 */
import { anteil, bp, cents } from '../kern/geld.ts';
import { jahrVon, type MonthIndex, monatVon, plusMonate } from '../kern/kalender.ts';
import { randInt } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import {
  type Buchung,
  type Nachricht,
  offeneEntscheidungen,
  type Spielstand,
  seedZahl,
} from '../speichern/spielstand.ts';

export type WeiterModus = { typ: 'MONAT' } | { typ: 'BIS_DATUM'; ziel: MonthIndex } | { typ: 'BIS_EREIGNIS' };
export type StoppGrund = 'ENTSCHEIDUNG' | 'ZIEL' | 'LIMIT';

export interface WeiterErgebnis {
  stand: Spielstand;
  simulierteMonate: number;
  stoppGrund?: StoppGrund;
}

const BP_EINS = 10_000;

export function nachrichtenId(code: Nachricht['code'], monat: MonthIndex): string {
  return `${code}-${monat}`;
}

/** Netto im Monat t: fest oder (S4) Durchschnitt × Faktor, Faktor gleichverteilt in [1 − s, 1 + s]. */
export function nettoImMonat(stand: Spielstand, t: MonthIndex): number {
  const { nettoMonatCent, nettoSchwankungBp } = stand.spieler;
  if (nettoSchwankungBp === 0) return nettoMonatCent;
  const faktorBp = randInt(
    seedZahl(stand.meta.seed),
    'player',
    t,
    'netto',
    BP_EINS - nettoSchwankungBp,
    BP_EINS + nettoSchwankungBp,
  );
  return anteil(cents(nettoMonatCent), bp(faktorBp));
}

/** Teil A für den laufenden Monat t. */
function teilA(stand: Spielstand): Spielstand {
  const t = stand.uhr.monat;
  // A01 Einkommen und Lebenshaltung
  const netto = nettoImMonat(stand, t);
  const kosten = stand.spieler.lebenshaltungMonatCent;
  const nachGehalt = stand.konten.giroCent + netto;
  const nachKosten = nachGehalt - kosten;
  const buchungen: Buchung[] = [
    { monat: t, art: 'GEHALT', betragCent: netto, saldoNachCent: nachGehalt },
    {
      monat: t,
      art: 'LEBENSHALTUNG',
      betragCent: -kosten,
      saldoNachCent: nachKosten,
      ...(stand.spieler.lebenshaltungGeschaetzt ? { geschaetzt: true as const } : {}),
    },
  ];
  const posteingang: Record<string, Nachricht> = { ...stand.posteingang };

  // A13 Liquidität: einmaliger Hinweis beim ersten negativen Saldo (Dispo kommt später)
  const schonGewarnt = Object.values(posteingang).some((n) => n.code === 'KONTO_NEGATIV');
  if (nachKosten < 0 && !schonGewarnt) {
    const id = nachrichtenId('KONTO_NEGATIV', t);
    posteingang[id] = {
      id,
      code: 'KONTO_NEGATIV',
      monat: t,
      params: { monat: t, saldoCent: nachKosten },
      gelesen: false,
      stoppt: true,
      optionen: ['verstanden'],
      status: 'OFFEN',
    };
  }

  // A14 Monatsabschluss
  const einnahmenCent = netto;
  const ausgabenCent = kosten;
  const saldoCent = einnahmenCent - ausgabenCent;
  const berichtId = nachrichtenId('MONATSABSCHLUSS', t);
  posteingang[berichtId] = {
    id: berichtId,
    code: 'MONATSABSCHLUSS',
    monat: t,
    params: { monat: t, einnahmenCent, ausgabenCent, saldoCent, kontostandCent: nachKosten },
    gelesen: false,
    stoppt: false,
    status: 'INFO',
  };

  return {
    ...stand,
    konten: { ...stand.konten, giroCent: nachKosten },
    journal: [...stand.journal, ...buchungen],
    posteingang,
    historie: [
      ...stand.historie,
      { monat: t, einnahmenCent, ausgabenCent, saldoCent, kontostandCent: nachKosten },
    ],
  };
}

/** Teil B: Übergang in den Monat t+1. */
function teilB(stand: Spielstand): Spielstand {
  // B01 Uhr
  const neu = plusMonate(stand.uhr.monat, 1);
  const posteingang: Record<string, Nachricht> = { ...stand.posteingang };

  // B05 Jahreseröffnung
  if (monatVon(neu) === 1) {
    const id = nachrichtenId('NEUES_JAHR', neu);
    posteingang[id] = {
      id,
      code: 'NEUES_JAHR',
      monat: neu,
      params: { jahr: jahrVon(neu) },
      gelesen: false,
      stoppt: false,
      status: 'INFO',
    };
  }

  // B08 Fristen: offene Entscheidungen mit Frist ≤ neuer Monat verfallen
  for (const id of Object.keys(posteingang)) {
    const n = posteingang[id] as Nachricht;
    if (n.status === 'OFFEN' && n.frist !== undefined && n.frist <= neu) {
      posteingang[id] = { ...n, status: 'VERFALLEN', stoppt: false };
    }
  }

  return { ...stand, uhr: { ...stand.uhr, monat: neu }, posteingang };
}

/** Ein vollständiger Monatsschritt ohne Stoppprüfung. */
export function monatsSchritt(stand: Spielstand): Spielstand {
  return teilB(teilA(stand));
}

/**
 * „Weiter“ (02 §1.5). Offene Entscheidungen (`stoppt`) halten in jedem Modus vor dem nächsten Schritt an.
 * `BIS_DATUM` ohne Stopp ist bitgleich zu n × `MONAT` (INV-22).
 */
export function weiter(stand: Spielstand, modus: WeiterModus): WeiterErgebnis {
  let s = stand;
  let n = 0;
  const limit =
    modus.typ === 'MONAT'
      ? 1
      : modus.typ === 'BIS_EREIGNIS'
        ? pw('spiel.weiter.bisEreignisLimit')
        : Math.max(0, modus.ziel - stand.uhr.monat);
  while (n < limit) {
    if (offeneEntscheidungen(s).length > 0)
      return { stand: s, simulierteMonate: n, stoppGrund: 'ENTSCHEIDUNG' };
    s = monatsSchritt(s);
    n++;
  }
  if (modus.typ === 'BIS_DATUM') return { stand: s, simulierteMonate: n, stoppGrund: 'ZIEL' };
  if (modus.typ === 'BIS_EREIGNIS') {
    // Nach dem letzten Schritt neu aufgetretene Entscheidung hat Vorrang vor dem Limit.
    const grund = offeneEntscheidungen(s).length > 0 ? 'ENTSCHEIDUNG' : 'LIMIT';
    return { stand: s, simulierteMonate: n, stoppGrund: grund };
  }
  return { stand: s, simulierteMonate: n };
}
