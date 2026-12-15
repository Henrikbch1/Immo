import { CHALLENGES, KAPITEL, LEKTIONEN } from '@immo/content';
import { Link } from '@tanstack/react-router';
import { challengeSpeicher } from '../../challenge/fortschritt.ts';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { lektionSpeicher } from '../../lektion/fortschritt.ts';
import { useLernpfadFortschritt } from '../../lernpfad/fortschritt.ts';

/**
 * Lernfortschritt im Investmentjahr (Z21 T8): Kapitel, Lektionen und Challenges aus dem Gerät, nicht aus dem Spielstand.
 * Zählt nur, was du abgeschlossen hast; kein Vergleich mit anderen.
 */
export function Lernfortschritt() {
  const lernpfad = useLernpfadFortschritt();
  const lektionen = lektionSpeicher.use();
  const challenges = challengeSpeicher.use();
  const zeilen = [
    {
      titel: 'Kapitel',
      wert: KAPITEL.filter((k) => lernpfad.kapitel[k.id]?.abgeschlossen).length,
      von: KAPITEL.length,
    },
    {
      titel: 'Lektionen',
      wert: LEKTIONEN.filter((l) => lektionen.lektionen[l.id]?.abgeschlossen).length,
      von: LEKTIONEN.length,
    },
    {
      titel: 'Challenges',
      wert: CHALLENGES.filter((c) => challenges.challenges[c.id]?.erreicht).length,
      von: CHALLENGES.length,
    },
  ];
  return (
    <section aria-labelledby="lernen-titel" className="mb-8">
      <h2 id="lernen-titel" className="mt-0 mb-2 text-xl">
        Lernfortschritt
      </h2>
      <dl className="m-0 grid max-w-xl grid-cols-3 gap-x-6">
        {zeilen.map((z) => (
          <div key={z.titel} className="border-t border-border-decor pt-2">
            <dt className="text-sm text-muted">{z.titel}</dt>
            <dd className="tabular m-0 font-display text-xl font-semibold">
              {z.wert} von {z.von}
            </dd>
          </div>
        ))}
      </dl>
      {zeilen.every((z) => z.wert === 0) ? (
        <p className="mt-2 mb-0 max-w-prose text-muted">
          Noch nichts abgeschlossen. Ein Kapitel oder eine Lektion dauert zwischen wenigen Minuten und einer
          halben Stunde.
        </p>
      ) : null}
      <p className="mt-2 mb-0">
        <Link to="/akademie" className={textLinkZiel}>
          Zur Akademie
        </Link>
      </p>
    </section>
  );
}
