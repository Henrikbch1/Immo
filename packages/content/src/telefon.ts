/**
 * Texte des Telefonats (Z27 T2): was du fragst, was du hörst und was die Antwort wert ist. Wortlaut eigene Formulierung (DESIGN).
 * Der Makler spricht über den Eigentümer, der Verkäufer über sich. Alle Fassungen einer Antwort verraten gleich viel.
 */
import type { Antwort, Frage, Sprecher } from '@immo/sim-core';

type Codes<F extends Frage> = Extract<Antwort, { frage: F }>['code'];
type Fassungen = Record<Sprecher, readonly [string, string]>;

export interface FrageText {
  /** Knopf und Überschrift: deine Frage. */
  frage: string;
  /** Lernmodus: Warum sich die Frage lohnt. */
  wozu: string;
}

export const FRAGE_TEXTE: Readonly<Record<Frage, FrageText>> = {
  GRUND: {
    frage: 'Warum wird verkauft?',
    wozu: 'Wer einen Termin im Nacken hat, verhandelt anders als jemand, der nur den Preis testet.',
  },
  PREIS: {
    frage: 'Ist am Preis noch etwas zu machen?',
    wozu: 'Der Ton der Antwort sagt mehr als der Inhalt.',
  },
  MIETE: {
    frage: 'Kommt die Miete pünktlich?',
    wozu: 'Einen Mieter mit Rückstand übernimmst du mit dem Kauf.',
  },
  ZUSTAND: {
    frage: 'Was wurde zuletzt gemacht, was steht an?',
    wozu: 'Nennt der Verkäufer selbst etwas, weißt du, wo du bei der Besichtigung hinsehen musst.',
  },
  LAGE: {
    frage: 'Wie ist die Gegend?',
    wozu: 'Du hörst, womit geworben wird. Wie es klingt, wenn du davorstehst, zeigt erst der Termin.',
  },
};

const GRUND: Record<Codes<'GRUND'>, Fassungen> = {
  NEUES_HAUS: {
    VERKAEUFER: [
      'Wir haben etwas Neues gefunden, und die Bank wartet auf das Geld.',
      'Unser neues Haus ist fast fertig. Dafür brauchen wir den Erlös.',
    ],
    MAKLER: [
      'Die Eigentümer haben etwas Neues gekauft und brauchen den Erlös dafür.',
      'Da steht ein neues Haus an, und die Bank wartet auf das Geld.',
    ],
  },
  UMZUG: {
    VERKAEUFER: [
      'Ich ziehe beruflich weg und will mich von dort nicht darum kümmern.',
      'Wir ziehen in eine andere Stadt. Aus der Ferne ist mir das zu umständlich.',
    ],
    MAKLER: [
      'Der Eigentümer zieht weg und will sich aus der Ferne nicht kümmern.',
      'Beruflicher Umzug, von dort aus ist es zu umständlich.',
    ],
  },
  ZU_VIEL_ARBEIT: {
    VERKAEUFER: [
      'Ich habe das zwanzig Jahre gemacht. Jetzt soll sich jemand anders kümmern.',
      'Mir ist das Vermieten zu viel geworden, ehrlich gesagt.',
    ],
    MAKLER: [
      'Der Eigentümer hat lange vermietet und möchte sich nicht mehr kümmern.',
      'Das Vermieten ist den Eigentümern zu viel geworden.',
    ],
  },
  UMSCHICHTEN: {
    VERKAEUFER: [
      'Ich ordne mein Vermögen neu. Wenn der Preis stimmt, verkaufe ich.',
      'Die Preise sind gerade gut, da höre ich mir Angebote an.',
    ],
    MAKLER: [
      'Der Eigentümer schichtet um. Er verkauft, wenn der Preis stimmt.',
      'Die Eigentümerin hört sich an, was der Markt hergibt.',
    ],
  },
  FAMILIE: {
    VERKAEUFER: [
      'Das gehörte meinen Eltern. Wir sind drei Geschwister und wollen es aufteilen.',
      'Es kommt aus der Familie, von uns zieht dort keiner mehr ein.',
    ],
    MAKLER: [
      'Das kommt aus der Familie. Die Kinder wollen es untereinander aufteilen.',
      'Aus der Familie der Eigentümer zieht dort niemand mehr ein.',
    ],
  },
  AUSWEICHEND: {
    VERKAEUFER: ['Das hat private Gründe.', 'Ach, wissen Sie, das ist eine längere Geschichte.'],
    MAKLER: ['Dazu hat der Eigentümer nichts gesagt.', 'Private Gründe, mehr darf ich dazu nicht sagen.'],
  },
};

