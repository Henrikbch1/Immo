import { bekannteMaengel, einheitenVon, type Spielstand } from '@immo/sim-core';
import { textLink } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { mangelName } from '../../spiel/gewerk.ts';
import { einheitKurz, objektBeschreibung, objektName } from '../../spiel/namen.ts';
import { euro, monatLang } from '../../spiel/texte.ts';

const kopf = 'py-2 text-sm font-medium text-muted';
const zahl = 'tabular py-2 text-right whitespace-nowrap';

/** Was du am Tag der Übergabe wirklich übernimmst: Mieter, Mieten, Kautionen und die Mängel, die du kennst (Z27 T5). */
export function Uebergabeprotokoll({ stand, objektId }: { stand: Spielstand; objektId: string }) {
  const o = stand.objekte[objektId];
  if (!o) return null;
  const einheiten = einheitenVon(stand, objektId).map((e) => ({
    e,
    mv: e.mvId ? stand.mietvertraege[e.mvId] : undefined,
  }));
  const vermietet = einheiten.filter((x) => x.mv);
  const leer = einheiten.filter((x) => !x.mv && x.e.status !== 'SELBST');
  const summe = (f: 'kaltmieteCent' | 'kautionCent') => vermietet.reduce((n, x) => n + (x.mv?.[f] ?? 0), 0);
  const maengel = bekannteMaengel(o);
  return (
    <section
      aria-labelledby="protokoll-titel"
      className="mt-6 mb-6 max-w-2xl border-y border-border-control py-5"
    >
      <h3 id="protokoll-titel" className="mt-0 mb-1 text-xl">
        Übergabeprotokoll: {objektName(stand, objektId)}
      </h3>
      <p className="mt-0 mb-4 text-muted">
        {objektBeschreibung(stand, objektId)}. Übergeben im {monatLang(o.nlw)}.
      </p>

      {vermietet.length > 0 ? (
        <>
          <table className="w-full border-collapse text-left">
            <caption className="sr-only">Mietverträge, die du übernimmst</caption>
            <thead>
              <tr className="border-b border-border-control">
                <th scope="col" className={`${kopf} pr-4`}>
                  Übernommener Mietvertrag
                </th>
                <th scope="col" className={`${kopf} pr-4 text-right`}>
                  Kaltmiete
                </th>
                <th scope="col" className={`${kopf} text-right`}>
                  Kaution
                </th>
              </tr>
            </thead>
            <tbody>
              {vermietet.map(({ e, mv }) =>
                mv ? (
                  <tr key={e.id} className="border-b border-border-decor align-top">
                    <th scope="row" className="py-2 pr-4 font-normal">
                      {einheitKurz(e.id)}
                      <span className="block text-sm text-muted">vermietet seit {monatLang(mv.beginn)}</span>
                    </th>
                    <td className={`${zahl} pr-4`}>{euro(mv.kaltmieteCent, true)}</td>
                    <td className={zahl}>{euro(mv.kautionCent, true)}</td>
                  </tr>
                ) : null,
              )}
              {vermietet.length > 1 ? (
                <tr className="font-medium">
                  <th scope="row" className="py-2 pr-4 font-medium">
                    Zusammen
                  </th>
                  <td className={`${zahl} pr-4`}>{euro(summe('kaltmieteCent'), true)}</td>
                  <td className={zahl}>{euro(summe('kautionCent'), true)}</td>
                </tr>
              ) : null}
            </tbody>
          </table>
          <p className="mt-2 mb-0 text-sm text-muted">
            Die Verträge laufen mit dir weiter. Die Kaution liegt getrennt von deinem Geld und steht dem
            Mieter zu, wenn er auszieht und nichts offen ist.
          </p>
        </>
      ) : null}

      {leer.length > 0 ? (
        <p className="mt-4 mb-0">
          {vermietet.length === 0 && leer.length === 1
            ? 'Die Wohnung ist leer.'
            : `Leer übergeben: ${leer.map((x) => einheitKurz(x.e.id)).join(', ')}.`}{' '}
          Vermieten kannst du, sobald sie hergerichtet {leer.length === 1 ? 'ist' : 'sind'}.
        </p>
      ) : null}

      <h4 className="mt-5 mb-1 text-base font-medium">Bekannte Mängel</h4>
      {maengel.length === 0 ? (
        <p className="m-0">Keine. Was niemand gefunden hat, steht hier nicht.</p>
      ) : (
        <ul className="m-0 list-none p-0">
          {maengel.map((m) => (
            <li
              key={`${m.code}-${m.bauteil ?? ''}`}
              className="flex justify-between gap-4 border-b border-border-decor py-2"
            >
              <span>{mangelName(m.code, m.bauteil)}</span>
              <span className="tabular whitespace-nowrap">rund {euro(m.kostenCent, true)}</span>
            </li>
          ))}
        </ul>
      )}

      <p className="mt-5 mb-0">
        <ObjektLink objektId={objektId} className={textLink}>
          Zu deinem Objekt
        </ObjektLink>
      </p>
    </section>
  );
}
