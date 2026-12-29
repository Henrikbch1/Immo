/**
 * Lesesicht auf das Netzwerk: je möglichem Kontakt Name, Beziehung, was sie heute bringt, was als Nächstes frei wird und was
 * ein Treffen kostet und ändert (Folgenvorschau, ändert nichts, INV-08).
 */
import { eigeneBanken } from '../bank/profile.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import {
  BEZIEHUNG_MAX,
  gibtHinweise,
  nachlassBp,
  nachTreffen,
  startBeziehung,
  tippChanceBp,
  treffenDeckel,
  zaehleGeschaefte,
} from './logik.ts';
import { kontaktName } from './namen.ts';
import { type Kontakt, type KontaktRolle, kontaktId, teileKontaktId } from './typen.ts';

export type KontaktStufe = 'UNBEKANNT' | 'FLUECHTIG' | 'BEKANNT' | 'GUT' | 'ENG';

export interface KontaktWirkung {
  /** Chance auf ein Angebot ohne Inserat je Monat (Basispunkte), 0 = keine Hinweise. */
  tippChanceBp: number;
  /** Preisabschlag auf Handwerkerangebote (Basispunkte). */
  nachlassBp: number;
}

export interface KontaktSicht {
  id: string;
  rolle: KontaktRolle;
  /** Region (Makler, Handwerker) oder Bank (Bankberater). */
  bezug: string;
  name: string;
  /** Du hast dich vorgestellt (erstes Treffen). */
  bekannt: boolean;
  beziehung: number;
  stufe: KontaktStufe;
  geschaefte: number;
  letzterKontakt: MonthIndex | null;
  /** Monat, ab dem die Beziehung ohne Kontakt nachlässt. */
  verfallAb: MonthIndex | null;
  wirkung: KontaktWirkung;
  /** Nächste Verbesserung: ab welcher Beziehung sie gilt; null, wenn nichts mehr kommt. */
  naechste: { ab: number; wirkung: KontaktWirkung } | null;
  /** Treffen allein reichen für `naechste` nicht, es braucht ein gemeinsames Geschäft. */
  naechsteBrauchtGeschaeft: boolean;
  treffen: {
    kostenCent: number;
    ap: number;
    /** Beziehung nach dem Treffen. */
    beziehungNachher: number;
    wirkungNachher: KontaktWirkung;
    /** Frühester Monat des nächsten Treffens; null, wenn es sofort geht. */
    wiederAb: MonthIndex | null;
  };
  /** Aktive Angebote, die von diesem Kontakt kommen. */
  offeneHinweise: string[];
}

export function kontaktOrNull(s: Pick<Spielstand, 'netzwerk'>, id: string): Kontakt | null {
  const alle = s.netzwerk?.kontakte;
  return alle && Object.hasOwn(alle, id) ? (alle[id] as Kontakt) : null;
}

/** Gibt es diesen Kontakt in diesem Spiel (Region mit Markt oder Bank des Spiels)? */
export function kontaktMoeglich(s: Pick<Spielstand, 'regionen' | 'bank'>, id: string): boolean {
  const k = teileKontaktId(id);
  if (!k) return false;
  // Einen Berater hast du nur bei deinen eigenen Banken, nicht bei denen des Vermittlers (Z24).
  if (k.rolle === 'BANKBERATER') return eigeneBanken(s).some((b) => b.id === k.bezug);
  return Object.hasOwn(s.regionen, k.bezug);
}

export function kontaktStufe(beziehung: number): Exclude<KontaktStufe, 'UNBEKANNT'> {
  if (beziehung >= pw('player.netzwerk.stufe.eng')) return 'ENG';
  if (beziehung >= pw('player.netzwerk.stufe.gut')) return 'GUT';
  if (beziehung >= pw('player.netzwerk.stufe.bekannt')) return 'BEKANNT';
  return 'FLUECHTIG';
}

export function kontaktWirkung(rolle: KontaktRolle, beziehung: number): KontaktWirkung {
  return { tippChanceBp: tippChanceBp(rolle, beziehung), nachlassBp: nachlassBp(rolle, beziehung) };
}

