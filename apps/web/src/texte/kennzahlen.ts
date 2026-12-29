/**
 * Texte zu Kennzahl-Schlüsseln (03 §3.1: der Rechenkern liefert Schlüssel, die UI formuliert).
 * Ebene 1 = Titel + ein Satz mit echten Zahlen; Posten-Namen für Ebene 2; Vereinfachungen für Ebene 3.
 */
import {
  ALLE_PARAMETER,
  type Kennzahl,
  type KennzahlEinheit,
  type ParameterId,
  type Zeitbezug,
} from '@immo/sim-core';
import { formatEuro, formatProzentAusBp, formatZahl } from '@immo/ui';
import { KOSTENART_TEXT } from '../seiten/abrechnung/texte.ts';

const NBSP = ' ';

export function formatWert(wert: number, einheit: KennzahlEinheit): string {
  switch (einheit) {
    case 'EUR':
      return formatEuro(wert);
    case 'BP':
      return formatProzentAusBp(wert, 2);
    case 'FAKTOR':
      return formatZahl(wert, 2);
    case 'EUR_JE_M2':
      return `${formatEuro(wert)}/m²`;
    case 'M2':
      return `${formatZahl(wert, Number.isInteger(wert) ? 0 : 1)}${NBSP}m²`;
    case 'JAHRE':
      return `${formatZahl(wert)}${NBSP}Jahre`;
    case 'MONATE':
      return `${formatZahl(wert)}${NBSP}${wert === 1 ? 'Monat' : 'Monate'}`;
    case 'ANZAHL':
      return formatZahl(wert);
  }
}

export const ZEITBEZUG: Record<Zeitbezug, string> = {
  MONAT: 'pro Monat',
  JAHR: 'pro Jahr',
  EINMALIG: 'einmalig',
};

type Satz = (k: Kennzahl, alle: Readonly<Record<string, Kennzahl>>) => string;

const w = (k: Kennzahl | undefined) => (k ? formatWert(k.wert, k.einheit) : 'ohne Angabe');

