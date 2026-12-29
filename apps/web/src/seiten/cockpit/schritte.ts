/**
 * „Nächster Schritt“ im Cockpit (03 S-06): leitet aus dem Spielstand ab, was du als Nächstes tun kannst, statt immer auf den
 * Markt zu zeigen. Reihenfolge nach Dringlichkeit: was „Weiter“ anhält, Krise, laufender Kauf, leere Einheit, Ende der
 * Zinsbindung, Abgabefrist; erst dann Markt oder Bestand. Reine Funktion, liest nur, was du ohnehin auf den Seiten siehst.
 */
import {
  type Deal,
  fristen,
  type GueltigeBestaetigung,
  gueltigeBestaetigungen,
  KRISEN_STUFE_NUMMER,
  offeneEntscheidungen,
  pw,
  type Spielstand,
  type Welt,
} from '@immo/sim-core';
import { objektName } from '../../spiel/namen.ts';
import { euro, monatLang, NACHRICHT_TEXTE } from '../../spiel/texte.ts';
import { bankName } from '../finanzierung/bankNamen.ts';

export type SchrittZiel =
  | { typ: 'nachricht'; id: string }
  | { typ: 'krise' }
  | { typ: 'kauf'; dealId: string }
  | { typ: 'finanzierung'; dealId: string }
  | { typ: 'vermieten'; objektId: string; einheitId: string }
  | { typ: 'einheiten' }
  | { typ: 'anschluss'; darlehenId: string }
  | { typ: 'abrechnung'; objektId: string; jahr: number }
  | { typ: 'steuern' }
  | { typ: 'besichtigung'; angebotId: string }
  | { typ: 'unterlagen'; angebotId: string }
  | { typ: 'markt' }
  | { typ: 'bank' }
  | { typ: 'portfolio' };

export interface Schritt {
  id: string;
  /** Aufforderung in einem kurzen Satz. */
  titel: string;
  /** Warum jetzt, mit Frist oder Folge. */
  grund: string;
  linkText: string;
  ziel: SchrittZiel;
}

export interface SchrittAnsicht {
  jetzt: Schritt;
  /** Weitere offene Punkte nach Dringlichkeit, höchstens zwei. */
  danach: Schritt[];
}

/** Ab so vielen Monaten vor dem letzten Abgabemonat erscheint eine Frist als Schritt (Anzeige, keine Spielregel). */
const FRIST_VORLAUF_MONATE = 3;
const DANACH_MAX = 2;
/** So viele Monate vor dem Ablauf erinnert das Cockpit an die Finanzierungsbestätigung (Anzeige, keine Spielregel). */
const BESTAETIGUNG_VORLAUF_MONATE = 1;

function kaufSchritt(s: Spielstand, d: Deal): Schritt | null {
  const kauf = { typ: 'kauf', dealId: d.id } as const;
  const basis = { id: `kauf-${d.id}`, linkText: 'Zum Kauf', ziel: kauf };
  switch (d.unter) {
    case 'OFFEN': {
      const g = d.gebote.at(-1);
      if (!g)
        return {
          ...basis,
          titel: 'Entscheide, ob du ein Gebot abgibst',
          grund:
            'Du hast einen Kauf begonnen, aber noch kein Gebot abgegeben. Bis dahin können andere kaufen.',
        };
      if (g.antwort === 'ABGELEHNT')
        return {
          ...basis,
          titel: 'Biete neu oder lass den Kauf los',
          grund: `Der Verkäufer hat dein Gebot über ${euro(g.preisCent, true)} abgelehnt.`,
        };
      return null;
    }
    case 'ENTWURF':
    case 'TERMIN': {
      const antraege = d.antragIds.map((id) => s.bank.antraege[id]);
      const zusage = antraege.find((a) => a?.status === 'BEANTWORTET' && a.entscheidung?.typ === 'ZUSAGE');
      if (!d.darlehenId && zusage?.entscheidung?.typ === 'ZUSAGE')
        return {
          id: `zusage-${d.id}`,
          titel: 'Nimm ein Bankangebot an',
          grund: `Eine Zusage liegt vor. Sie gilt bis ${monatLang(zusage.entscheidung.gueltigBis)}.`,
          linkText: 'Angebote vergleichen',
          ziel: { typ: 'finanzierung', dealId: d.id },
        };
      const preis = d.einigungCent ?? 0;
      const laeuft = antraege.some((a) => a?.status === 'LAEUFT');
      if (!d.darlehenId && s.konten.giroCent < preis && !laeuft)
        return {
          ...basis,
          titel: 'Kläre die Finanzierung',
          grund: `Ihr seid euch über ${euro(preis, true)} einig, dein Konto reicht dafür nicht. Frage Banken an, bevor du beurkundest.`,
        };
      // Ohne Geld ist die Beurkundung kein sinnvoller Schritt: dann wartest du auf die Bank.
      if (d.unter === 'TERMIN' && (d.darlehenId || s.konten.giroCent >= preis))
        return {
          ...basis,
          titel: 'Beurkunde den Kauf beim Notar',
          grund: `Der Entwurf liegt vor. Ohne Termin bis Ende ${monatLang(d.termine.terminBis ?? s.uhr.monat)} ist der Kauf verloren.`,
        };
      return null;
    }
    default:
      return null;
  }
}