function naechsteWirkung(rolle: KontaktRolle, beziehung: number): KontaktSicht['naechste'] {
  if (gibtHinweise(rolle)) {
    const schwelle = pw(`player.netzwerk.schwelle.${rolle}`);
    // Über der Schwelle wächst die Chance mit jedem Punkt; das Ziel ist dann die engste Beziehung.
    const ab = beziehung < schwelle ? schwelle : BEZIEHUNG_MAX;
    return beziehung >= BEZIEHUNG_MAX ? null : { ab, wirkung: kontaktWirkung(rolle, ab) };
  }
  const heute = nachlassBp(rolle, beziehung);
  for (let b = beziehung + 1; b <= BEZIEHUNG_MAX; b++) {
    if (nachlassBp(rolle, b) > heute) return { ab: b, wirkung: kontaktWirkung(rolle, b) };
  }
  return null;
}

/** Aktive Angebote eines Kontakts, neueste zuerst. */
export function offeneHinweise(s: Pick<Spielstand, 'angebote'>, id: string): string[] {
  return Object.values(s.angebote)
    .filter((a) => a.kontaktId === id && a.status === 'AKTIV')
    .sort((a, b) => b.eingestellt - a.eingestellt || (a.id < b.id ? -1 : 1))
    .map((a) => a.id);
}

export function treffenWiederAb(s: Pick<Spielstand, 'uhr'>, k: Kontakt | null): MonthIndex | null {
  if (!k) return null;
  const ab = (k.letztesTreffen + pw('player.netzwerk.treffen.pause')) as MonthIndex;
  return ab > s.uhr.monat ? ab : null;
}

export function kontaktSicht(s: Spielstand, id: string): KontaktSicht | null {
  const teile = teileKontaktId(id);
  if (!teile || !kontaktMoeglich(s, id)) return null;
  const { rolle, bezug } = teile;
  const k = kontaktOrNull(s, id);
  const geschaefte = k ? k.geschaefte : zaehleGeschaefte(s, id);
  const beziehung = k?.beziehung ?? 0;
  const nachher = k ? nachTreffen(k.beziehung, geschaefte) : startBeziehung(rolle, geschaefte);
  const naechste = naechsteWirkung(rolle, beziehung);
  return {
    id,
    rolle,
    bezug,
    name: kontaktName(s.meta.seed, id),
    bekannt: k !== null,
    beziehung,
    stufe: k ? kontaktStufe(k.beziehung) : 'UNBEKANNT',
    geschaefte,
    letzterKontakt: k?.letzterKontakt ?? null,
    verfallAb: k ? ((k.letzterKontakt + pw('player.netzwerk.verfall.schonfrist')) as MonthIndex) : null,
    wirkung: k ? kontaktWirkung(rolle, k.beziehung) : { tippChanceBp: 0, nachlassBp: 0 },
    naechste,
    naechsteBrauchtGeschaeft: naechste !== null && naechste.ab > treffenDeckel(geschaefte),
    treffen: {
      kostenCent: pw('player.netzwerk.treffen.kostenCent'),
      ap: pw('player.ap.kosten.netzwerkPflegen'),
      beziehungNachher: nachher,
      wirkungNachher: kontaktWirkung(rolle, nachher),
      wiederAb: treffenWiederAb(s, k),
    },
    offeneHinweise: offeneHinweise(s, id),
  };
}

/** Alle Kontakte, die du schon getroffen hast, engste zuerst. */
export function bekannteKontakte(s: Spielstand): KontaktSicht[] {
  return Object.keys(s.netzwerk?.kontakte ?? {})
    .map((id) => kontaktSicht(s, id))
    .filter((k): k is KontaktSicht => k !== null)
    .sort((a, b) => b.beziehung - a.beziehung || (a.id < b.id ? -1 : 1));
}

/** Preisabschlag deines Handwerkers in der Region eines Objekts (0 ohne Kontakt). */
export function handwerkerNachlassBp(s: Pick<Spielstand, 'netzwerk'>, regionId: string): number {
  const k = kontaktOrNull(s, kontaktId('HANDWERKER', regionId));
  return k ? nachlassBp('HANDWERKER', k.beziehung) : 0;
}