export const KENNZAHL_TEXTE: Record<string, { titel: string; satz: Satz }> = {
  'nka.umlage': {
    titel: 'Umgelegte Kosten',
    satz: (k) => `Auf deinen Mieter entfallen ${w(k)} Betriebskosten für die Mietmonate des Jahres.`,
  },
  'nka.saldo': {
    titel: 'Saldo der Abrechnung',
    satz: (k) =>
      k.wert > 0
        ? `Dein Mieter zahlt ${w(k)} nach, weil die Kosten höher sind als seine Vorauszahlungen.`
        : k.wert < 0
          ? `Dein Mieter bekommt ${formatEuro(-k.wert)} zurück, weil er mehr vorausgezahlt hat, als die Kosten betragen.`
          : 'Kosten und Vorauszahlungen gleichen sich aus.',
  },
  'weg.hausgeld': {
    titel: 'Hausgeld im Monat',
    satz: (k) =>
      `Du zahlst ${w(k)} im Monat an die Gemeinschaft: jede Position des Wirtschaftsplans mal deinem Miteigentumsanteil.`,
  },
  'weg.hausgeld.umlagefaehig': {
    titel: 'Davon umlegbar',
    satz: (k) =>
      `${w(k)} im Monat sind Betriebskosten nach § 2 BetrKV. Diese darfst du mit der Abrechnung auf deinen Mieter umlegen.`,
  },
  'weg.ruecklage.anteil': {
    titel: 'Dein Anteil an der Rücklage',
    satz: (k) =>
      `Von der Rücklage der Gemeinschaft entfallen ${w(k)} rechnerisch auf deine Wohnung. Das Geld gehört der Gemeinschaft, nicht dir.`,
  },
  'review.kaltmiete.erwartet': {
    titel: 'Kaltmiete, erwartet',
    satz: (k) => `Beim Kauf hast du ${w(k)} Kaltmiete im Monat erwartet.`,
  },
  'review.kaltmiete.ist': {
    titel: 'Kaltmiete, tatsächlich',
    satz: (k) => `In den ersten Monaten sind im Schnitt ${w(k)} Miete im Monat eingegangen.`,
  },
  'review.hausgeld.erwartet': {
    titel: 'Hausgeld, erwartet',
    satz: (k) => `Beim Kauf hast du ${w(k)} nicht umlagefähiges Hausgeld im Monat erwartet.`,
  },
  'review.hausgeld.ist': {
    titel: 'Hausgeld, tatsächlich',
    satz: (k) => `Tatsächlich sind im Schnitt ${w(k)} im Monat abgegangen.`,
  },
  'review.zins.erwartet': {
    titel: 'Zinsen, erwartet',
    satz: (k) => `Beim Kauf hast du ${w(k)} Zinsen im Monat erwartet.`,
  },
  'review.zins.ist': {
    titel: 'Zinsen, tatsächlich',
    satz: (k) => `Tatsächlich hat die Bank im Schnitt ${w(k)} Zinsen im Monat abgebucht.`,
  },
  'review.tilgung.erwartet': {
    titel: 'Tilgung, erwartet',
    satz: (k) => `Beim Kauf hast du ${w(k)} Tilgung im Monat erwartet.`,
  },
  'review.tilgung.ist': {
    titel: 'Tilgung, tatsächlich',
    satz: (k) => `Tatsächlich sind im Schnitt ${w(k)} Tilgung im Monat abgegangen.`,
  },
  'review.cf_vor_steuern.erwartet': {
    titel: 'Cashflow vor Steuern, erwartet',
    satz: (k) =>
      `Beim Kauf hast du ${w(k)} Überschuss im Monat erwartet, nach Hausgeld, Zins und Tilgung, vor Steuern.`,
  },
  'review.cf_vor_steuern.ist': {
    titel: 'Cashflow vor Steuern, tatsächlich',
    satz: (k) =>
      `Tatsächlich blieben im Schnitt ${w(k)} im Monat übrig, nach Hausgeld, Zins und Tilgung, vor Steuern.`,
  },
  'review.leerstand.erwartet': {
    titel: 'Leerstand, erwartet',
    satz: () => 'Beim Kauf hast du keinen Leerstand eingeplant.',
  },
  'review.leerstand.ist': {
    titel: 'Leerstand, tatsächlich',
    satz: (k) =>
      `Die Wohnung stand ${formatZahl(k.wert)}\u00a0${k.wert === 1 ? 'Monat' : 'Monate'} ohne Mietvertrag.`,
  },
  'liquiditaet.kontostand': {
    titel: 'Kontostand',
    satz: (k) =>
      `Auf deinem Girokonto liegen ${w(k)}. Das Treuhandkonto für Mieterkautionen zählt nicht dazu.`,
  },
  'liquiditaet.reichweite': {
    titel: 'Reichweite',
    satz: (k) =>
      `Dein Geld reicht ${formatZahl(k.wert, 1)} Monate, wenn keine Miete eingeht und alle Kosten weiterlaufen: Lebenshaltung, Zins und Tilgung und das ganze Hausgeld samt Rücklage, denn ohne Miete fehlt auch die Vorauszahlung der Betriebskosten.`,
  },
  'liquiditaet.reserveSchwelle': {
    titel: 'Reserve-Schwelle',
    satz: (k) => `Du hast ${w(k)} als Untergrenze gesetzt. Fällt dein Konto darunter, warnt dich das Spiel.`,
  },
  'monatsbericht.anfang': {
    titel: 'Kontostand am Monatsanfang',
    satz: (k) => `Am Anfang des Monats lagen ${w(k)} auf deinem Girokonto.`,
  },
  'monatsbericht.delta': {
    titel: 'Veränderung im Monat',
    satz: (k) => `Alle Buchungen des Monats zusammen ändern dein Konto um ${w(k)}.`,
  },
  'monatsbericht.ende': {
    titel: 'Kontostand am Monatsende',
    satz: (k) => `Am Ende des Monats liegen ${w(k)} auf deinem Girokonto.`,
  },
  'monatsbericht.mieten': {
    titel: 'Mieten im Monat',
    satz: (k) => `Von deinen Mietern sind ${w(k)} eingegangen, Kaltmiete und Vorauszahlung zusammen.`,
  },
  'monatsbericht.hausgeld': {
    titel: 'Hausgeld im Monat',
    satz: (k) => `Für das Hausgeld sind ${w(k)} abgegangen, auch der Teil, der in die Rücklage geht.`,
  },
  'monatsbericht.zinsen': {
    titel: 'Darlehenszinsen im Monat',
    satz: (k) => `Die Banken haben ${w(k)} Zinsen abgebucht.`,
  },
  'monatsbericht.tilgung': {
    titel: 'Tilgung im Monat',
    satz: (k) =>
      `Mit ${w(k)} hast du Schulden zurückgezahlt. Das mindert dein Konto, aber nicht dein Vermögen.`,
  },
  'monatsbericht.sparrate': {
    titel: 'Sparrate aus Gehalt',
    satz: (k) => `Gehalt abzüglich Lebenshaltung ergibt ${w(k)} im Monat.`,
  },
  'monatsbericht.einmalig': {
    titel: 'Einmaliges im Monat',
    satz: (k) =>
      `Alles, was nicht jeden Monat anfällt, zusammen ${w(k)}: etwa Kauf, Nebenkosten oder Prüfungen.`,
  },
  'monatsbericht.cashflowNachFinanzierung': {
    titel: 'Cashflow nach Finanzierung',
    satz: (k) => `Mieten abzüglich Hausgeld, Zinsen und Tilgung bleiben ${w(k)} im Monat übrig.`,
  },
  'monatsbericht.cashflowNachFinanzierung.delta': {
    titel: 'Änderung des Cashflows nach Finanzierung',
    satz: (k) => `Gegenüber dem Vormonat hat sich der Cashflow um ${w(k)} verändert.`,
  },
  'monatsbericht.cashflowNachFinanzierung.vormonat': {
    titel: 'Cashflow nach Finanzierung im Vormonat',
    satz: (k) => `Im Vormonat blieben ${w(k)} nach Mieten, Hausgeld, Zinsen und Tilgung übrig.`,
  },
  'monatsbericht.mieten.vormonat': {
    titel: 'Mieten im Vormonat',
    satz: (k) => `Im Vormonat sind ${w(k)} Miete eingegangen.`,
  },
  'monatsbericht.mieten.delta': {
    titel: 'Änderung der Mieten',
    satz: (k) => `Gegenüber dem Vormonat sind die Mieten um ${w(k)} anders.`,
  },
  'steuer.wirkung': {
    titel: 'Steuerwirkung deiner Vermietung',
    satz: (k) =>
      `Deine Einkünfte aus Vermietung ändern die Einkommensteuer um ${w(k)}. Positiv ist eine Nachzahlung, negativ eine Erstattung.`,
  },
  'steuer.est.grenzsteuersatz': {
    titel: 'Einkommensteuer nach Grenzsteuersatz',
    satz: (k) =>
      `Mit deinem angenommenen Grenzsteuersatz ergibt sich eine Steuer von ${w(k)}, abgerundet auf volle Euro.`,
  },
  'steuer.est.tarif.DE-2026': {
    titel: 'Einkommensteuer nach Tarif 2026',
    satz: (k) =>
      `Der Einkommensteuertarif nach § 32a EStG (Stand 2026) ergibt ${w(k)}, abgerundet auf volle Euro.`,
  },
  'steuer.ergebnisVv': {
    titel: 'Ergebnis aus Vermietung und Verpachtung',
    satz: (k) =>
      `Einnahmen abzüglich Werbungskosten und Abschreibung ergeben ${w(k)}. Ein Verlust steht mit Minus.`,
  },
  'steuer.afa': {
    titel: 'Abschreibung (AfA) im Jahr',
    satz: (k) =>
      `Das Gebäude wird in diesem Jahr mit ${w(k)} abgeschrieben. Der Boden wird nie abgeschrieben.`,
  },
  'steuer.afa.basisAnteilig': {
    titel: 'AfA nach Monaten im Besitz',
    satz: (k) => `Für die Monate, in denen dir das Objekt gehörte, ergibt die lineare AfA ${w(k)}.`,
  },
  'steuer.afa.monate': {
    titel: 'AfA für die Monate im Besitz, vor der Teilung durch zwölf',
    satz: (k) =>
      `Jahresbetrag mal Monate im Besitz ergibt ${w(k)}. Geteilt durch zwölf ist das die AfA des Jahres.`,
  },
  'steuer.afa.jahresbetrag': {
    titel: 'AfA für ein volles Jahr',
    satz: (k) => `Gebäudeanteil der Anschaffungskosten mal AfA-Satz ergibt ${w(k)} im Jahr.`,
  },
  'jahr.vermoegen': {
    titel: 'Dein Vermögen am Jahresende',
    satz: (k) => `Konto plus Marktwert deiner Objekte minus Restschulden ergibt ${w(k)}.`,
  },
  'jahr.cashflowMonat': {
    titel: 'Cashflow der Bewirtschaftung im Monat',
    satz: (k) =>
      `Im Schnitt ${k.wert < 0 ? 'fehlen' : 'bleiben'} dir ${formatEuro(Math.abs(k.wert))} im Monat aus deinen Objekten, vor Steuern und nach Zins, Tilgung und Rücklage.`,
  },
  'jahr.restschuld': {
    titel: 'Restschuld deiner Darlehen',
    satz: (k) => `Am Jahresende schuldest du den Banken noch ${w(k)}.`,
  },
  'jahr.marktwert': {
    titel: 'Marktwert deiner Objekte',
    satz: (k) => `Die Mitte der Marktwertspanne deiner Objekte liegt am Jahresende bei ${w(k)}.`,
  },
  'knk.grestBasis': {
    titel: 'Bemessungsgrundlage Grunderwerbsteuer',
    satz: (k) =>
      `Die Grunderwerbsteuer wird auf ${w(k)} berechnet, also auf den Kaufpreis ohne separat bezahltes Inventar.`,
  },
  'knk.grest': {
    titel: 'Grunderwerbsteuer',
    satz: (k) =>
      `Das Bundesland des Grundstücks verlangt ${w(k)} Grunderwerbsteuer; abgerundet auf volle Euro.`,
  },
  'knk.notarGrundbuch': {
    titel: 'Notar und Grundbuch',
    satz: (k) => `Für Beurkundung und Grundbucheintrag planst du pauschal ${w(k)} ein.`,
  },
  'bank.beleihungswert': {
    titel: 'Beleihungswert',
    satz: (k) =>
      `Die Bank setzt das Objekt mit ${w(k)} an. Das ist vorsichtiger als der Marktwert und begrenzt, wie viel sie beleiht.`,
  },
  'bank.beleihungsauslauf': {
    titel: 'Beleihungsauslauf',
    satz: (k) => `Das Darlehen ist ${w(k)} des Beleihungswerts. Je höher, desto teurer der Zins.`,
  },
  'bank.mietbasis': {
    titel: 'Mietbasis der Bank',
    satz: (k) => `Die Bank geht von ${w(k)} Miete im Monat aus, bevor sie einen Abschlag macht.`,
  },
  'bank.anrechenbareMiete': {
    titel: 'Angerechnete Miete',
    satz: (k) => `Die Bank rechnet dir ${w(k)} Miete im Monat an, weil sie nie die volle Miete ansetzt.`,
  },
  'bank.einnahmen': {
    titel: 'Einnahmen im Bankansatz',
    satz: (k) => `Die Bank zählt ${w(k)} Einnahmen im Monat: Netto plus den angerechneten Teil der Miete.`,
  },
  'bank.ausgaben': {
    titel: 'Ausgaben im Bankansatz',
    satz: (k) =>
      `Die Bank zieht ${w(k)} im Monat ab: Wohnkosten, Lebenshaltung (mindestens Pauschale), Raten und ein Teil deiner Rahmen.`,
  },
  'bank.stressJahr': {
    titel: 'Jahreskapitaldienst zum Prüfzins',
    satz: (k) => `Zum Prüfzins kostet das Darlehen ${w(k)} im Jahr.`,
  },
  'bank.kapitaldienstStress': {
    titel: 'Kapitaldienst zum Prüfzins',
    satz: (k) =>
      `Zum Prüfzins wäre die Belastung ${w(k)} im Monat. Der Prüfzins ist höher als dein Zins, damit du auch nach der Zinsbindung zahlen kannst.`,
  },
  'bank.freiVorKapitaldienst': {
    titel: 'Frei vor Kapitaldienst',
    satz: (k) => `Nach allen Ausgaben bleiben ${w(k)} im Monat, bevor das neue Darlehen bedient wird.`,
  },
  'bank.bestaetigung.kaufpreis': {
    titel: 'Kaufpreis bis',
    satz: (k) =>
      `Mit dem höchsten Darlehen und deinem Eigenkapital kannst du einen Kaufpreis bis ${w(k)} bezahlen. Die Kaufnebenkosten sind schon abgezogen.`,
  },
  'bank.kreditrahmen': {
    titel: 'Kreditrahmen',
    satz: (k, alle) => {
      const frei = alle['bank.haushaltsMax'];
      return `Nach der geschätzten Rechnung des Spiels trägt deine Bank insgesamt ${w(k)} Schulden. Davon nutzt du schon einen Teil, ${w(frei)} sind noch frei. Neue Mieteinnahmen zählen erst, wenn das Objekt gekauft ist.`;
    },
  },
  'verkauf.netto': {
    titel: 'Das bleibt dir nach dem Verkauf',
    satz: (k) =>
      `Nach Maklerkosten oder Inserat, Notar, Restschuld, Entschädigung der Bank und Steuer bleiben dir ${w(k)}. Verkaufspreis minus alle Abzüge.`,
  },
  'verkauf.inserat': {
    titel: 'Inserat beim Verkauf ohne Makler',
    satz: (k) =>
      k.wert > 0
        ? `Das Inserat kostet dich ${w(k)}. Du zahlst es beim Start des Verkaufs, es zählt zu den Kosten des Verkaufs.`
        : 'Mit Makler fällt kein eigenes Inserat an.',
  },
  'verkauf.makler': {
    titel: 'Maklerkosten beim Verkauf',
    satz: (k) =>
      k.wert > 0
        ? `Der Makler kostet dich ${w(k)}. Beim Verkauf ohne Makler entfällt das.`
        : 'Ohne Makler fallen keine Maklerkosten an.',
  },
  'verkauf.notarLoeschung': {
    titel: 'Notar und Löschung der Grundschuld',
    satz: (k) => `Notar, Grundbuch und Löschung der Grundschuld kosten dich ${w(k)}.`,
  },
  'verkauf.restschuld': {
    titel: 'Restschuld der Bank',
    satz: (k) =>
      k.wert > 0
        ? `Die Bank bekommt ${w(k)} aus dem Erlös, damit sie die Grundschuld löscht.`
        : 'Zu diesem Objekt läuft kein Darlehen.',
  },
  'verkauf.vfe': {
    titel: 'Vorfälligkeitsentschädigung beim Verkauf',
    satz: (k) =>
      k.wert > 0
        ? `Weil die Zinsbindung noch läuft, verlangt die Bank geschätzt ${w(k)} Entschädigung.`
        : 'Für diesen Verkauf fällt keine Entschädigung an.',
  },
  'verkauf.steuer': {
    titel: 'Steuer auf den Gewinn (§ 23 EStG)',
    satz: (k) =>
      k.wert > 0
        ? `Der Gewinn aus dem Verkauf innerhalb der Frist wird besteuert. Auf diesen Verkauf entfallen geschätzt ${w(k)}.`
        : 'Auf diesen Verkauf fällt keine Steuer an: kein Gewinn, Frist abgelaufen, selbst bewohnt oder unter der Freigrenze.',
  },
  'verkauf.kaution': {
    titel: 'Kaution der Mieter',
    satz: () =>
      'Die Kaution liegt auf einem Treuhandkonto und geht mit dem Mietvertrag an den Käufer. Sie war nie dein Geld und ändert den Erlös nicht.',
  },
  'steuer.spekulation.gewinn': {
    titel: 'Gewinn aus dem Verkauf (§ 23 EStG)',
    satz: (k) =>
      `Verkaufspreis minus Verkaufskosten minus Anschaffungs- und Herstellungskosten, gekürzt um die abgezogene Abschreibung: ${w(k)}.`,
  },
  'steuer.spekulation.steuer': {
    titel: 'Steuer auf Verkäufe innerhalb der Frist',
    satz: (k) => `Die Steuer des Jahres mit diesem Verkauf minus die Steuer des Jahres ohne ihn: ${w(k)}.`,
  },
  'bewertung.sichtSpieler.modell': {
    titel: 'Dein Wert aus dem Modell',
    satz: (k) =>
      `Aus dem, was du über das Objekt weißt, schätzt das Spiel ${w(k)}. Was du nicht geprüft hast, geht als Durchschnitt ein, deshalb ist das Band breit.`,
  },
  'bewertung.sichtSpieler.gutachten': {
    titel: 'Dein Wert nach dem Gutachten',
    satz: (k) =>
      `Der Gutachter nannte einen Wert, das Spiel schreibt ihn mit dem Preisindex der Region fort: ${w(k)}. Ein Gutachten kann danebenliegen.`,
  },
  'bewertung.wertKern': {
    titel: 'Wert des Objekts',
    satz: (k) => `Der Wert aus Vergleichswert und Ertragswert, gewichtet: ${w(k)}.`,
  },
  'bewertung.ertragswert': {
    titel: 'Ertragswert',
    satz: (k) => `Reinertrag geteilt durch den Liegenschaftszins ergibt ${w(k)}.`,
  },
  'bewertung.reinertragJahr': {
    titel: 'Reinertrag im Jahr',
    satz: (k) => `Miete im Jahr nach Bewirtschaftungskosten: ${w(k)}.`,
  },
  'bewertung.vergleichswert': {
    titel: 'Vergleichswert',
    satz: (k) => `Wohnfläche mal Preis je Quadratmeter, angepasst an Lage, Alter und Zustand: ${w(k)}.`,
  },
  'bank.vfe': {
    titel: 'Vorfälligkeitsentschädigung',
    satz: (k) =>
      k.wert > 0
        ? `Zahlst du mehr zurück, als dein Recht erlaubt, rechnet das Spiel mit geschätzt ${w(k)} Entschädigung für die entgangene Zinsmarge bis zum Ende der Zinsbindung.`
        : 'Für diese Rückzahlung fällt keine Entschädigung an.',
  },
  'bank.anschlussRate': {
    titel: 'Rate nach dem Anschluss',
    satz: (k) =>
      `Nach dem Anschluss zahlst du voraussichtlich ${w(k)} im Monat, gerechnet auf die Restschuld am Ende der Zinsbindung. Der Zins ist geschätzt.`,
  },
  'bank.ueberschuss': {
    titel: 'Überschuss im Bankansatz',
    satz: (k) =>
      k.wert >= 0
        ? `Nach Kapitaldienst bleiben ${w(k)} im Monat übrig. Die Bank verlangt mindestens 0 €.`
        : `Nach Kapitaldienst fehlen ${formatEuro(-k.wert)} im Monat. Die Bank verlangt mindestens 0 €.`,
  },
  'bank.haushaltsMax': {
    titel: 'Höchstes Darlehen nach Haushaltsrechnung',
    satz: (k) => `Dein Haushalt trägt nach Bankrechnung höchstens ${w(k)} Darlehen.`,
  },
  'bank.liquideNachKauf': {
    titel: 'Liquidität nach dem Kauf',
    satz: (k) => `Nach dem Eigenkapital bleiben dir ${w(k)} auf dem Konto.`,
  },
  'bank.ekQuote': {
    titel: 'Eigenkapitalquote',
    satz: (k) => `Du bringst ${w(k)} des Kaufpreises als Eigenkapital mit.`,
  },
  'knk.makler': {
    titel: 'Maklerprovision (dein Anteil)',
    satz: (k) => (k.wert > 0 ? `Für den Makler zahlst du ${w(k)}.` : 'Ohne Makler fällt keine Provision an.'),
  },
  'knk.summe': {
    titel: 'Kaufnebenkosten',
    satz: (k) =>
      `Zusätzlich zum Kaufpreis zahlst du ${w(k)}, meist aus Eigenkapital, weil kein Gegenwert entsteht.`,
  },
  'miete.jahr': {
    titel: 'Jahresnettokaltmiete',
    satz: (k) => `Im Jahr nimmst du ${w(k)} Kaltmiete ein, wenn die Wohnung durchgehend vermietet ist.`,
  },
  'rendite.brutto': {
    titel: 'Bruttomietrendite',
    satz: (k) =>
      `Die Jahreskaltmiete beträgt ${w(k)} des Kaufpreises. Das ist ein Erstfilter ohne Nebenkosten, Kosten und Finanzierung.`,
  },
  'rendite.faktor': {
    titel: 'Kaufpreisfaktor',
    satz: (k) => `Der Kaufpreis entspricht ${w(k)} Jahreskaltmieten. Das ist keine Amortisationsdauer.`,
  },
  'objekt.preisJeM2': {
    titel: 'Kaufpreis je m²',
    satz: (k) => `Du zahlst ${w(k)} Wohnfläche.`,
  },
  'miete.jeM2': {
    titel: 'Kaltmiete je m²',
    satz: (k) => `Die Miete liegt bei ${w(k)} im Monat. Vergleiche sie mit dem örtlichen Mietspiegel.`,
  },
  'kauf.gesamtkosten': {
    titel: 'Gesamtkaufkosten',
    satz: (k) => `Insgesamt kostet dich der Erwerb ${w(k)}: Kaufpreis plus Kaufnebenkosten.`,
  },
  'kauf.darlehen': {
    titel: 'Darlehen',
    satz: (k) => `Was dein Eigenkapital nicht deckt, leihst du bei der Bank: ${w(k)}.`,
  },
  'kauf.finanzierungsquote': {
    titel: 'Finanzierungsquote',
    satz: (k) => `Das Darlehen entspricht ${w(k)} des Kaufpreises (Kaufpreis ohne Nebenkosten).`,
  },
  'kosten.nichtUmlagefaehigJahr': {
    titel: 'Nicht umlagefähige Kosten',
    satz: (k) => `Diese ${w(k)} im Jahr trägst du selbst; der Mieter zahlt sie nicht über die Nebenkosten.`,
  },
  'reserve.instandhaltungSatz': {
    titel: 'Instandhaltungssatz je m²',
    satz: (k) => `Nach Gebäudealter setzt die Orientierungstabelle ${w(k)} im Jahr an.`,
  },
  'reserve.instandhaltungJahr': {
    titel: 'Instandhaltungsreserve',
    satz: (k) =>
      `Für Reparaturen legst du rechnerisch ${w(k)} im Jahr zurück. Bezahlt ist damit noch nichts.`,
  },
  'reserve.mietausfallJahr': {
    titel: 'Mietausfallreserve',
    satz: (k) => `Für Leerstand und Zahlungsausfall legst du ${w(k)} im Jahr zurück.`,
  },
  'reserve.summeJahr': {
    titel: 'Rücklagen',
    satz: (k) => `Zusammen legst du ${w(k)} im Jahr für Instandhaltung und Mietausfall zurück.`,
  },
  'rendite.netto': {
    titel: 'Nettomietrendite',
    satz: (k) =>
      `Nach nicht umlagefähigen Kosten und bezogen auf die Gesamtkaufkosten bringt das Objekt ${w(k)} im Jahr.`,
  },
  'rendite.eigenkapital': {
    titel: 'Eigenkapitalrendite',
    satz: (k) =>
      `Nach nicht umlagefähigen Kosten und Zinsen bringt dein eingesetztes Eigenkapital ${w(k)} im Jahr, vor Steuern und ohne Tilgung.`,
  },
  'darlehen.zinsJahr1': {
    titel: 'Zinsen im ersten Jahr',
    satz: (k) => `In den ersten zwölf Raten zahlst du ${w(k)} Zinsen an die Bank.`,
  },
  'darlehen.tilgungJahr1': {
    titel: 'Tilgung im ersten Jahr',
    satz: (k) =>
      `Mit den ersten zwölf Raten zahlst du ${w(k)} vom Darlehen zurück. Das bleibt dein Vermögen.`,
  },
  'cf.operativ': {
    titel: 'Operativer Cashflow',
    satz: (k) => `Aus eigener Kraft erwirtschaftet das Objekt ${w(k)} im Jahr, noch ohne Bankrate.`,
  },
  'cf.nachFinanzierung': {
    titel: 'Cashflow nach Finanzierung',
    satz: (k) =>
      k.wert >= 0
        ? `Nach Zins und Tilgung bleiben dir ${w(k)} im Jahr (${formatEuro(Math.round(k.wert / 12))} im Monat).`
        : `Nach Zins und Tilgung legst du ${formatEuro(-k.wert)} im Jahr dazu (${formatEuro(Math.round(-k.wert / 12))} im Monat).`,
  },
  'cf.liquiditaetNachRuecklagen': {
    titel: 'Liquidität nach Rücklagen',
    satz: (k, alle) =>
      `Ziehst du zusätzlich die Rücklagen (${w(alle['reserve.summeJahr'])}) ab, ${
        k.wert >= 0 ? `bleiben ${w(k)}` : `fehlen ${formatEuro(-k.wert)}`
      } im Jahr.`,
  },
  'konto.giro': {
    titel: 'Kontostand',
    satz: (k) => {
      const zeilen = k.herleitung.length;
      return k.wert >= 0
        ? `Auf deinem Girokonto liegen ${w(k)}. Das ist dein Startkapital plus alle Gehälter minus die Lebenshaltung${zeilen > 3 ? ', dazu alles, was du für deine Objekte bezahlt und eingenommen hast' : ''}.`
        : `Dein Girokonto steht bei ${w(k)}. Bisher ist mehr abgegangen als Startkapital und Einnahmen zusammen.`;
    },
  },
  'portfolio.summe.marktwert': {
    titel: 'Marktwert des Bestands',
    satz: (k) =>
      `Deine Objekte sind zusammen etwa ${w(k)} wert: die Summe der Mitte des Wertbands je Objekt. Die Mitte ist eine Modellschätzung, kein Gutachten.`,
  },
  'portfolio.summe.restschuld': {
    titel: 'Restschuld',
    satz: (k) => `Für alle Objekte zusammen schuldest du noch ${w(k)}.`,
  },
  'portfolio.summe.beleihung': {
    titel: 'Beleihung gesamt',
    satz: (k) => `Die Restschuld beträgt ${w(k)} des geschätzten Marktwerts deines Bestands.`,
  },
  'portfolio.summe.cashflowNachFinanzierung': {
    titel: 'Cashflow nach Finanzierung',
    satz: (k) =>
      `Im letzten Monat blieben nach Betriebskosten, Zinsen und Tilgung ${w(k)} übrig. Die Summe aller Objekte.`,
  },
  'portfolio.summe.cashflowNachSteuern': {
    titel: 'Cashflow nach Steuern',
    satz: (k) =>
      `Nach dem Steueranteil des laufenden Jahres bleiben im Monat ${w(k)}. Die Steuer ist eine Spielrechnung mit deinem Grenzsteuersatz.`,
  },
  'portfolio.summe.leerstandskosten': {
    titel: 'Kosten des Leerstands',
    satz: (k) =>
      `Die leeren Einheiten kosten dich im Monat etwa ${w(k)}: entgangene Miete plus ihr Anteil an den laufenden Kosten.`,
  },
  'portfolio.klumpen.region': {
    titel: 'Größte Region',
    satz: (k) => `${w(k)} des Marktwerts liegen in der größten Region.`,
  },
  'portfolio.klumpen.bank': {
    titel: 'Größte Bank',
    satz: (k) => `${w(k)} der Restschuld liegen bei der größten Bank.`,
  },
  'portfolio.klumpen.bindungsende': {
    titel: 'Zinsbindung endet in zwölf Monaten',
    satz: (k) => `Bei ${w(k)} der Restschuld endet die Zinsbindung innerhalb von zwölf Monaten.`,
  },
  'rechtsform.privat.steuer': {
    titel: 'Mehrsteuer privat',
    satz: (k) =>
      k.wert < 0
        ? `Privat senkt dein Verlust die Einkommensteuer und den Solidaritätszuschlag um ${formatWert(-k.wert, k.einheit)} im Jahr. Gerechnet wird mit und ohne Verlust nach dem Tarif.`
        : `Privat erhöht dein Überschuss die Einkommensteuer und den Solidaritätszuschlag um ${w(k)} im Jahr. Gerechnet wird mit und ohne Überschuss nach dem Tarif.`,
  },
  'rechtsform.privat.nachSteuer': {
    titel: 'Bleibt privat nach Steuern',
    satz: (k) => `Vom Überschuss bleiben dir privat ${w(k)} nach Steuern.`,
  },
  ...gesellschaftTexte('rechtsform.gmbh', 'der GmbH'),
  ...gesellschaftTexte('rechtsform.holding.tochter', 'der GmbH unter der Holding'),
  'rechtsform.gmbh.kapest': {
    titel: 'Abgeltungsteuer auf die Ausschüttung',
    satz: (k) =>
      `Was die GmbH an dich ausschüttet, versteuerst du über dem Sparer-Pauschbetrag mit 25 %. Das sind ${w(k)}.`,
  },
  'rechtsform.gmbh.kapestSoli': {
    titel: 'Solidaritätszuschlag auf die Abgeltungsteuer',
    satz: (k) => `Auf die Abgeltungsteuer kommen immer 5,5 % Solidaritätszuschlag: ${w(k)}.`,
  },
  'rechtsform.gmbh.steuerGesamt': {
    titel: 'Steuern GmbH und Ausschüttung',
    satz: (k) => `Steuern der GmbH und deine Steuer auf die Ausschüttung zusammen: ${w(k)} im Jahr.`,
  },
  'rechtsform.holding.pflichtig': {
    titel: 'Steuerpflichtiger Teil bei der Holding',
    satz: (k) =>
      `Die Ausschüttung an die Holding ist zu 95 % steuerfrei. Die übrigen 5 % gelten als nicht abziehbare Ausgaben: ${w(k)}.`,
  },
  'rechtsform.holding.basis': {
    titel: 'Gewinn der Holding',
    satz: (k) =>
      `Der steuerpflichtige Teil minus die Kosten der Holding ergibt ${w(k)}. Unter null fällt keine Steuer an.`,
  },
  'rechtsform.holding.kst': {
    titel: 'Körperschaftsteuer der Holding',
    satz: (k) => `Auf ihren Gewinn zahlt die Holding ${w(k)} Körperschaftsteuer.`,
  },
  'rechtsform.holding.soli': {
    titel: 'Solidaritätszuschlag der Holding',
    satz: (k) => `5,5 % auf die Körperschaftsteuer der Holding: ${w(k)}.`,
  },
  'rechtsform.holding.gewst': {
    titel: 'Gewerbesteuer der Holding',
    satz: (k) =>
      `Für die Holding gilt die erweiterte Kürzung nicht. Auf ihren Gewinn fallen ${w(k)} Gewerbesteuer an.`,
  },
  'rechtsform.holding.steuer': {
    titel: 'Steuern der Holding',
    satz: (k) => `Körperschaftsteuer, Solidaritätszuschlag und Gewerbesteuer der Holding: ${w(k)}.`,
  },
  'rechtsform.holding.steuerGesamt': {
    titel: 'Steuern GmbH und Holding',
    satz: (k) => `Steuern der GmbH und der Holding zusammen: ${w(k)} im Jahr.`,
  },
  'neubau.afa.jahr1': {
    titel: 'AfA im ersten Jahr',
    satz: (k) =>
      `Im Jahr der Fertigstellung schreibst du ${w(k)} ab, anteilig für die Monate ab der Fertigstellung.`,
  },
  'neubau.sonder.basis': {
    titel: 'Grundlage der Sonder-AfA',
    satz: (k) =>
      `Die Sonder-AfA rechnet mit ${w(k)}: den Baukosten, höchstens 4.000 Euro je Quadratmeter Wohnfläche.`,
  },
  'neubau.sonder.jahr': {
    titel: 'Sonder-AfA je Jahr',
    satz: (k) => `Vier Jahre lang kommen je ${w(k)} Sonder-AfA zur normalen AfA hinzu.`,
  },
  'neubau.summe.jahre4': {
    titel: 'Abschreibung in den ersten vier Jahren',
    satz: (k) => `In den ersten vier Jahren schreibst du zusammen ${w(k)} ab.`,
  },
  'neubau.mehrAlsLinear10': {
    titel: 'Mehr als nur linear',
    satz: (k) =>
      `In zehn Jahren schreibst du ${w(k)} mehr ab als mit der linearen AfA allein. Später ist es entsprechend weniger.`,
  },
  'neubau.summe.jahre10': {
    titel: 'Abschreibung in zehn Jahren',
    satz: (k) => `In den ersten zehn Jahren schreibst du zusammen ${w(k)} ab.`,
  },
};

