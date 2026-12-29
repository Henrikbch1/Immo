/**
 * Bankgespräch und Finanzierungsbestätigung (S-29, Z24): bereitet die Rechnungen des Kerns für die Seite auf. Alle Beträge kommen aus
 * `bank/bestaetigung.ts`, hier wird nichts gerechnet, was über Zählen hinausgeht.
 */
import {
  aktiveAngebotIds,
  type Bank,
  type Bestaetigung,
  type BestaetigungStand,
  bestaetigungErklaerung,
  bestaetigungStand,
  type Cents,
  dispoRahmen,
  eigeneBanken,
  ekHoechstens,
  gueltigeBestaetigungen,
  type Kennzahl,
  kreditrahmen,
  type MonthIndex,
  ohneRahmen,
  pw,
  type Spielstand,
  type Welt,
  type ZielPruefung,
  zielPruefen,
} from '@immo/sim-core';
import { euro, monatLang } from '../../spiel/texte.ts';
import { bankName } from '../finanzierung/bankNamen.ts';
import { grundSatz } from '../finanzierung/texte.ts';
import { bestaetigungsPruefer } from './pruefer.ts';

export interface BankWahlZeile {
  id: string;
  name: string;
  /** Was von dieser Bank vorliegt, in einem Satz. */
  lage: string;
}

function bestaetigungVon(s: Spielstand, bankId: string): Bestaetigung | undefined {
  return s.bank.bestaetigungen?.[bankId];
}

export function bankWahl(s: Spielstand, welt: Welt | null): BankWahlZeile[] {
  return eigeneBanken(s).map((bank) => {
    const b = bestaetigungVon(s, bank.id);
    const e = b?.ergebnis;
    let lage = 'Noch nicht gefragt';
    if (b && e?.typ === 'ABGELEHNT') lage = `Im ${monatLang(b.monat)} abgelehnt`;
    else if (b && e?.typ === 'BESTAETIGT') {
      const stand = bestaetigungStand(s, b, welt).typ;
      lage =
        stand === 'GILT'
          ? `Kaufpreis bis ${euro(e.kaufpreisBisCent, true)}, gilt bis ${monatLang(b.gueltigBis)}`
          : `Bestätigung ${stand === 'ABGELAUFEN' ? 'abgelaufen' : 'überholt'}`;
    }
    return { id: bank.id, name: bankName(bank.id), lage };
  });
}

/** Bank, mit der das Gespräch beginnt: die mit der besten gültigen Bestätigung, sonst die erste. */
export function ersteBank(s: Spielstand, welt: Welt | null): string {
  return gueltigeBestaetigungen(s, welt)[0]?.bankId ?? eigeneBanken(s)[0]?.id ?? '';
}

export interface EigenkapitalVorgabe {
  kontoCent: number;
  hoechstensCent: number;
  hinweis: string;
}

export function eigenkapitalVorgabe(s: Spielstand, bankId: string): EigenkapitalVorgabe | null {
  const bank = s.bank.banken[bankId];
  if (!bank) return null;
  const hoechstensCent = ekHoechstens(s, bank);
  const konto = euro(s.konten.giroCent, true);
  const reserve = euro(bank.werte.minPufferCent, true);
  return {
    kontoCent: s.konten.giroCent,
    hoechstensCent,
    hinweis:
      hoechstensCent > 0
        ? `Auf deinem Konto liegen ${konto}. Davon zählen im Spiel höchstens ${euro(hoechstensCent, true)} als Eigenkapital: ${reserve} verlangt die Bank nach dem Kauf als Reserve, und etwas Geld bleibt für deine Suche.`
        : `Auf deinem Konto liegen ${konto}. Die Bank verlangt nach dem Kauf ${reserve} als Reserve, deshalb zählt davon noch nichts als Eigenkapital.`,
  };
}

