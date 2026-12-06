/**
 * Übernahme beim Kauf (Z8): Jedes Objekt bekommt eine Einheit. Die vermieteten Wohnungen der Angebote (Ist-Miete > 0)
 * gehen mit ihrem Mietvertrag und der Kaution auf den Käufer über; die Kaution liegt im Treuhandkonto (INV-24).
 * Der Mieter entsteht aus dem Strom `TENANT` mit dem Objekt als Schlüssel (reine Funktion von Seed und Objekt).
 */
import type { Angebot } from '../angebote/typen.ts';
import type { Objekt } from '../bestand/typen.ts';
import { anteil, bp, type Cents, cents, roundHalfAwayFromZero } from '../kern/geld.ts';
import { strom } from '../kern/zufall.ts';
import { pw } from '../parameter/parameter.ts';
import { latentZiehen } from './bewerber.ts';
import type { Einheit, Mieter, Mietvertrag } from './typen.ts';

const EINS = 10_000;

/** Einheit zum Objekt: `O3` → `E3`. */
export function einheitIdFuer(objektId: string): string {
  return `E${objektId.slice(1)}`;
}

export interface Uebernahme {
  einheit: Einheit;
  mieter?: Mieter;
  vertrag?: Mietvertrag;
  /** Kaution im Treuhandkonto (Anteil nach `lease.kaution.uebernahme`). */
  treuhandCent: Cents;
}

/** Einheit mit Bestandsmieter und -vertrag zum Objekt. `mvNr`: laufende Nummer des Mietvertrags (`MV<nr>`). */
export function uebernahmeAnlegen(args: {
  seed: string;
  objekt: Pick<Objekt, 'id' | 'nlw'>;
  angebot: Angebot;
  mvNr: number;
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
  if (miete <= 0) return { einheit: { ...basis, status: 'LEER_HERRICHTUNG' }, treuhandCent: cents(0) };
  const z = strom(args.seed, 'TENANT', objekt.id);
  const latent = latentZiehen(z, 0);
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
      einzug: objekt.nlw,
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
    // DESIGN (LR-57): der Vertrag beginnt im Spiel mit der Übergabe; Erhöhungen des Verkäufers fehlen.
    beginn: objekt.nlw,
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