/** Texte der Steuerstufe einer GmbH (Z22), für die GmbH allein und die GmbH unter der Holding. */
function gesellschaftTexte(p: string, wer: string): Record<string, { titel: string; satz: Satz }> {
  return {
    [`${p}.gewinn`]: {
      titel: 'Gewinn vor Steuern',
      satz: (k) => `Überschuss minus laufende Kosten ${wer}: ${w(k)}.`,
    },
    [`${p}.kst`]: {
      titel: 'Körperschaftsteuer',
      satz: (k) =>
        `Auf den Gewinn ${wer} fallen ${w(k)} Körperschaftsteuer an. Der Satz sinkt von 15 % bis 2027 auf 10 % ab 2032.`,
    },
    [`${p}.soli`]: {
      titel: 'Solidaritätszuschlag',
      satz: (k) => `5,5 % auf die Körperschaftsteuer, ohne Freigrenze: ${w(k)}.`,
    },
    [`${p}.gewst`]: {
      titel: 'Gewerbesteuer',
      satz: (k) =>
        k.herleitung.some((x) => x.schluessel === 'eingabe.gewerbeertragNachKuerzung')
          ? 'Mit der erweiterten Kürzung fällt auf Erträge aus eigenem Grundbesitz keine Gewerbesteuer an.'
          : `Ohne erweiterte Kürzung: Gewerbeertrag mal 3,5 % mal Hebesatz, das sind ${w(k)}.`,
    },
    [`${p}.steuer`]: {
      titel: 'Steuern der Gesellschaft',
      satz: (k) => `Körperschaftsteuer, Solidaritätszuschlag und Gewerbesteuer ${wer}: ${w(k)}.`,
    },
    [`${p}.nachSteuer`]: {
      titel: 'Gewinn nach Steuern',
      satz: (k) => `Nach ihren Steuern bleiben ${wer} ${w(k)}.`,
    },
    [`${p}.ausschuettung`]: {
      titel: 'Ausschüttung',
      satz: (k) => `Von diesem Gewinn schüttet die GmbH ${w(k)} aus.`,
    },
  };
}