const GRENZE: Readonly<Record<'HAUSHALT' | 'EIGENKAPITAL', string>> = {
  HAUSHALT: 'Die Grenze setzt dein Haushalt: Eine höhere Rate trägt er nach unserer Rechnung nicht.',
  EIGENKAPITAL:
    'Die Grenze setzt dein Eigenkapital: Mit mehr Erspartem wäre ein höherer Kaufpreis möglich, dein Haushalt trägt noch mehr.',
};

export interface Brief {
  bank: string;
  monat: MonthIndex;
  gueltigBis: MonthIndex;
  /** Warum der Brief nicht mehr zählt; null, solange er gilt. Eine Ablehnung hat nie einen Grund hier. */
  ungueltig: string | null;
  inhalt:
    | {
        typ: 'BESTAETIGT';
        darlehenCent: Cents;
        ekCent: Cents;
        knkCent: number;
        kaufpreisCent: Cents;
        grenze: string;
        kennzahl: Kennzahl;
      }
    | { typ: 'ABGELEHNT'; gruende: string[] };
}

function ungueltigText(b: Bestaetigung, st: BestaetigungStand): string | null {
  if (st.typ === 'GILT') return null;
  if (st.typ === 'ABGELAUFEN')
    return `Abgelaufen Ende ${monatLang(b.gueltigBis)}. Frag neu an, wenn du weiter suchst.`;
  switch (st.grund) {
    case 'KAUF':
      return 'Überholt, weil du seitdem gekauft oder ein Darlehen aufgenommen hast. Frag neu an, dann zählt der neue Stand.';
    case 'EIGENKAPITAL':
      return 'Überholt, weil auf deinem Konto weniger liegt als das bestätigte Eigenkapital und die Reserve der Bank. Frag neu an, dann zählt der neue Stand.';
    case 'HAUSHALT':
      return 'Überholt, weil dein Haushalt heute weniger Darlehen trägt als bei der Anfrage. Frag neu an, dann zählt der neue Stand.';
  }
}

export function brief(s: Spielstand, bankId: string, welt: Welt | null): Brief | null {
  const b = bestaetigungVon(s, bankId);
  if (!b) return null;
  const e = b.ergebnis;
  const kopf = { bank: bankName(bankId), monat: b.monat, gueltigBis: b.gueltigBis };
  if (e.typ === 'ABGELEHNT') {
    const gruende = e.gruende.map(grundSatz);
    return {
      ...kopf,
      ungueltig: null,
      inhalt: {
        typ: 'ABGELEHNT',
        gruende:
          gruende.length > 0
            ? gruende
            : [
                `Mit ${euro(b.ekEinsatzCent, true)} Eigenkapital bleibt nach den Kaufnebenkosten kein Kaufpreis, den dein Haushalt trägt.`,
              ],
      },
    };
  }
  return {
    ...kopf,
    ungueltig: ungueltigText(b, bestaetigungStand(s, b, welt)),
    inhalt: {
      typ: 'BESTAETIGT',
      darlehenCent: e.hoechstDarlehenCent,
      ekCent: b.ekEinsatzCent,
      knkCent: e.hoechstDarlehenCent + b.ekEinsatzCent - e.kaufpreisBisCent,
      kaufpreisCent: e.kaufpreisBisCent,
      grenze: GRENZE[e.grenze],
      kennzahl: bestaetigungErklaerung(b.ekEinsatzCent, e),
    },
  };
}

export interface PassendeAngebote {
  inRegion: number;
  inRegionGesamt: number;
  ueberall: number;
}

/** Wie viele aktive Angebote heute zu deinen gültigen Bestätigungen passen, in deiner Region und insgesamt. */
export function passendeAngebote(s: Spielstand, welt: Welt | null): PassendeAngebote | null {
  const pruefer = bestaetigungsPruefer(s, welt);
  if (!pruefer || !welt) return null;
  let ueberall = 0;
  let inRegion = 0;
  let inRegionGesamt = 0;
  for (const r of welt.regionen) {
    const ids = aktiveAngebotIds(s, r.id);
    const n = ids.filter((id) => {
      const a = s.angebote[id];
      return a !== undefined && pruefer(a, a.preisCent)?.passt === true;
    }).length;
    ueberall += n;
    if (r.id === s.spieler.regionId) {
      inRegion = n;
      inRegionGesamt = ids.length;
    }
  }
  return { inRegion, inRegionGesamt, ueberall };
}

