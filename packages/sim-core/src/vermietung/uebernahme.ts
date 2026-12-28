/**
 * Übernahme beim Kauf (Z8): Jedes Objekt bekommt eine Einheit. Die vermieteten Wohnungen der Angebote (Ist-Miete > 0)
 * gehen mit ihrem Mietvertrag und der Kaution auf den Käufer über; die Kaution liegt im Treuhandkonto (INV-24).
 * Der Mieter entsteht aus dem Strom `TENANT` mit dem Objekt als Schlüssel (reine Funktion von Seed und Objekt).
 * Der Käufer tritt in den laufenden Vertrag ein (§ 566 BGB): Mietbeginn und letzte Erhöhung des Verkäufers liegen vor
 * der Übergabe und zählen für Sperrfristen und Kappung (IC-Vault [[Mieterhoehung]], LR-75).
 */
import type { Angebot } from '../angebote/typen.ts';
import { etwEinheitId, mfhEinheitId } from '../bestand/select.ts';
import type { Objekt } from '../bestand/typen.ts';
import { anteil, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import type { MonthIndex } from '../kern/kalender.ts';
import { plusMonate } from '../kern/kalender.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { latentZiehen } from './bewerber.ts';
import type { BewerberLatent, Einheit, Mieter, Mietvertrag } from './typen.ts';

const EINS = 10_000;

/** Einheit der ETW zum Objekt: `O3` → `E3`. Bei einem MFH gibt es mehrere Einheiten: `einheitenVon` (`bestand/select.ts`). */
export function einheitIdFuer(objektId: string): string {
  return etwEinheitId(objektId);
}

export interface Uebernahme {
  einheit: Einheit;
  mieter?: Mieter;
  vertrag?: Mietvertrag;
  /** Kaution im Treuhandkonto (Anteil nach `lease.kaution.uebernahme`). */
  treuhandCent: Cents;
}

/** Vorgeschichte des Vertrags beim Verkäufer: Mietbeginn, letzte Erhöhung und Miete davor, gerechnet vom Monat `bezug` (Strom `TENANT`). */
export function vorgeschichte(
  seed: string,
  schluessel: string,
  bezug: MonthIndex,
  mieteCent: Cents,
): Pick<Mietvertrag, 'beginn' | 'letzteErhoehung' | 'historie'> {
  const z = strom(seed, 'TENANT', schluessel, 'vorgeschichte');
  const dauer = z.ganz(pw('lease.uebernahme.mietdauerMin'), pw('lease.uebernahme.mietdauerMax'), 0);
  const beginn = plusMonate(bezug, -dauer);
  const fenster = Math.min(dauer - 1, pw('lease.mieterhoehung.kappungJahre') * 12);
  if (fenster < 1 || z.zahl(1) * EINS >= pw('lease.uebernahme.erhoehungBp')) return { beginn };
  const letzte = plusMonate(bezug, -z.ganz(1, fenster, 2));
  const satz = z.ganz(pw('lease.uebernahme.erhoehungMinBp'), pw('lease.uebernahme.erhoehungMaxBp'), 3);
  const vorher = cents(roundHalfAwayFromZero((mieteCent * EINS) / (EINS + satz)));
  return {
    beginn,
    letzteErhoehung: letzte,
    historie: [
      { ab: beginn, kaltmieteCent: vorher },
      { ab: letzte, kaltmieteCent: mieteCent },
    ],
  };
}

/**
 * Vorgeschichte, wie sie im Mietvertrag vor dem Kauf steht und danach im Bestand gilt (Z25): Schlüssel ist das Angebot, gerechnet
 * wird vom Einstellen. `einheit` ab 1 beim Mehrfamilienhaus. null: nicht vermietet.
 */
export function vorgeschichteVorKauf(
  a: Pick<Angebot, 'id' | 'eingestellt' | 'wahr'>,
  seed: string,
  einheit?: number,
): ReturnType<typeof vorgeschichte> | null {
  const miete = einheit === undefined ? a.wahr.istMieteCent : a.wahr.einheiten?.[einheit - 1]?.istMieteCent;
  if (miete === undefined || miete <= 0) return null;
  return vorgeschichte(seed, einheit === undefined ? a.id : `${a.id}-${einheit}`, a.eingestellt, miete);
}

/** Wer schon beim Verkäufer im Rückstand war, zahlt auch bei dir schlechter (ZF, `mangel.rueckstand.neigung`). */
function mitRueckstand(latent: BewerberLatent, rueckstand: boolean): BewerberLatent {
  if (!rueckstand) return latent;
  const hoechstens = pw('mangel.rueckstand.neigung');
  return { ...latent, zahlungsneigungBp: bp(Math.min(latent.zahlungsneigungBp, hoechstens)) };
}

/** Einheit mit Bestandsmieter und -vertrag zum Objekt. `mvNr`: laufende Nummer des Mietvertrags (`MV<nr>`). */
export function uebernahmeAnlegen(args: {
  seed: string;
  objekt: Pick<Objekt, 'id' | 'nlw'>;
  angebot: Angebot;
  mvNr: number;
  /** Erbe und Spielstände von vor Z8: Die Vorgeschichte hängt am Objekt und zählt ab der Übergabe. */
  ohneAngebot?: true;
}): Uebernahme {
  const { objekt, angebot } = args;
  const einheitId = einheitIdFuer(objekt.id);
  const basis = {
    id: einheitId,
    objektId: objekt.id,
    flaecheM2x100: angebot.wahr.flaecheM2x100,
    baujahr: angebot.wahr.baujahr,
    seit: objekt.nlw,
    bewerberIds: [] as string[],
  };
  const miete = angebot.wahr.istMieteCent;
  const vorher =
    miete <= 0
      ? null
      : args.ohneAngebot
        ? vorgeschichte(args.seed, objekt.id, objekt.nlw, miete)
        : vorgeschichteVorKauf(angebot, args.seed);
  if (!vorher) return { einheit: { ...basis, status: 'LEER_HERRICHTUNG' }, treuhandCent: cents(0) };
  const z = strom(args.seed, 'TENANT', objekt.id);
  const latent = mitRueckstand(
    latentZiehen(z, 0),
    angebot.wahr.maengel.some((m) => m.code === 'MIETRUECKSTAND'),
  );
  const mieterId = `M-${objekt.id}`;
  const vertragId = `MV${args.mvNr}`;
  // Das Einkommen des Bestandsmieters folgt der Miete wie bei einem Bewerber (Mitte der Spanne).
  const ratio = Math.floor((pw('lease.bewerber.einkommen.min') + pw('lease.bewerber.einkommen.max')) / 2);
  const mieter: Mieter = {
    id: mieterId,
    sichtbar: {
      beruf:
        latent.quelle === 'AMT'
          ? 'ARBEITSSUCHEND'
          : latent.quelle === 'FIRMA'
            ? 'SELBSTSTAENDIG'
            : 'ANGESTELLT',
      haushalt: 'PAAR',
      angabenEinkommenCent: cents(roundHalfAwayFromZero((miete * ratio) / 100)),
      einzug: vorher.beginn,
    },
    latent,
  };
  const kaution = cents(roundHalfAwayFromZero((miete * pw('lease.kaution.bestand')) / 100));
  const vertrag: Mietvertrag = {
    id: vertragId,
    einheitId,
    mieterId,
    art: 'STANDARD',
    kaltmieteCent: miete,
    bkVorauszahlungCent: cents(
      roundHalfAwayFromZero((angebot.wahr.hausgeldCent * pw('weg.umlagequote')) / EINS),
    ),
    kautionCent: kaution,
    ...vorher,
    unter: 'REGULAER',
    rueckstandCent: cents(0),
  };
  return {
    einheit: { ...basis, status: 'AKTIV', mvId: vertragId },
    mieter,
    vertrag,
    treuhandCent: anteil(kaution, bp(pw('lease.kaution.uebernahme'))),
  };
}

/**
 * Einheiten eines gekauften Mehrfamilienhauses (Z14): je Einheit der Wahrheit eine Einheit `E<n>-<i>`; vermietete
 * Einheiten gehen mit Mietvertrag und Kaution (Treuhand) auf dich über, alte Mietschulden bleiben beim Verkäufer. Mieter und Vorgeschichte kommen wie
 * bei der Wohnung aus dem Strom `TENANT`: der Mieter mit Objekt und Einheit als Schlüssel, die Vorgeschichte mit Angebot und Einheit. `mvNr`: Nummer des ersten neuen Mietvertrags.
 */
export function uebernahmenMfhAnlegen(args: {
  seed: string;
  objekt: Pick<Objekt, 'id' | 'nlw'>;
  angebot: Angebot;
  mvNr: number;
}): Uebernahme[] {
  const { objekt, angebot } = args;
  const liste = angebot.wahr.einheiten ?? [];
  const gesamtFlaeche = liste.reduce((a, e) => a + e.flaecheM2x100, 0);
  const ratio = Math.floor((pw('lease.bewerber.einkommen.min') + pw('lease.bewerber.einkommen.max')) / 2);
  const ergebnis: Uebernahme[] = [];
  let nr = args.mvNr;
  liste.forEach((w, i) => {
    const einheitId = mfhEinheitId(objekt.id, i + 1);
    const basis = {
      id: einheitId,
      objektId: objekt.id,
      flaecheM2x100: w.flaecheM2x100,
      baujahr: angebot.wahr.baujahr,
      seit: objekt.nlw,
      bewerberIds: [] as string[],
    };
    const vorher = vorgeschichteVorKauf(angebot, args.seed, i + 1);
    if (!vorher) {
      ergebnis.push({ einheit: { ...basis, status: 'LEER_HERRICHTUNG' }, treuhandCent: cents(0) });
      return;
    }
    const schluessel = `${objekt.id}-${i + 1}`;
    const z = strom(args.seed, 'TENANT', objekt.id, einheitId);
    const latent = mitRueckstand(latentZiehen(z, 0), w.rueckstandCent > 0);
    const mieterId = `M-${schluessel}`;
    const vertragId = `MV${nr++}`;
    const mieter: Mieter = {
      id: mieterId,
      sichtbar: {
        beruf:
          latent.quelle === 'AMT'
            ? 'ARBEITSSUCHEND'
            : latent.quelle === 'FIRMA'
              ? 'SELBSTSTAENDIG'
              : 'ANGESTELLT',
        haushalt: 'PAAR',
        angabenEinkommenCent: cents(roundHalfAwayFromZero((w.istMieteCent * ratio) / 100)),
        einzug: vorher.beginn,
      },
      latent,
    };
    const kaution = cents(roundHalfAwayFromZero((w.istMieteCent * pw('lease.kaution.bestand')) / 100));
    // Kalte Betriebskosten: Anteil der Einheit an den Kosten des Hauses (nach Fläche), umlagefähiger Teil.
    const bk = cents(
      roundHalfAwayFromZero(
        (((angebot.wahr.hausgeldCent * w.flaecheM2x100) / gesamtFlaeche) * pw('weg.umlagequote')) / EINS,
      ),
    );
    const vertrag: Mietvertrag = {
      id: vertragId,
      einheitId,
      mieterId,
      art: 'STANDARD',
      kaltmieteCent: w.istMieteCent,
      bkVorauszahlungCent: bk,
      kautionCent: kaution,
      ...vorher,
      // Fällige Mieten bleiben beim Verkäufer (§ 566 BGB); mit übernommen wird nur das Risiko (`latent`).
      unter: 'REGULAER',
      rueckstandCent: cents(0),
    };
    ergebnis.push({
      einheit: { ...basis, status: 'AKTIV', mvId: vertragId },
      mieter,
      vertrag,
      treuhandCent: anteil(kaution, bp(pw('lease.kaution.uebernahme'))),
    });
  });
  return ergebnis;
}