/** Namen der Blatt-Posten (Eingaben). */
export const EINGABE_TEXTE: Record<string, string> = {
  estMitUeberschuss: 'Einkommensteuer mit Überschuss',
  estOhneUeberschuss: 'Einkommensteuer ohne Überschuss',
  soliMitUeberschuss: 'Solidaritätszuschlag mit Überschuss',
  soliOhneUeberschuss: 'Solidaritätszuschlag ohne Überschuss',
  ueberschuss: 'Überschuss aus Vermietung',
  zvEGesellschaft: 'Zu versteuerndes Einkommen der Gesellschaft',
  gewerbeertrag: 'Gewerbeertrag, auf 100 Euro abgerundet',
  gewerbeertragNachKuerzung: 'Gewerbeertrag nach erweiterter Kürzung',
  hebesatz: 'Hebesatz der Gemeinde',
  gewinnNachSteuer: 'Gewinn nach Steuern',
  ausschuettungsquote: 'Anteil, der ausgeschüttet wird',
  ausschuettungUeberPauschbetrag: 'Ausschüttung über dem Sparer-Pauschbetrag',
  kostenGmbh: 'Laufende Kosten der GmbH (deine Annahme)',
  kostenHolding: 'Laufende Kosten der Holding (deine Annahme)',
  gebaeudeAk: 'Baukosten des Gebäudes',
  zeitanteilJahr1: 'Anteil der Monate im ersten Jahr',
  keineSonderAfa: 'Keine Sonder-AfA',
  linearZehnJahre: 'Abschreibung in zehn Jahren, nur linear',
  wohnflaeche: 'Wohnfläche',
  preis: 'Verkaufspreis',
  steuerfrei: 'Steuerfrei',
  steuerJahrMitVerkauf: 'Steuer des Jahres mit dem Verkauf',
  steuerJahrOhneVerkauf: 'Steuer des Jahres ohne den Verkauf',
  kautionTreuhandKeinErloes: 'Kaution (Treuhand, kein Erlös)',
  maklersatz: 'Maklersatz',
  notarsatz: 'Satz für Notar und Löschung',
  inseratKosten: 'Kosten des Inserats',
  erloes: 'Erlös',
  veraeusserungskosten: 'Verkaufskosten',
  anschaffungskosten: 'Anschaffungskosten',
  abgezogeneAfa: 'Bisher abgezogene Abschreibung',
  wertModellAufDeinemWissen: 'Wert aus deinem Wissen',
  gutachterwertFortgeschrieben: 'Gutachterwert, fortgeschrieben',
  wertzuwachsSeitGutachten: 'Wertzuwachs seit dem Gutachten',
  wertzuwachsMassnahmen: 'Wertzuwachs durch Maßnahmen',
  ertragswertGewichtet: 'Ertragswert, gewichtet',
  vergleichswertGewichtet: 'Vergleichswert, gewichtet',
  liegenschaftszins: 'Liegenschaftszins',
  marktmieteMonat: 'Marktmiete im Monat',
  nachBewirtschaftung: 'Nach Bewirtschaftungskosten',
  mikrolage: 'Mikrolage',
  objektartfaktor: 'Faktor der Objektart',
  alterfaktor: 'Faktor des Alters',
  anhebungUntergrenze: 'Anhebung der Untergrenze',
  maengel: 'Mängel',
  stau: 'Instandhaltungsstau',
  cashflowNachFinanzierung: 'Cashflow nach Finanzierung',
  steuerMonat: 'Steueranteil im Monat',
  groessteRegion: 'Marktwert der größten Region',
  marktwertGesamt: 'Marktwert gesamt',
  groessteBank: 'Restschuld bei der größten Bank',
  restschuldGesamt: 'Restschuld gesamt',
  bindungInZwoelfMonaten: 'Restschuld mit Bindungsende in zwölf Monaten',
  vorauszahlungen: 'Vorauszahlungen deines Mieters',
  mea: 'Dein Miteigentumsanteil',
  planGesamtMonat: 'Wirtschaftsplan der Gemeinschaft im Monat',
  ruecklageGesamt: 'Rücklage der Gemeinschaft',
  mittelProMonat: 'Mittelwert je Monat aus dem Hauptbuch',
  abflussMonat: 'Durchschnittlicher Abfluss im Krisenfall pro Monat',
  reserveSchwelle: 'Reserve-Schwelle (deine Einstellung)',
  buchungenSumme: 'Summe der Buchungen dieses Postens',
  kontostandVormonat: 'Kontostand am Ende des Vormonats',
  mieten: 'Mieten',
  hausgeld: 'Hausgeld',
  zinsen: 'Zinsen',
  tilgung: 'Tilgung',
  kaufpreis: 'Kaufpreis',
  inventarSeparat: 'Inventar mit eigenem Preis',
  maklerSatz: 'Maklersatz (deine Eingabe)',
  notarSatz: 'Notar-/Grundbuchsatz (deine Eingabe)',
  mieteMonat: 'Nettokaltmiete pro Monat',
  monate: 'Monate',
  flaeche: 'Wohnfläche',
  nichtUmlagefaehigMonat: 'Nicht umlagefähig pro Monat (Hausgeldanteil + Sonstiges)',
  eigenkapital: 'Eingesetztes Eigenkapital',
  zinsenMonate1bis12: 'Summe der Zinsanteile, Raten 1 bis 12',
  tilgungMonate1bis12: 'Summe der Tilgungsanteile, Raten 1 bis 12',
  mietausfallJahr: 'Tatsächlicher Mietausfall',
  mietausfallQuote: 'Mietausfallquote (deine Eingabe)',
  zinsJahr: 'Zinsen',
  tilgungJahr: 'Tilgung',
  darlehen: 'Darlehen',
  renovierung: 'Anfangsrenovierung',
  puffer: 'Liquiditätspuffer',
  startkapital: 'Startkapital',
  gehaltSumme: 'Summe der Gehälter',
  lebenshaltungSumme: 'Summe der Lebenshaltung',
  korrekturSumme: 'Korrekturen',
  pruefkostenSumme: 'Besichtigungen und Unterlagen',
  kaufpreisSumme: 'Kaufpreise',
  kaufnebenkostenSumme: 'Kaufnebenkosten',
  darlehenAuszahlungSumme: 'Ausgezahlte Darlehen',
  kapitaldienstSumme: 'Zinsen und Tilgung',
  mieteneingangSumme: 'Eingegangene Mieten und Vorauszahlungen',
  hausgeldSumme: 'Hausgeld',
  steuerSumme: 'Einkommensteuer (Erstattung oder Nachzahlung)',
  verkaufSumme: 'Verkaufspreise nach Makler und Notar',
  gutachtenSumme: 'Gutachten',
  netzwerkSumme: 'Treffen mit Kontakten',
  umzugSumme: 'Umzüge',
  versicherungSumme: 'Versicherungen (Prämien und Leistungen)',
  instandhaltungSumme: 'Instandhaltung und Modernisierung, abzüglich Förderung',
  steuerVerkaufSumme: 'Steuer auf Veräußerungsgewinne',
  nebenjobSumme: 'Einnahmen aus dem Nebenjob',
  familiendarlehenSumme: 'Familiendarlehen (Auszahlung und Raten)',
  afaBasisGebaeude: 'Gebäudeanteil der Anschaffungskosten',
  afaSatz: 'AfA-Satz',
  afaMonate: 'Monate mit Abschreibung',
  monateImJahr: 'Monate im Jahr',
  giroKonto: 'Guthaben auf deinem Girokonto',
  marktwertObjekte: 'Marktwert deiner Objekte (Mitte der Spanne)',
  restschuld: 'Restschuld deiner Darlehen',
  cashflowJahr: 'Einnahmen minus Kosten, Zins, Tilgung und Rücklage im Jahr',
  afaWeitere: 'AfA auf nachträgliche Herstellungskosten',
  einnahmenVv: 'Einnahmen aus Vermietung',
  werbungskostenVv: 'Werbungskosten',
  afaVv: 'Abschreibung (AfA)',
  steuerMitErgebnis: 'Steuer mit dem Ergebnis aus Vermietung',
  steuerOhneErgebnis: 'Steuer ohne dieses Ergebnis',
  zvE: 'Zu versteuerndes Einkommen',
  grenzsteuersatz: 'Grenzsteuersatz',
  zone0: 'Steuer im Grundfreibetrag',
  zone1: 'Steuer in der ersten Tarifzone',
  zone2: 'Steuer in der zweiten Tarifzone',
  zone3: 'Steuer in der dritten Tarifzone',
  zone4: 'Steuer in der vierten Tarifzone',
  zone5: 'Steuer in der fünften Tarifzone',
  vermietungskostenSumme: 'Vermarktung und Bewerberprüfung',
  bestehendeRaten: 'Bestehende Raten',
  bwFaktor: 'Beleihungswertfaktor der Bank',
  genutzt: 'Schon genutzte Schulden',
  rateNeu: 'Rate nach dem Anschluss',
  kaufnebenkosten: 'Kaufnebenkosten',
  ekEinsatz: 'Eigenkapital für Kaufpreis und Nebenkosten',
  freiJahr: 'Frei im Jahr vor Kapitaldienst',
  lebenshaltungBank: 'Lebenshaltung im Bankansatz',
  liquide: 'Liquide Mittel',
  marktwert: 'Marktwert',
  mietAnrechnungOhneVertrag: 'Anteil der angerechneten Miete ohne Mietvertrag',
  bestandsmieten: 'Mieten deines Bestands',
  bestandKosten: 'Kosten und Kapitaldienst deines Bestands',
  mietAnrechnung: 'Anteil der angerechneten Miete',
  monateProJahr: 'Monate im Jahr',
  netto: 'Nettoeinkommen',
  nettokaltmiete: 'Nettokaltmiete pro Monat',
  rahmenBelastung: 'Belastung durch Dispo und Kreditkarten',
  stresssatz: 'Prüfsatz der Bank (Zins plus Tilgung)',
  stresszins: 'Prüfzins',
  wohnkosten: 'Wohnkosten',
};