/** Was ohne dich läuft, als Satz für den ruhigen Fall. */
function laeuftGerade(s: Spielstand, laufende: readonly Deal[]): string | null {
  const d = laufende[0];
  if (d) {
    if (d.unter === 'BEURKUNDET' || d.unter === 'BEZAHLT')
      return d.termine.nlw !== undefined
        ? `Dein Kauf ist beurkundet, die Übergabe ist für ${monatLang(d.termine.nlw)} geplant.`
        : 'Dein Kauf ist beurkundet und läuft auf die Übergabe zu.';
    if (d.antragIds.some((id) => s.bank.antraege[id]?.status === 'LAEUFT'))
      return 'Die Bank prüft deinen Antrag.';
    if (d.unter === 'ENTWURF') return 'Der Notar bereitet den Entwurf des Kaufvertrags vor.';
    return 'Dein Gebot liegt beim Verkäufer.';
  }
  if (Object.values(s.einheiten).some((e) => e.status === 'INSERIERT'))
    return 'Dein Inserat läuft, Bewerber melden sich mit den nächsten Monaten.';
  return null;
}

/** Die Bestätigung, die am längsten gilt, läuft bald ab, und du suchst noch. */
function bestaetigungSchritt(
  s: Spielstand,
  laufende: readonly Deal[],
  gueltige: readonly GueltigeBestaetigung[],
): Schritt | null {
  const letzte = [...gueltige].sort((a, b) => b.gueltigBis - a.gueltigBis)[0];
  if (!letzte || letzte.gueltigBis - s.uhr.monat > BESTAETIGUNG_VORLAUF_MONATE) return null;
  if (laufende.some((d) => d.darlehenId !== undefined)) return null;
  return {
    id: 'bestaetigung',
    titel: 'Erneuere deine Finanzierungsbestätigung',
    grund: `Die Bestätigung der ${bankName(letzte.bankId)} bis ${euro(letzte.ergebnis.kaufpreisBisCent, true)} gilt nur bis Ende ${monatLang(letzte.gueltigBis)}.`,
    linkText: 'Zur Bank',
    ziel: { typ: 'bank' },
  };
}