export interface ZielAnsicht extends ZielPruefung {
  urteil: string;
  gruendeSaetze: string[];
  /** Was helfen würde, in Sätzen. */
  auswege: string[];
}

export function zielAnsicht(
  s: Spielstand,
  bankId: string,
  kaufpreisCent: Cents,
  welt: Welt | null,
): ZielAnsicht | null {
  const bank = s.bank.banken[bankId];
  if (!bank) return null;
  const z = zielPruefen(s, bank, kaufpreisCent, welt);
  const name = bankName(bankId);
  const preis = euro(kaufpreisCent, true);
  const urteil = {
    GEHT: `Einen Kauf bis ${preis} kann dir die ${name} heute bestätigen.`,
    OHNE_DARLEHEN: 'Dafür reicht dein Erspartes, ein Darlehen brauchst du nicht.',
    BESTAND:
      'Dein Haushalt allein trägt das nicht, mit deinem Bestand könnte es gehen. Das prüft die Bank im Spiel erst am Objekt, vorab bestätigt sie es nicht.',
    GEHT_NICHT: `Einen Kauf bis ${preis} bestätigt dir die ${name} heute nicht.`,
  }[z.ergebnis];
  const auswege: string[] = [];
  if (z.sparenCent !== null)
    auswege.push(
      `${euro(z.sparenCent, true)} mehr Eigenkapital: Dann sinkt das Darlehen auf ${euro(z.darlehenCent - z.sparenCent, true)}, und die Bank bestätigt den Preis.`,
    );
  if (z.sparenOhneRahmenCent !== null)
    auswege.push(
      z.sparenOhneRahmenCent === 0
        ? 'Dispo und Kartenrahmen kündigen: Das reicht schon, dann bestätigt die Bank den Preis.'
        : `Dispo und Kartenrahmen kündigen: Dann genügen ${euro(z.sparenOhneRahmenCent, true)} mehr Eigenkapital.`,
    );
  return { ...z, urteil, gruendeSaetze: z.gruende.map(grundSatz), auswege };
}

export interface DispoAnsicht {
  /** Dispo und Kartenrahmen zusammen, wie die Bank sie ansetzt. */
  rahmenCent: number;
  /** Was die Banken dafür jeden Monat als Belastung ansetzen, und ihr Anteil am Rahmen. */
  belastungCent: number;
  belastungBp: number;
  gekuendigt: MonthIndex | null;
  /** So weit kannst du dein Konto heute überziehen. */
  ueberziehenCent: number;
  banken: Array<{ id: string; name: string; heuteCent: Cents; danachCent: Cents }>;
}

export function dispoAnsicht(s: Spielstand, welt: Welt | null): DispoAnsicht {
  const f = s.spieler.finanzen;
  const danach = ohneRahmen(s);
  const rahmenCent = f.dispoRahmenCent + f.kartenRahmenCent;
  const belastungBp = pw('bank.rahmen.belastungsquote');
  return {
    rahmenCent,
    belastungCent: Math.round((rahmenCent * belastungBp) / 10_000),
    belastungBp,
    gekuendigt: f.rahmenGekuendigt ?? null,
    ueberziehenCent: dispoRahmen(s),
    banken: eigeneBanken(s).map((b: Bank) => ({
      id: b.id,
      name: bankName(b.id),
      heuteCent: kreditrahmen(s, b, welt).freiCent,
      danachCent: kreditrahmen(danach, b, welt).freiCent,
    })),
  };
}