export const VEREINFACHUNG_TEXTE: Record<string, string> = {
  'rechtsform.ohneKirchensteuer': 'Vereinfachung: ohne Kirchensteuer.',
  'rechtsform.ohneEinfacheKuerzung':
    'Vereinfachung: ohne die einfache Kürzung um die Grundsteuer und ohne Hinzurechnungen, etwa eines Teils der Zinsen.',
  'rechtsform.ohneVerlustvortrag':
    'Vereinfachung: Ein Verlust der Gesellschaft wird nicht in spätere Jahre vorgetragen.',
  'rechtsform.kuerzungGanz':
    'Vereinfachung: Der ganze Überschuss gilt als Ertrag aus eigenem Grundbesitz. Nebenleistungen an Mieter oder Stromverkauf können die Kürzung gefährden.',
  'rechtsform.pauschbetragGanz':
    'Vereinfachung: Der ganze Sparer-Pauschbetrag gilt für diese Ausschüttung, andere Kapitalerträge zählen nicht.',
  'verkauf.ohneAbgrenzungBk':
    'Vereinfachung im Spiel: Die Abrechnung der Betriebskosten mit dem Käufer bis zum Übergabetag fehlt. Der Erlös ändert sich dadurch nicht.',
  'verkauf.kautionGehtAnKaeufer':
    'Vereinfachung im Spiel: Die Kaution geht vollständig mit dem Mietvertrag an den Käufer und berührt dein Konto nicht.',
  'verkauf.ohneVfeNotlage':
    'Vereinfachung im Spiel: Im Notverkauf und bei der Versteigerung nimmt die Bank, was der Erlös hergibt, ohne Entschädigung. Was fehlt, bleibt als Restschuld stehen.',
  'spek.stichtagBeurkundung':
    'Vereinfachung im Spiel: Für die Frist zählt der Monat der Beurkundung des Kaufs bis zum Monat der Beurkundung des Verkaufs. Das Spiel rechnet monatsgenau.',
  'spek.ohneVvDesJahres':
    'Vereinfachung im Spiel: Die Steuer auf den Verkauf rechnet mit deinem übrigen Einkommen ohne das Ergebnis aus Vermietung desselben Jahres. Beim Tarif fällt sie dadurch etwas niedriger aus.',
  'verkauf.inseratBeimStart':
    'Das Inserat zahlst du beim Start des Verkaufs. Im Erlös steht es trotzdem, damit du siehst, was der ganze Verkauf bringt.',
  'spek.monatsgenau':
    'Vereinfachung im Spiel: Die Frist wird in vollen Monaten gerechnet, nicht auf den Tag. Welcher Stichtag gilt, ist offen. Quelle: Vault, Stand 27.09.2026, im Einzelfall prüfen.',
  'spek.freigrenze':
    'Die Freigrenze gilt ganz oder gar nicht: Liegt der Gewinn des Jahres darunter, fällt keine Steuer an, knapp darüber wird er voll besteuert.',
  'spek.sofortGebucht':
    'Vereinfachung im Spiel: Die Steuer auf den Verkauf wird beim Vollzug sofort gebucht, nicht erst mit dem Steuerbescheid. Das ist keine Steuerberatung.',
  'spek.ohneVerlustvortrag':
    'Vereinfachung im Spiel: Verluste aus Verkäufen werden nur im selben Jahr verrechnet, ein Vortrag fehlt.',
  'bewertung.sicht.gutachtenFortschreibung':
    'Vereinfachung im Spiel: Das Gutachten wird mit dem Preisindex der Region fortgeschrieben, die Bandbreite bleibt die des Gutachtens.',
  'bewertung.sicht.zustandMittel':
    'Vereinfachung im Spiel: Was du über Lage und Zustand nicht geprüft hast, geht als Durchschnitt ein.',
  'bewertung.v1.ohneZinskopplung':
    'Vereinfachung im Spiel: Der Liegenschaftszins ist fest. Steigende Zinsen senken den Wert nur über den Preisindex der Region.',
  'bewertung.v1.stauJeZustand':
    'Vereinfachung im Spiel: Der Instandhaltungsstau folgt aus dem Zustand des Gebäudes in drei Stufen.',
  vfeNaeherung:
    'Vereinfachung im Spiel: Die Entschädigung ist die Zinsmarge zwischen deinem Zins und dem Wiederanlagezins der Bank, über die Restlaufzeit abgezinst. Die Berechnung einer echten Bank kann davon abweichen. Der Wiederanlagezins ist geschätzt.',
  bestaetigungOhneObjekt:
    'Vereinfachung im Spiel: Die Bank nimmt ein Objekt an, das seinen Preis wert ist, in deiner Heimatregion liegt und über einen Makler verkauft wird. Miete rechnet sie noch nicht mit. Für ein vermietetes Objekt kann das Ergebnis im echten Antrag besser ausfallen.',
  kreditrahmenOhneNeueMiete:
    'Vereinfachung im Spiel: Der Rahmen rechnet deinen Haushalt mit dem heutigen Bestand und ohne ein neues Objekt. Die Miete eines neuen Objekts erhöht ihn erst nach dem Kauf. Wie hoch der Rahmen einer echten Bank liegt, lässt sich nicht belegen, deshalb ist er geschätzt.',
  anschlussZinsGeschaetzt:
    'Vereinfachung im Spiel: Der Zins des Anschlusses ist aus dem Bauzins von heute geschätzt, mit einem festen Unterschied je Bank. Wie sich der Zins bis zum Bindungsende entwickelt, weiß niemand.',
  'portfolio.steuer.grenzsteuersatz':
    'Vereinfachung im Spiel: Die Steuer auf das Ergebnis aus Vermietung und Verpachtung wird mit deinem Grenzsteuersatz auf zwölf Monate verteilt. Die genaue Steuer steht im Jahresabschluss.',
  stresszinsNurZins:
    'Vereinfachung im Spiel: Die Bank rechnet das neue Darlehen nur mit dem Stresszins, ohne Tilgung. Ob Banken die Tilgung zusätzlich einrechnen, ist offen.',
  notarPauschale:
    'Vereinfachung im Spiel: Notar und Grundbuch als Pauschale; tatsächlich sind die Gebühren gestaffelt, die Grundschuld kostet extra.',
  iiBvOrientierung:
    'Vereinfachung im Spiel: Die Sätze der II. Berechnungsverordnung gelten rechtlich nur für preisgebundenen Wohnraum und dienen hier als Orientierung.',
  ersterJahrKapitaldienst:
    'Vereinfachung im Spiel: Zins und Tilgung des ersten Darlehensjahres; in späteren Jahren sinkt der Zinsanteil.',
  steuerNaeherung:
    'Vereinfachung im Spiel: Steuer als Grenzsteuersatz × Ergebnis, ohne Soli und Kirchensteuer.',
  VEREINFACHUNG_OHNE_SOLI:
    'Vereinfachung im Spiel: Ohne Solidaritätszuschlag und Kirchensteuer. Beide ändern die echte Steuer.',
  VEREINFACHUNG_OHNE_BRUTTO_NETTO:
    'Vereinfachung im Spiel: Das Spiel kennt kein Brutto. Als übriges zu versteuerndes Einkommen gilt dein Jahresnetto. Im Tarif fällt der Satz damit eher zu niedrig aus.',
  VEREINFACHUNG_OHNE_VERLUSTVORTRAG:
    'Vereinfachung im Spiel: Ein Verlust mindert nur die Steuer auf dein übriges Einkommen. Einen Verlustvortrag oder Verlustrücktrag gibt es nicht.',
  VEREINFACHUNG_GRENZSTEUERSATZ:
    'Vereinfachung im Spiel: Die Steuer ist dein angenommener Grenzsteuersatz mal Einkommen. Der echte Tarif steigt stufenlos, der durchschnittliche Satz liegt darunter.',
  VEREINFACHUNG_SPLITTING_PAAR:
    'Vereinfachung im Spiel: Als Paar rechnet das Spiel wie bei Ehegatten mit Zusammenveranlagung, also mit Splitting: zweimal die Steuer auf die Hälfte des gemeinsamen Einkommens (§ 32a Abs. 5 EStG). Ob ihr zusammen veranlagt werdet, hängt von eurem Fall ab.',
  VEREINFACHUNG_OHNE_UST:
    'Vereinfachung im Spiel: Alle Beträge sind netto geführt. Umsatzsteuer und Vorsteuer kommen nicht vor.',
  VEREINFACHUNG_ZEITANTEIL:
    'Vereinfachung im Spiel: Die AfA beginnt im Monat des Nutzen-Lasten-Wechsels und zählt diesen Monat voll. Wie das Finanzamt den ersten Monat zählt, ist offen.',
  VEREINFACHUNG_KAUFNEBENKOSTEN:
    'Vereinfachung im Spiel: Grunderwerbsteuer, Notar, Grundbuch und Makler zählen zu den Anschaffungskosten und erhöhen anteilig die AfA. Im echten Fall lassen sich Teile anders einordnen. Besichtigung und Unterlagenprüfung setzt das Spiel gar nicht an.',
  VEREINFACHUNG_AUFTEILUNG_REFERENZ:
    'Vereinfachung im Spiel: Den Bodenanteil nimmt das Spiel pauschal an, weil keine Bodenrichtwerte vorliegen. Eine Aufteilung aus dem Kaufvertrag kannst du eintragen.',
  VEREINFACHUNG_FENSTER_NLW:
    'Vereinfachung im Spiel: Die drei Jahre der 15-Prozent-Grenze zählen ab dem Nutzen-Lasten-Wechsel. Das Spiel rechnet alle Instandsetzungen und Modernisierungen dieser Zeit zusammen und nimmt jährlich übliche Erhaltung nicht aus.',
  VEREINFACHUNG_RUECKLAGE:
    'Vereinfachung im Spiel: Die Zuführung zur Rücklage der Gemeinschaft mindert dein Ergebnis nicht. Den späteren Verbrauch zieht das Spiel nicht nachträglich ab.',
  erhaltungsanteilLinear:
    'Vereinfachung im Spiel: Den Anteil, der ohnehin Instandhaltung gewesen wäre, setzt das Spiel als Alter durch Lebensdauer des alten Bauteils an. Im echten Fall wird er für die einzelne Maßnahme ermittelt.',
  'konto.ohneZinsen': 'Vereinfachung im Spiel: Das Girokonto bringt keine Zinsen und kostet keine Gebühren.',
};

