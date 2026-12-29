/**
 * Aufbereitung der Kontakte (02 §2.7): Beziehung in Worten, was sie heute bringt, was als Nächstes frei wird und was ein Treffen
 * kostet und ändert. Alle Werte kommen aus `kontaktSicht`, hier entstehen nur Sätze. Rein.
 */
import {
  eigeneBanken,
  KONTAKT_ROLLEN,
  type KontaktRolle,
  type KontaktSicht,
  type KontaktStufe,
  type KontaktWirkung,
  kontaktId,
  kontaktSicht,
  pw,
  type Spielstand,
  spielerSicht,
  type Welt,
} from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { euro, monatLang } from '../../spiel/texte.ts';
import { bankName } from '../finanzierung/ansicht.ts';
import { angebotTitel } from '../markt/ansicht.ts';

export const STUFE_TEXT: Readonly<Record<KontaktStufe, string>> = {
  UNBEKANNT: 'Noch nicht getroffen',
  FLUECHTIG: 'Flüchtig bekannt',
  BEKANNT: 'Ihr kennt euch',
  GUT: 'Gutes Verhältnis',
  ENG: 'Ihr vertraut euch',
};

const GESCHAEFT_TEXT: Readonly<Record<KontaktRolle, string>> = {
  MAKLER: 'einen Kauf oder Verkauf über einen Makler in dieser Region',
  BANKBERATER: 'ein ausgezahltes Darlehen dieser Bank',
  HANDWERKER: 'eine beauftragte Maßnahme in dieser Region',
};

export interface HinweisZeile {
  angebotId: string;
  text: string;
}

export interface KontaktZeile {
  id: string;
  name: string;
  /** „Makler, Stadt Bremen“ oder „Bankberater, Hausbank“. */
  rolle: string;
  bekannt: boolean;
  beziehung: number;
  /** „Flüchtig bekannt, 18 von 100“. */
  stand: string;
  /** Marke auf dem Balken: ab hier gibt es die nächste Wirkung. */
  marke: number | null;
  heute: string;
  danach: string | null;
  verfall: string | null;
  treffen: { knopf: string; folge: string; gesperrt: string | null };
  hinweise: HinweisZeile[];
}

/** Mittlerer Abstand zwischen zwei Hinweisen in ganzen Monaten. */
function alleMonate(chanceBp: number): string {
  const n = Math.round(10_000 / chanceBp);
  return n <= 1 ? 'fast jeden Monat' : `im Schnitt alle ${n} Monate`;
}

function heuteText(rolle: KontaktRolle, w: KontaktWirkung): string {
  if (rolle === 'HANDWERKER')
    return w.nachlassBp > 0
      ? `${formatProzentAusBp(w.nachlassBp, 0)} Abschlag, wenn du für ein Objekt in dieser Region neue Angebote einholst.`
      : 'Noch kein Abschlag auf Angebote.';
  return w.tippChanceBp > 0
    ? `Nennt dir ${alleMonate(w.tippChanceBp)} ein Angebot, das nirgends inseriert ist.`
    : 'Noch keine Hinweise auf Angebote.';
}

function danachText(k: KontaktSicht): string | null {
  if (!k.naechste) return null;
  const { ab, wirkung } = k.naechste;
  const was =
    k.rolle === 'HANDWERKER'
      ? `${formatProzentAusBp(wirkung.nachlassBp, 0)} Abschlag`
      : k.wirkung.tippChanceBp > 0
        ? `Hinweise ${alleMonate(wirkung.tippChanceBp)}`
        : 'Angebote ohne Inserat';
  const weg = k.naechsteBrauchtGeschaeft
    ? ` Treffen allein reichen dafür nicht, es braucht ${k.geschaefte > 0 ? 'noch ' : ''}${GESCHAEFT_TEXT[k.rolle]}.`
    : '';
  return `${ab >= 100 ? 'Bei' : 'Ab'} ${ab} von 100: ${was}.${weg}`;
}

function folgeText(k: KontaktSicht): string {
  const kosten = `Kostet ${euro(k.treffen.kostenCent, true)} und ${k.treffen.ap} Aktionspunkte.`;
  const n = k.treffen.beziehungNachher;
  const neu =
    k.treffen.wirkungNachher.tippChanceBp > 0 && k.wirkung.tippChanceBp === 0
      ? ' Ab dann kommen Hinweise auf Angebote.'
      : '';
  if (!k.bekannt) {
    const mit = k.geschaefte > 0 ? ' Euer bisheriges Geschäft zählt mit.' : '';
    return `${kosten} Die Beziehung beginnt bei ${n} von 100.${mit}${neu}`;
  }
  if (n > k.beziehung) return `${kosten} Die Beziehung steigt von ${k.beziehung} auf ${n}.${neu}`;
  return `${kosten} Die Beziehung steigt durch Treffen nicht weiter, sie lässt aber auch nicht nach.`;
}

function gesperrtText(s: Spielstand, k: KontaktSicht): string | null {
  if (k.treffen.wiederAb !== null)
    return `Ihr habt euch gerade erst getroffen. Das nächste Treffen geht ab ${monatLang(k.treffen.wiederAb)}.`;
  if (s.zeit.apFrei < k.treffen.ap)
    return `Dafür fehlen dir Aktionspunkte: ${k.treffen.ap} nötig, ${s.zeit.apFrei} frei. Im nächsten Monat hast du neue.`;
  if (s.konten.giroCent < k.treffen.kostenCent) return 'Dafür reicht dein Konto nicht.';
  return null;
}

