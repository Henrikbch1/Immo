import {
  type ErsteMiete as ErsteMieteDaten,
  ersteMieten,
  type MonthIndex,
  type Spielstand,
} from '@immo/sim-core';
import { textLink } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { objektName } from '../../spiel/namen.ts';
import { euro, euroMitVorzeichen } from '../../spiel/texte.ts';

/** Die erste Miete eines Objekts, mit dem, was nach Kosten und Rate bleibt. Erscheint je Objekt in genau einem Bericht. */
export function ErsteMiete({ stand, monat }: { stand: Spielstand; monat: MonthIndex }) {
  const erste = ersteMieten(stand, monat);
  return (
    <>
      {erste.map((e) => (
        <Abschnitt key={e.objektId} e={e} name={objektName(stand, e.objektId)} />
      ))}
    </>
  );
}

export function satz(e: ErsteMieteDaten): string {
  const miete = euro(e.mieteCent, true);
  const nach = e.rateCent === 0 ? 'nach den Kosten' : 'nach Kosten und Rate';
  if (e.bleibtCent >= 0) return `Von ${miete} bleiben dir ${nach} ${euro(e.bleibtCent, true)} im Monat.`;
  return `${miete} sind eingegangen. ${nach[0]?.toUpperCase()}${nach.slice(1)} legst du ${euro(-e.bleibtCent, true)} im Monat drauf.`;
}

function Abschnitt({ e, name }: { e: ErsteMieteDaten; name: string }) {
  const titelId = `erste-miete-${e.objektId}`;
  const zeilen: [string, number, string?][] = [
    ['Miete und Vorauszahlungen', e.mieteCent],
    ['Laufende Kosten', e.kostenCent],
    ...(e.rateCent === 0
      ? []
      : [
          [
            'Rate an die Bank',
            e.rateCent,
            [
              e.rateFolgt ? 'Geht zum ersten Mal im Folgemonat ab.' : '',
              e.tilgungCent === 0 ? '' : `Davon senken ${euro(-e.tilgungCent, true)} deine Schuld.`,
            ]
              .filter(Boolean)
              .join(' '),
          ] as [string, number, string],
        ]),
  ];
  return (
    <section aria-labelledby={titelId} className="mt-6 mb-8 max-w-2xl border-y border-border-control py-5">
      <h2 id={titelId} className="mt-0 mb-1 text-xl">
        Deine erste Miete:{' '}
        <ObjektLink objektId={e.objektId} className={textLink}>
          {name}
        </ObjektLink>
      </h2>
      <p className="mt-0 mb-3 text-lg">{satz(e)}</p>
      <table className="w-full border-collapse text-left">
        <caption className="sr-only">Was von der ersten Miete bleibt</caption>
        <tbody>
          {zeilen.map(([zeile, cent, was]) => (
            <tr key={zeile} className="border-b border-border-decor align-top">
              <th scope="row" className="py-2 pr-4 font-normal">
                {zeile}
                {was ? <span className="block text-sm text-muted">{was}</span> : null}
              </th>
              <td className="tabular py-2 text-right whitespace-nowrap">{euroMitVorzeichen(cent, true)}</td>
            </tr>
          ))}
          <tr className="font-medium">
            <th scope="row" className="pt-2 pr-4 font-medium">
              Bleibt im Monat
            </th>
            <td className="tabular pt-2 text-right whitespace-nowrap">
              {euroMitVorzeichen(e.bleibtCent, true)}
            </td>
          </tr>
        </tbody>
      </table>
      <p className="mt-3 mb-0 text-sm text-muted">
        Steuern, Reparaturen und Leerstand kommen noch dazu. Leg dir dafür etwas zurück.
      </p>
    </section>
  );
}
