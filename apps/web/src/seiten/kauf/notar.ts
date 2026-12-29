/**
 * Der Kaufvertrag beim Notartermin (Z27 T4), Abschnitt für Abschnitt aus dem eigenen Kauf: was darin steht, was du nachfragen
 * kannst und was der Notar antwortet. Rein: liest Deal, Angebot, Wissen und Zahlungsplan. Quellen: docs/research/29-notartermin.md.
 */
import { type MangelCode, type Spielstand, spielerSicht, type Welt } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { mangelName } from '../../spiel/gewerk.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import { type TrackerAnsicht, trackerAnsicht } from './ansicht.ts';

export interface VertragsAbschnitt {
  id: 'OBJEKT' | 'PREIS' | 'VOLLSTRECKUNG' | 'MAENGEL' | 'MIETE' | 'UEBERGABE' | 'KOSTEN';
  titel: string;
  /** Was im Vertrag steht. */
  absaetze: string[];
  posten?: { text: string; cent: number }[];
  /** Was nicht im Vertrag steht, aber zu deinem Fall gehört. */
  hinweis?: string;
  frage: string;
  antwort: string;
}

export interface Notartermin {
  t: TrackerAnsicht;
  /** Entwurf noch nicht da, Termin möglich, schon unterschrieben oder Kauf ohne Vertrag zu Ende. */
  lage: 'OHNE_ENTWURF' | 'TERMIN' | 'UNTERSCHRIEBEN' | 'BEENDET';
  /** Monat der Unterschrift. */
  unterschrieben: string | null;
  abschnitte: VertragsAbschnitt[];
}

const satz = (t: TrackerAnsicht, id: string) => t.schritte.find((x) => x.id === id)?.stand ?? '';

export function notartermin(s: Spielstand, dealId: string, welt: Welt | null): Notartermin | null {
  const t = trackerAnsicht(s, dealId, welt);
  const d = Object.hasOwn(s.deals, dealId) ? s.deals[dealId] : undefined;
  if (!t || !d) return null;
  const { beurkundet } = d.termine;
  const lage =
    beurkundet !== undefined
      ? 'UNTERSCHRIEBEN'
      : t.phase === 'ABGEBROCHEN' || t.phase === 'VERLOREN'
        ? 'BEENDET'
        : t.phase === 'TERMIN'
          ? 'TERMIN'
          : 'OHNE_ENTWURF';
  const offen = lage === 'TERMIN' || lage === 'UNTERSCHRIEBEN';
  return {
    t,
    lage,
    unterschrieben: beurkundet === undefined ? null : monatLang(beurkundet),
    abschnitte: offen && t.kaufpreisCent !== null ? abschnitte(s, d.angebotId, t, t.kaufpreisCent) : [],
  };
}