/** Namen fester Posten (`konst.*`) in Herleitungen. */
export const KONST_TEXTE: Record<string, string> = {
  nachforderungEntfaellt: 'Nachzahlung entfällt, Frist verpasst',
};

/** Titel der Zahlen aus Musterlösungen (`muster.<kapitel>.<schritt>.<zahl>`), von der Musterlösungsseite eingetragen. */
export const MUSTER_TITEL = new Map<string, string>();

const HAUSGELD_POSITION = 'weg.hausgeld.pos.';

/** Text zu einer Kennzahl; Hausgeld-Positionen tragen den Namen ihrer Kostenart. */
export function kennzahlText(schluessel: string): { titel: string; satz: Satz } | undefined {
  const fest = KENNZAHL_TEXTE[schluessel];
  if (fest) return fest;
  const muster = schluessel.startsWith('muster.') ? MUSTER_TITEL.get(schluessel) : undefined;
  if (muster)
    return {
      titel: muster,
      satz: (k) =>
        `Der Kern hat ${w(k)} im Beispielverlauf dieses Kapitels berechnet, unter den Annahmen des Kapitels. Es ist ein Beispiel, keine Empfehlung.`,
    };
  if (schluessel.startsWith(HAUSGELD_POSITION)) {
    const name = KOSTENART_TEXT[schluessel.slice(HAUSGELD_POSITION.length) as keyof typeof KOSTENART_TEXT];
    if (!name) return undefined;
    return {
      titel: name,
      satz: (k) => `Für ${name} zahlst du ${w(k)} im Monat: der Plan der Gemeinschaft mal deinem Anteil.`,
    };
  }
  return undefined;
}

