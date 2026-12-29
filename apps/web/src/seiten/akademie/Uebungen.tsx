import { Link } from '@tanstack/react-router';
import { ChevronRight } from 'lucide-react';
import {
  angebotsUebung,
  ausweisUebung,
  exposeUebung,
  mieterhoehungsUebung,
  nebenkostenUebung,
  uebungSpeicher,
} from '../../uebung/fortschritt.ts';
import { abrechnungsStand, uebungStand } from '../uebung/ansicht.ts';

interface Eintrag {
  zu: string;
  titel: string;
  text: string;
  stand: string;
}

/** Übungen der Akademie: jede ist eine Aufgabe zum Ausprobieren, Runde für Runde neu erzeugt. */
export function Uebungen() {
  const schnitt = uebungSpeicher.use();
  const ausweis = ausweisUebung.speicher.use();
  const nebenkosten = nebenkostenUebung.speicher.use();
  const angebote = angebotsUebung.speicher.use();
  const mieterhoehung = mieterhoehungsUebung.speicher.use();
  const exposes = exposeUebung.speicher.use();
  const liste: Eintrag[] = [
    {
      zu: '/uebung/exposes',
      titel: 'Zehn Exposés',
      text: 'Zehn Wohnungen in einer Stadt. Welche siehst du dir an, welche legst du weg?',
      stand: uebungStand(exposes.letzte, 'Exposés'),
    },
    {
      zu: '/uebung/schnitt',
      titel: 'Schnitt erkennen',
      text: 'Zwei Grundrisse mit gleicher Fläche. Welcher ist besser geschnitten?',
      stand: uebungStand(schnitt.letzte),
    },
    {
      zu: '/uebung/energieausweis',
      titel: 'Energieausweis prüfen',
      text: 'Ein Ausweis liegt auf dem Tisch. Gilt er noch, und passen die Angaben zusammen?',
      stand: uebungStand(ausweis.letzte, 'Ausweisen'),
    },
    {
      zu: '/uebung/nebenkosten',
      titel: 'Nebenkosten abrechnen',
      text: 'Aus vier Unterlagen machst du die Abrechnung für deinen Mieter, danach auch mit eigenen Zahlen.',
      stand: abrechnungsStand(nebenkosten.letzte),
    },
    {
      zu: '/uebung/angebote',
      titel: 'Handwerkerangebote vergleichen',
      text: 'Drei Angebote für dieselbe Arbeit, jedes anders aufgeschrieben. Welches ist wirklich das günstigste?',
      stand: uebungStand(angebote.letzte, 'Vergleichen'),
    },
    {
      zu: '/uebung/mieterhoehung',
      titel: 'Miete erhöhen',
      text: 'Ein Mietvertrag, drei Fragen: Darfst du schon, wie hoch höchstens und ab wann?',
      stand: uebungStand(mieterhoehung.letzte, 'Fällen'),
    },
  ];
  return (
    <section aria-labelledby="akademie-uebung" className="mt-8 border-t border-border-decor pt-4">
      <h2 id="akademie-uebung" className="m-0 text-2xl">
        Übungen
      </h2>
      <p className="mt-1 mb-3 max-w-prose">Hier prüfst du selbst. Jede Runde bringt neue Zahlen.</p>
      <ul className="m-0 list-none border-t border-border-decor p-0">
        {liste.map((u) => (
          <li key={u.zu} className="border-b border-border-decor">
            <Link
              to={u.zu}
              className="grid grid-cols-[minmax(0,1fr)_1.25rem] items-center gap-3 py-3 text-fg no-underline hover:bg-surface"
            >
              <span>
                <span className="block font-display text-lg font-semibold text-primary">{u.titel}</span>
                <span className="block max-w-prose">{u.text}</span>
                {u.stand ? <span className="block text-sm text-muted">{u.stand}</span> : null}
              </span>
              <ChevronRight aria-hidden className="size-5 text-primary" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