export function naechsteSchritte(s: Spielstand, welt: Welt | null = null): SchrittAnsicht {
  const alle: Schritt[] = [];
  const monat = s.uhr.monat;

  const stopp = offeneEntscheidungen(s).sort(
    (a, b) =>
      (a.frist ?? Number.MAX_SAFE_INTEGER) - (b.frist ?? Number.MAX_SAFE_INTEGER) || a.monat - b.monat,
  )[0];
  if (stopp)
    alle.push({
      id: `nachricht-${stopp.id}`,
      titel: 'Lies die offene Nachricht und entscheide',
      grund: `„${NACHRICHT_TEXTE[stopp.code].titel(stopp)}“ hält „Weiter“ an.`,
      linkText: 'Nachricht öffnen',
      ziel: { typ: 'nachricht', id: stopp.id },
    });

  if (s.krise && KRISEN_STUFE_NUMMER[s.krise.stufe] >= KRISEN_STUFE_NUMMER.ORANGE)
    alle.push({
      id: 'krise',
      titel: 'Bring deine Zahlungen in Ordnung',
      grund: 'Dein Geld reicht nicht für alles, was fällig ist. Dort siehst du, was du noch tun kannst.',
      linkText: 'Zur Krise',
      ziel: { typ: 'krise' },
    });

  const laufende = Object.keys(s.deals)
    .sort()
    .map((id) => s.deals[id] as Deal)
    .filter((d) => d.status !== 'BESTAND' && d.status !== 'ABGELEHNT' && d.status !== 'VERLOREN');
  for (const d of laufende) {
    const k = kaufSchritt(s, d);
    if (k) alle.push(k);
  }

  // Termin ohne Rundgang (ZR): Er gilt nur diesen Monat.
  for (const id of Object.keys(s.wissen).sort()) {
    const r = s.wissen[id]?.rundgang;
    if (r?.offenSeit === undefined || s.angebote[id]?.status !== 'AKTIV') continue;
    alle.push({
      id: `besichtigung-${id}`,
      titel: 'Geh zu deinem Besichtigungstermin',
      grund: 'Der Termin gilt bis zum Monatsende. Danach arbeitet ihn deine Checkliste ab.',
      linkText: 'Zur Besichtigung',
      ziel: { typ: 'besichtigung', angebotId: id },
    });
  }

  // Offene Stapel (Z25): Ungeöffnet übernimmt am Monatsende die Checkliste, begonnen zählt nichts vor dem Abschluss.
  for (const id of Object.keys(s.wissen).sort()) {
    const d = s.wissen[id]?.dokumente;
    if (!d?.offen || s.angebote[id]?.status !== 'AKTIV') continue;
    const begonnen = d.gelesen.length > 0;
    alle.push({
      id: `unterlagen-${id}`,
      titel: begonnen ? 'Schließ deinen Stapel Unterlagen ab' : 'Lies die Unterlagen',
      grund: begonnen
        ? 'Was du angestrichen hast, zählt erst, wenn du den Stapel abschließt.'
        : 'Öffnest du bis zum Monatsende kein Dokument, geht deine Checkliste sie durch.',
      linkText: begonnen ? 'Weiter lesen' : 'Unterlagen lesen',
      ziel: { typ: 'unterlagen', angebotId: id },
    });
  }

  const einheiten = Object.values(s.einheiten).filter((e) => s.objekte[e.objektId]);
  const titel = (objektId: string) => objektName(s, objektId);
  const auswahl = einheiten.find((e) => e.status === 'AUSWAHL');
  if (auswahl)
    alle.push({
      id: 'auswahl',
      titel: 'Wähle einen Mieter aus',
      grund: `${auswahl.bewerberIds.length === 1 ? 'Ein Bewerber wartet' : `${auswahl.bewerberIds.length} Bewerber warten`} auf deine Antwort: ${titel(auswahl.objektId)}.`,
      linkText: 'Bewerber ansehen',
      ziel: { typ: 'vermieten', objektId: auswahl.objektId, einheitId: auswahl.id },
    });
  const leer = einheiten.filter((e) => e.status === 'LEER_HERRICHTUNG');
  const [ersteLeere] = leer;
  if (ersteLeere)
    alle.push({
      id: 'leer',
      titel: leer.length === 1 ? 'Vermiete die leere Einheit' : `Vermiete ${leer.length} leere Einheiten`,
      grund:
        leer.length === 1
          ? `Ohne Mieter zahlst du die Kosten allein, seit ${monatLang(ersteLeere.seit)}: ${titel(ersteLeere.objektId)}.`
          : 'Ohne Mieter zahlst du ihre Kosten allein.',
      linkText: leer.length === 1 ? 'Einheit inserieren' : 'Leere Einheiten ansehen',
      ziel:
        leer.length === 1
          ? { typ: 'vermieten', objektId: ersteLeere.objektId, einheitId: ersteLeere.id }
          : { typ: 'einheiten' },
    });

  const anschluss = Object.values(s.darlehen)
    .filter(
      (d) =>
        d.status === 'AUSGEZAHLT' &&
        !d.anschluss &&
        d.bindungEnde >= monat &&
        d.bindungEnde - monat <= pw('bank.anschluss.fenster.1'),
    )
    .sort((a, b) => a.bindungEnde - b.bindungEnde || (a.id < b.id ? -1 : 1))[0];
  if (anschluss)
    alle.push({
      id: `anschluss-${anschluss.id}`,
      titel: 'Plane den Anschluss für dein Darlehen',
      grund: `Die Zinsbindung endet im ${monatLang(anschluss.bindungEnde)}, dann sind noch rund ${euro(anschluss.restschuldCent, true)} offen. Ohne Wahl wird der Zins variabel.`,
      linkText: 'Anschluss planen',
      ziel: { typ: 'anschluss', darlehenId: anschluss.id },
    });

  for (const f of fristen(s)) {
    if (f.monat - monat > FRIST_VORLAUF_MONATE) break;
    const jahr = Number(f.params.jahr);
    if (f.code === 'NKA_FRIST' && f.objektId)
      alle.push({
        id: f.id,
        titel: `Erstelle die Nebenkostenabrechnung für ${jahr}`,
        grund: `Sie muss bis Ende ${monatLang(f.monat)} beim Mieter sein. Danach kannst du in der Regel nichts mehr nachfordern.`,
        linkText: 'Zur Abrechnung',
        ziel: { typ: 'abrechnung', objektId: f.objektId, jahr },
      });
    if (f.code === 'STEUER_ERKLAERUNG')
      alle.push({
        id: f.id,
        titel: `Gib die Steuererklärung für ${jahr} ab`,
        grund: `Letzter Monat ist ${monatLang(f.monat)}.`,
        linkText: 'Zu den Steuern',
        ziel: { typ: 'steuern' },
      });
  }

  const gueltige = gueltigeBestaetigungen(s, welt);
  const erneuern = bestaetigungSchritt(s, laufende, gueltige);
  if (erneuern) alle.push(erneuern);

  const [erster, ...rest] = alle;
  if (erster) return { jetzt: erster, danach: rest.slice(0, DANACH_MAX) };

  const laeuft = laeuftGerade(s, laufende);
  const kaufLaeuft = laufende[0];
  if (kaufLaeuft && laeuft)
    return {
      jetzt: {
        id: 'warten',
        titel: 'Schließe den Monat ab',
        grund: `${laeuft} Von dir ist gerade nichts nötig.`,
        linkText: 'Kauf ansehen',
        ziel: { typ: 'kauf', dealId: kaufLaeuft.id },
      },
      danach: [],
    };
  if (Object.keys(s.objekte).length === 0)
    return {
      jetzt: {
        id: 'markt',
        titel: 'Such dir im Markt ein Angebot aus',
        grund: 'Rechne es durch, bevor du dich entscheidest. Ansehen und Merken kosten nichts.',
        linkText: 'Angebote ansehen',
        ziel: { typ: 'markt' },
      },
      danach:
        gueltige.length === 0
          ? [
              {
                id: 'bank',
                titel: 'Frag die Bank, bis zu welchem Kaufpreis sie mitgeht',
                grund:
                  'Mit einer Finanzierungsbestätigung suchst du gezielt, und Verkäufer nehmen dich ernster.',
                linkText: 'Zur Bank',
                ziel: { typ: 'bank' },
              },
            ]
          : [],
    };
  return {
    jetzt: {
      id: 'bestand',
      titel: 'Schließe den Monat ab oder prüfe deinen Bestand',
      grund: `${laeuft ?? 'Nichts ist überfällig.'} Im Portfolio siehst du, welches Objekt Geld bringt und welches kostet.`,
      linkText: 'Zum Portfolio',
      ziel: { typ: 'portfolio' },
    },
    danach: [],
  };
}