export function titelVon(schluessel: string): string {
  const afaJahr = /^eingabe\.abschreibungJahr(\d+)$/.exec(schluessel);
  if (afaJahr) return `Abschreibung im ${afaJahr[1]}. Jahr`;
  const vfeJahr = /^eingabe\.vfeJahr(\d+)$/.exec(schluessel);
  if (vfeJahr) return `Entschädigung im ${vfeJahr[1]}. Jahr der Restlaufzeit`;
  if (schluessel.startsWith('kostenart.')) {
    const art = schluessel.slice('kostenart.'.length) as keyof typeof KOSTENART_TEXT;
    return KOSTENART_TEXT[art] ?? art;
  }
  if (schluessel.startsWith('konst.')) {
    const name = schluessel.slice('konst.'.length);
    return KONST_TEXTE[name] ?? name;
  }
  if (schluessel.startsWith('eingabe.')) {
    const name = schluessel.slice('eingabe.'.length);
    const darlehen = /^(restschuld|vfe)\.(.+)$/.exec(name);
    if (darlehen)
      return darlehen[1] === 'vfe'
        ? `Entschädigung für Darlehen ${darlehen[2]}`
        : `Restschuld von Darlehen ${darlehen[2]}`;
    return EINGABE_TEXTE[name] ?? name;
  }
  if (schluessel.startsWith('param.')) {
    const id = schluessel.slice('param.'.length) as ParameterId;
    return ALLE_PARAMETER[id]?.titel ?? id;
  }
  return kennzahlText(schluessel)?.titel ?? schluessel;
}