const PREIS: Record<Codes<'PREIS'>, Fassungen> = {
  SCHNELL: {
    VERKAEUFER: [
      'Wenn der Notartermin bald ist, reden wir.',
      'Wichtiger als der letzte Euro ist mir, dass es schnell geht.',
    ],
    MAKLER: [
      'Wer schnell zum Notar kann, hat gute Karten.',
      'Mit einer Finanzierung in der Tasche lässt sich da reden.',
    ],
  },
  VORSCHLAG: {
    VERKAEUFER: ['Machen Sie mir einen Vorschlag.', 'Ich höre mir jedes ernste Angebot an.'],
    MAKLER: ['Ich gebe jedes ernste Angebot weiter.', 'Nennen Sie mir eine Zahl, ich frage nach.'],
  },
  ANDERE: {
    VERKAEUFER: [
      'Es haben sich schon ein paar Leute gemeldet.',
      'Am Wochenende kommen noch andere zur Besichtigung.',
    ],
    MAKLER: ['Es gibt weitere Interessenten.', 'Ich habe noch andere Termine dafür.'],
  },
  FEST: {
    VERKAEUFER: [
      'Der Preis steht. Ich habe keine Eile.',
      'Darunter verkaufe ich nicht, dann behalte ich es.',
    ],
    MAKLER: ['Der Eigentümer hat keine Eile, der Preis steht.', 'Am Preis ist nichts vorgesehen.'],
  },
};

const MIETE: Record<Codes<'MIETE'>, Fassungen> = {
  PUENKTLICH: {
    VERKAEUFER: ['Ja, da gab es nie Ärger.', 'Die Miete kommt jeden Monat, ich schaue gar nicht mehr nach.'],
    MAKLER: ['Laut Eigentümer kommt sie pünktlich.', 'Von Rückständen ist mir nichts bekannt.'],
  },
  SPAETER: {
    VERKAEUFER: ['Manchmal kommt sie später. Bisher kam sie aber.', 'Da musste ich schon mal nachfragen.'],
    MAKLER: ['Es soll einmal einen Rückstand gegeben haben.', 'Der Eigentümer musste wohl schon erinnern.'],
  },
  UNSICHER: {
    VERKAEUFER: [
      'Da müsste ich in die Auszüge schauen.',
      'Das macht bei uns jemand anders, ich weiß es nicht.',
    ],
    MAKLER: ['Das müsste ich beim Eigentümer erfragen.', 'Dazu liegen mir noch keine Unterlagen vor.'],
  },
};

const ZUSTAND: Record<Codes<'ZUSTAND'>, Fassungen> = {
  NICHTS: {
    VERKAEUFER: [
      'Mir ist nichts bekannt, was gemacht werden muss.',
      'Alles gut in Schuss, da steht nichts an.',
    ],
    MAKLER: ['Größere Arbeiten sind mir nicht bekannt.', 'Laut Eigentümer steht nichts an.'],
  },
  STEHT_AN: {
    VERKAEUFER: [
      'In den nächsten Jahren wird man da etwas machen müssen.',
      'Eine Sache steht schon länger an, das will ich nicht verschweigen.',
    ],
    MAKLER: [
      'Der Eigentümer hat erwähnt, dass demnächst etwas ansteht.',
      'Da wird in den nächsten Jahren etwas kommen, sagt der Eigentümer.',
    ],
  },
  UNSICHER: {
    VERKAEUFER: [
      'Das kann ich so nicht sagen.',
      'Da müsste ich erst nachsehen, das weiß ich nicht auswendig.',
    ],
    MAKLER: ['Das müsste ich beim Eigentümer erfragen.', 'Dazu habe ich noch keine Angaben bekommen.'],
  },
};

const LAGE: Record<Codes<'LAGE'>, Fassungen> = {
  RUHIG: {
    VERKAEUFER: ['Ruhig, und zum Einkaufen läuft man.', 'Eine ruhige Straße, da wohnt man gern.'],
    MAKLER: ['Eine ruhige und gefragte Straße.', 'Ruhig gelegen, und alles ist zu Fuß erreichbar.'],
  },
  NORMAL: {
    VERKAEUFER: ['Eine normale Wohngegend, der Bus hält um die Ecke.', 'Ganz normal, nichts Besonderes.'],
    MAKLER: ['Eine gewachsene Wohngegend mit Bus um die Ecke.', 'Solide Wohnlage, alles Nötige ist da.'],
  },
  LEBHAFT: {
    VERKAEUFER: ['Da ist immer etwas los.', 'An die Straße gewöhnt man sich schnell.'],
    MAKLER: ['Eine lebendige Lage mit guter Anbindung.', 'Verkehrsgünstig, die Hauptstraße ist gleich da.'],
  },
};