function abschnitte(
  s: Spielstand,
  angebotId: string,
  t: TrackerAnsicht,
  preisCent: number,
): VertragsAbschnitt[] {
  const a = spielerSicht(s, angebotId);
  const haus = a.objektart === 'MFH';
  const befunde = Object.entries(a.befunde) as [MangelCode, number][];
  const vermietet = a.expose.istMieteCent > 0;
  const kosten = t.zahlungen.filter((z) => z.id !== 'KAUFPREIS' && z.id !== 'DARLEHEN');
  return [
    {
      id: 'OBJEKT',
      titel: 'Was du kaufst',
      absaetze: [
        haus
          ? `Grundstück mit Mehrfamilienhaus, Baujahr ${a.expose.baujahr}. Es wird ganz verkauft, mit allen Wohnungen.`
          : `Eigentumswohnung, Baujahr ${a.expose.baujahr}, mit dem Anteil am gemeinsamen Eigentum im Haus.`,
        'Beschrieben ist das Objekt so, wie es im Grundbuch steht.',
      ],
      hinweis: `Die ${formatZahl(a.expose.flaecheM2x100 / 100)}\u00a0m² Wohnfläche aus dem Exposé stehen nicht im Vertrag.`,
      frage: 'Haben Sie alles geprüft?',
      antwort: a.ohneBaulasten
        ? 'Das Grundbuch, ja. Das Haus nicht: Ich war nicht dort und sage auch nichts dazu, ob der Preis passt.'
        : 'Das Grundbuch, ja. Baulasten stehen dort nicht, die führt die Behörde in einem eigenen Verzeichnis. Und das Haus habe ich nie gesehen.',
    },
    {
      id: 'PREIS',
      titel: 'Kaufpreis und wann du zahlst',
      absaetze: [
        `Der Kaufpreis beträgt ${euro(preisCent, true)}.`,
        'Fällig wird er, sobald der Notar dir schreibt, dass die Voraussetzungen erfüllt sind.',
      ],
      hinweis: satz(t, 'FAELLIGKEIT'),
      frage: 'Worauf warten wir noch?',
      antwort:
        'Auf die Vormerkung im Grundbuch, auf die Papiere zum Löschen alter Schulden und darauf, dass die Gemeinde ihr Vorkaufsrecht nicht nutzt. Zahlen Sie nie vor meinem Brief.',
    },
    {
      id: 'VOLLSTRECKUNG',
      titel: 'Wenn du nicht zahlst',
      absaetze: ['Du unterwirfst dich wegen des Kaufpreises der sofortigen Zwangsvollstreckung.'],
      hinweis: t.hatZusage
        ? `Deine Bank hat ${euro(t.darlehenCent ?? 0, true)} zugesagt, den Rest zahlst du vom Konto.`
        : 'Du hast keine Zusage einer Bank. Der ganze Preis muss von deinem Konto kommen.',
      frage: 'Das klingt hart. Ist das üblich?',
      antwort:
        'Ja, das ist üblich. Es heißt: Bleibt das Geld aus, kann der Verkäufer aus dieser Urkunde vollstrecken, ohne vorher zu klagen.',
    },
    {
      id: 'MAENGEL',
      titel: 'Mängel',
      absaetze: [
        'Du kaufst das Objekt im jetzigen Zustand. Der Verkäufer haftet nicht für Mängel.',
        befunde.length > 0
          ? 'Diese Mängel sind dir bekannt, du kaufst sie mit:'
          : 'Bekannte Mängel sind im Vertrag nicht genannt.',
      ],
      ...(befunde.length > 0
        ? {
            posten: befunde.map(([code, cent]) => ({ text: mangelName(code, a.befundBauteile[code]), cent })),
          }
        : {}),
      frage: 'Und wenn ich später etwas finde?',
      antwort:
        'Dann zahlen Sie die Reparatur in aller Regel selbst. Anders ist es nur, wenn der Verkäufer den Mangel kannte und ihn verschwiegen hat (§ 444 BGB). Das müssten Sie beweisen.',
    },
    vermietet
      ? {
          id: 'MIETE',
          titel: haus ? 'Mietverträge' : 'Mietvertrag',
          absaetze: [
            haus
              ? 'Du trittst in die bestehenden Mietverträge ein und übernimmst die Kautionen.'
              : 'Du trittst in den bestehenden Mietvertrag ein und übernimmst die Kaution.',
          ],
          hinweis: `Laut Exposé bringt das Objekt ${euro(a.expose.istMieteCent, true)} Kaltmiete im Monat.`,
          frage: 'Kann ich neue Verträge verlangen?',
          antwort:
            'Nein. Kauf bricht nicht Miete (§ 566 BGB). Der Mieter behält Vertrag, Miete und Kündigungsschutz, und Sie schulden ihm später die Kaution.',
        }
      : {
          id: 'MIETE',
          titel: 'Räumung',
          absaetze: ['Das Objekt wird leer übergeben. Einen Mietvertrag gibt es nicht.'],
          frage: 'Wann kann ich vermieten?',
          antwort: 'Sobald das Objekt übergeben ist. Vorher haben Sie noch kein Recht dazu.',
        },
    {
      id: 'UEBERGABE',
      titel: 'Übergabe',
      absaetze: [
        'Mit der Übergabe gehen Nutzen und Lasten auf dich über. Ab dann bekommst du die Miete und trägst Kosten und Risiko.',
      ],
      hinweis: satz(t, 'NLW'),
      frage: 'Gehört es mir dann?',
      antwort: `Noch nicht ganz. Eigentümer werden Sie mit dem Eintrag. ${satz(t, 'GRUNDBUCH')} Bis dahin schützt die Vormerkung davor, dass der Verkäufer noch einmal verkauft.`,
    },
    {
      id: 'KOSTEN',
      titel: 'Kosten',
      absaetze: ['Du trägst die Kosten des Vertrags, des Grundbuchs und die Grunderwerbsteuer.'],
      ...(kosten.length > 0
        ? { posten: kosten.map((z) => ({ text: z.text, cent: Math.abs(z.betragCent) })) }
        : {}),
      frage: 'Und wenn ich heute nicht unterschreibe?',
      antwort:
        'Dann gibt es keinen Kauf. Ohne Beurkundung ist ein Kaufvertrag über ein Grundstück nicht gültig, bis zur Unterschrift sind Sie an nichts gebunden.',
    },
  ];
}