function verfallText(s: Spielstand, k: KontaktSicht): string | null {
  if (k.verfallAb === null || k.beziehung === 0) return null;
  return k.verfallAb <= s.uhr.monat
    ? 'Ihr habt lange nichts voneinander gehört, die Beziehung lässt jeden Monat nach.'
    : `Ohne Kontakt lässt sie ab ${monatLang(k.verfallAb)} nach.`;
}

export function hinweisZeile(s: Spielstand, angebotId: string): HinweisZeile {
  const a = spielerSicht(s, angebotId);
  return { angebotId, text: `${angebotTitel(a)}, ${euro(a.preisCent, true)}` };
}

export function kontaktZeile(
  s: Spielstand,
  k: KontaktSicht,
  regionName: (id: string) => string,
): KontaktZeile {
  const wo = k.rolle === 'BANKBERATER' ? bankName(k.bezug) : regionName(k.bezug);
  const rolle = { MAKLER: 'Makler', BANKBERATER: 'Bankberater', HANDWERKER: 'Handwerker' }[k.rolle];
  return {
    id: k.id,
    name: k.name,
    rolle: `${rolle}, ${wo}`,
    bekannt: k.bekannt,
    beziehung: k.beziehung,
    stand: k.bekannt ? `${STUFE_TEXT[k.stufe]}, ${k.beziehung} von 100` : STUFE_TEXT.UNBEKANNT,
    marke: k.naechste && k.naechste.ab < 100 ? k.naechste.ab : null,
    heute: heuteText(k.rolle, k.wirkung),
    danach: danachText(k),
    verfall: verfallText(s, k),
    treffen: {
      knopf: `${k.bekannt ? 'Treffen' : 'Kennenlernen'} für ${euro(k.treffen.kostenCent, true)}`,
      folge: folgeText(k),
      gesperrt: gesperrtText(s, k),
    },
    hinweise: k.offeneHinweise.map((id) => hinweisZeile(s, id)),
  };
}

export interface KontakteAnsicht {
  apFrei: number;
  bekannte: KontaktZeile[];
  neue: KontaktZeile[];
}

/** Bekannte Kontakte nach Rolle und Ort; dazu, wen du in der gewählten Region und bei den Banken noch kennenlernen kannst. */
export function kontakteAnsicht(s: Spielstand, welt: Welt, regionId: string): KontakteAnsicht {
  const name = (id: string) => welt.regionen.find((r) => r.id === id)?.name ?? id;
  const zeile = (id: string) => {
    const k = kontaktSicht(s, id);
    return k ? [kontaktZeile(s, k, name)] : [];
  };
  const bekannt = s.netzwerk?.kontakte ?? {};
  const rang = (id: string) => KONTAKT_ROLLEN.findIndex((r) => id.startsWith(`${r}-`));
  const moeglich = [
    kontaktId('MAKLER', regionId),
    kontaktId('HANDWERKER', regionId),
    ...eigeneBanken(s).map((b) => kontaktId('BANKBERATER', b.id)),
  ];
  return {
    apFrei: s.zeit.apFrei,
    bekannte: Object.keys(bekannt)
      .sort((a, b) => rang(a) - rang(b) || (a < b ? -1 : 1))
      .flatMap(zeile),
    neue: moeglich.filter((id) => !Object.hasOwn(bekannt, id)).flatMap(zeile),
  };
}

/** Offene Hinweise aller Kontakte, für den Markt. */
export function offeneHinweiseAller(s: Spielstand, welt: Welt): Array<HinweisZeile & { von: string }> {
  return Object.keys(s.netzwerk?.kontakte ?? {})
    .sort()
    .flatMap((id) => {
      const k = kontaktSicht(s, id);
      if (!k) return [];
      return k.offeneHinweise.map((a) => {
        const ort = welt.regionen.find((r) => r.id === s.angebote[a]?.regionId)?.name ?? '';
        return {
          ...hinweisZeile(s, a),
          von: `${k.rolle === 'MAKLER' ? 'Dein Makler' : 'Dein Bankberater'} ${k.name}, ${ort}`,
        };
      });
    });
}

/** Regeln in Worten, direkt aus den Parametern, damit Text und Rechnung nie auseinanderlaufen. */
export function spielregeln(): string[] {
  return [
    `Ein Treffen bringt ${pw('player.netzwerk.treffen.punkte')} Punkte und geht alle ${pw('player.netzwerk.treffen.pause')} Monate. Allein mit Treffen kommst du bis ${pw('player.netzwerk.deckel.ohneGeschaeft')} von 100, nach einem gemeinsamen Geschäft bis ${pw('player.netzwerk.deckel.mitGeschaeft')}.`,
    `Geschäfte bringen mehr: ${pw('player.netzwerk.geschaeft.MAKLER')} Punkte für einen Kauf oder Verkauf über den Makler, ${pw('player.netzwerk.geschaeft.BANKBERATER')} für ein ausgezahltes Darlehen, ${pw('player.netzwerk.geschaeft.HANDWERKER')} für eine beauftragte Maßnahme.`,
    `Nach ${pw('player.netzwerk.verfall.schonfrist')} Monaten ohne Kontakt lässt die Beziehung jeden Monat etwas nach.`,
    `Jeder Kontakt nennt dir höchstens ein Angebot zur gleichen Zeit. Beim Handwerker sind höchstens ${formatProzentAusBp(pw('player.netzwerk.nachlass.max'), 0)} Abschlag möglich.`,
    'Eine gute Beziehung zur Bank ändert weder deinen Kreditrahmen noch die Prüfung eines Darlehens.',
    'Die Punkte sind eine Spielmechanik. Kosten, Häufigkeit und Preisvorteil der Hinweise sind geschätzt.',
  ];
}