const ANTWORTEN: { [F in Frage]: Record<Codes<F>, Fassungen> } = { GRUND, PREIS, MIETE, ZUSTAND, LAGE };

/** Was der Verkäufer oder Makler sagt, ohne Anführungszeichen. */
export function antwortSatz(a: Antwort, sprecher: Sprecher, variante: number): string {
  const f = (ANTWORTEN[a.frage] as Record<string, Fassungen>)[a.code] as Fassungen;
  return f[sprecher][variante % f[sprecher].length] as string;
}

/** Lernmodus: was du aus der Antwort machen kannst. Nie ein Urteil, ob sie stimmt. */
export const ANTWORT_HINWEIS: { [F in Frage]: Record<Codes<F>, string> } = {
  GRUND: {
    NEUES_HAUS: 'Hier drängt vermutlich die Zeit. Das kann ein Grund für Spielraum sein.',
    UMZUG: 'Ein Umzug kann drängen, muss aber nicht.',
    ZU_VIEL_ARBEIT: 'Kein Termin, aber der Wunsch, es loszuwerden.',
    UMSCHICHTEN: 'Das klingt, als wäre der Preis wichtiger als der Verkauf.',
    FAMILIE: 'Wer aufteilen will, will meist abschließen. Über das Haus weiß die Familie oft wenig.',
    AUSWEICHEND: 'Daraus lernst du nichts. Frag nach dem Preis, das hilft eher.',
  },
  PREIS: {
    SCHNELL: 'Zeit ist hier etwas wert. Eine Finanzierungsbestätigung hilft dir.',
    VORSCHLAG: 'Die Tür ist offen, mehr weißt du noch nicht.',
    ANDERE: 'Das kann stimmen oder Druck machen sollen. Beides kommt vor.',
    FEST: 'Rechne eher mit wenig Nachlass. Belegte Mängel zählen trotzdem.',
  },
  MIETE: {
    PUENKTLICH: 'Eine Aussage, kein Beleg. Die Zahlungen stehen in den Unterlagen.',
    SPAETER: 'Lies in den Unterlagen nach, wie hoch der Rückstand ist.',
    UNSICHER: 'Ausweichen ist kein Beweis, aber ein Grund für die Unterlagen.',
  },
  ZUSTAND: {
    NICHTS: 'Nichts bekannt heißt nicht, dass nichts ist. Sieh selbst nach.',
    STEHT_AN: 'Was es kostet, belegt dir ein Gutachter. Dann zählt es beim Preis.',
    UNSICHER: 'Ausweichen ist kein Beweis, aber ein Grund genauer hinzusehen.',
  },
  LAGE: {
    RUHIG: 'So reden fast alle über ihre Straße. Der Termin zeigt es.',
    NORMAL: 'Ein nüchternes Wort. Der Termin zeigt, ob es passt.',
    LEBHAFT: 'Freundlich gesagt: Rechne mit Lärm, bis du dort warst.',
  },
};

/** Alle Texte mit Pfad, für die Tests. */
export function telefonTexte(): { pfad: string; text: string; rede: boolean }[] {
  const aus: { pfad: string; text: string; rede: boolean }[] = [];
  for (const [f, t] of Object.entries(FRAGE_TEXTE)) {
    aus.push(
      { pfad: `${f}.frage`, text: t.frage, rede: false },
      { pfad: `${f}.wozu`, text: t.wozu, rede: false },
    );
    for (const [c, je] of Object.entries(ANTWORTEN[f as Frage] as Record<string, Fassungen>)) {
      for (const [s, texte] of Object.entries(je))
        for (const [i, text] of texte.entries()) aus.push({ pfad: `${f}.${c}.${s}.${i}`, text, rede: true });
      aus.push({
        pfad: `${f}.${c}.hinweis`,
        text: (ANTWORT_HINWEIS[f as Frage] as Record<string, string>)[c] as string,
        rede: false,
      });
    }
  }
  return aus;
}
