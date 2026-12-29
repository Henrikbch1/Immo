/**
 * Rechenregeln des Netzwerks (02 §2.7), rein: Wachstum durch Treffen und Geschäfte, Verfall ohne Kontakt und die Wirkung der
 * Beziehung. Treffen allein führen nur bis zu einem Deckel, darüber hilft nur ein gemeinsames Geschäft.
 */
import type { MonthIndex } from '../kern/kalender.ts';
import { pw } from '../parameter/parameter.ts';
import type { Spielstand } from '../speichern/spielstand.ts';
import { type Kontakt, type KontaktRolle, teileKontaktId } from './typen.ts';

export const BEZIEHUNG_MAX = 100;

/** Rollen, die Angebote ohne Inserat vermitteln. */
export type TippRolle = Exclude<KontaktRolle, 'HANDWERKER'>;

export function gibtHinweise(rolle: KontaktRolle): rolle is TippRolle {
  return rolle !== 'HANDWERKER';
}

/** Deckel für Treffen: höher, sobald es ein gemeinsames Geschäft gab. */
export function treffenDeckel(geschaefte: number): number {
  return geschaefte > 0
    ? pw('player.netzwerk.deckel.mitGeschaeft')
    : pw('player.netzwerk.deckel.ohneGeschaeft');
}

/** Beziehung nach einem Treffen: wächst bis zum Deckel; eine höhere Beziehung bleibt, wie sie ist. */
export function nachTreffen(beziehung: number, geschaefte: number): number {
  const deckel = treffenDeckel(geschaefte);
  return beziehung >= deckel ? beziehung : Math.min(deckel, beziehung + pw('player.netzwerk.treffen.punkte'));
}

/** Beziehung nach dem Kennenlernen; frühere gemeinsame Geschäfte zählen mit. */
export function startBeziehung(rolle: KontaktRolle, geschaefte: number): number {
  return Math.min(
    BEZIEHUNG_MAX,
    pw('player.netzwerk.start') + geschaefte * pw(`player.netzwerk.geschaeft.${rolle}`),
  );
}

/**
 * Gemeinsame Geschäfte laut Spielstand: beurkundete Käufe und vollzogene Verkäufe über den Makler der Region, ausgezahlte
 * Darlehen der Bank, beauftragte Maßnahmen an Objekten der Region (nur solange dir das Objekt gehört: Beim Verkauf zieht
 * `entferneObjekt` sie auch von `Kontakt.gezaehlt` ab).
 */
export function zaehleGeschaefte(
  s: Pick<Spielstand, 'deals' | 'angebote' | 'darlehen' | 'projekte' | 'objekte' | 'verkauf'>,
  id: string,
): number {
  const k = teileKontaktId(id);
  if (!k) return 0;
  switch (k.rolle) {
    case 'MAKLER': {
      const kaeufe = Object.values(s.deals).filter((d) => {
        const a = s.angebote[d.angebotId];
        if (d.termine.beurkundet === undefined || !a) return false;
        return a.kontaktId === id || (a.kanal === 'MAKLER' && a.regionId === k.bezug);
      }).length;
      const verkaeufe = Object.values(s.verkauf.vollzogen).filter(
        (v) => v.kanal === 'MAKLER' && v.objekt.regionId === k.bezug,
      ).length;
      return kaeufe + verkaeufe;
    }
    case 'BANKBERATER':
      return Object.values(s.darlehen).filter((d) => d.bankId === k.bezug && d.auszahlung !== undefined)
        .length;
    case 'HANDWERKER':
      return Object.values(s.projekte).filter(
        (p) => p.beauftragtMonat !== undefined && s.objekte[p.objektId]?.regionId === k.bezug,
      ).length;
  }
}

/** Ein Monatsende für einen Kontakt: neue Geschäfte bringen Punkte, lange Funkstille kostet welche. */
export function monatsendeKontakt(
  k: Kontakt,
  rolle: KontaktRolle,
  gezaehlt: number,
  monat: MonthIndex,
): Kontakt {
  const neu = Math.max(0, gezaehlt - k.gezaehlt);
  if (neu > 0) {
    return {
      ...k,
      beziehung: Math.min(BEZIEHUNG_MAX, k.beziehung + neu * pw(`player.netzwerk.geschaeft.${rolle}`)),
      letzterKontakt: monat,
      geschaefte: k.geschaefte + neu,
      gezaehlt,
    };
  }
  const still = monat - k.letzterKontakt >= pw('player.netzwerk.verfall.schonfrist');
  const beziehung = still ? Math.max(0, k.beziehung - pw('player.netzwerk.verfall.jeMonat')) : k.beziehung;
  return beziehung === k.beziehung && gezaehlt === k.gezaehlt ? k : { ...k, beziehung, gezaehlt };
}

/** Chance auf einen Hinweis im Monat (Basispunkte); 0 unter der Schwelle und beim Handwerker. */
export function tippChanceBp(rolle: KontaktRolle, beziehung: number): number {
  if (!gibtHinweise(rolle)) return 0;
  const ueber = beziehung - pw(`player.netzwerk.schwelle.${rolle}`);
  if (ueber < 0) return 0;
  return pw('player.netzwerk.tipp.chance.basis') + ueber * pw('player.netzwerk.tipp.chance.jePunkt');
}

const EIN_PROZENT_BP = 100;

/** Preisabschlag des Handwerkers in ganzen Prozent (Basispunkte), höchstens `nachlass.max` (02 §2.7). */
export function nachlassBp(rolle: KontaktRolle, beziehung: number): number {
  if (rolle !== 'HANDWERKER') return 0;
  const roh = (pw('player.netzwerk.nachlass.max') * beziehung) / BEZIEHUNG_MAX;
  return Math.floor(roh / EIN_PROZENT_BP) * EIN_PROZENT_BP;
}
