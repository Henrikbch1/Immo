import type { Monatsbericht, Nachricht, Spielstand } from '@immo/sim-core';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { NachrichtLink } from '../../komponenten/NachrichtLink.tsx';
import { einheitName, objektName } from '../../spiel/namen.ts';
import { NACHRICHT_TEXTE } from '../../spiel/texte.ts';
import { routineZeilen, terminText, vorgangTitel } from './ansicht.ts';
import { VORGANG_STATUS_TEXT } from './texte.ts';

const abschnitt = 'mt-0 mb-2 text-lg';

/** Wohnung oder Objekt unter dem Titel: Zwei Meldungen „Miete fehlt“ sind sonst nicht zu unterscheiden. */
function Betrifft({ n, stand }: { n: Nachricht; stand: Spielstand }) {
  const { einheitId, objektId } = n.params;
  const name =
    typeof einheitId === 'string' && Object.hasOwn(stand.einheiten, einheitId)
      ? einheitName(stand, einheitId)
      : typeof objektId === 'string' && Object.hasOwn(stand.objekte, objektId)
        ? objektName(stand, objektId)
        : null;
  return name ? <span className="block text-sm">{name}</span> : null;
}

/** Rechte Spalte des Berichts: Auffälliges zuerst, Routine gebündelt, Vorgänge, Demnächst (03 S-07 Inhalt 4 bis 6). */
export function Ereignisse({ bericht, stand }: { bericht: Monatsbericht; stand: Spielstand }) {
  const routine = routineZeilen(bericht);
  return (
    <div className="grid gap-8">
      <section aria-labelledby="auffaellig-titel">
        <h2 id="auffaellig-titel" className={abschnitt}>
          Auffälliges
        </h2>
        {bericht.auffaellig.length === 0 ? (
          <p className="m-0 text-muted">In diesem Monat ist nichts Auffälliges passiert.</p>
        ) : (
          <ul className="m-0 grid list-none gap-3 p-0">
            {bericht.auffaellig.map((r) => {
              const n = stand.posteingang[r.id];
              return (
                <li key={r.id} className="border-l-3 border-info bg-info-tint py-2 pr-2 pl-3">
                  <NachrichtLink nachrichtId={r.id} className={`font-medium ${textLinkZiel}`}>
                    {n ? NACHRICHT_TEXTE[r.code].titel(n) : 'Nachricht'}
                  </NachrichtLink>
                  {n ? <Betrifft n={n} stand={stand} /> : null}
                  {r.offen ? <span className="block text-sm">Wartet auf deine Entscheidung.</span> : null}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section aria-labelledby="routine-titel">
        <h2 id="routine-titel" className={abschnitt}>
          Routine
        </h2>
        {routine.length === 0 ? (
          <p className="m-0 text-muted">Keine Routinebuchungen in diesem Monat.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {routine.map((z) => (
              <li key={z} className="border-b border-border-decor py-1.5">
                {z}
              </li>
            ))}
          </ul>
        )}
      </section>

      {bericht.vorgaenge.length > 0 ? (
        <section aria-labelledby="vorgaenge-titel">
          <h2 id="vorgaenge-titel" className={abschnitt}>
            Laufende Vorgänge
          </h2>
          <ul className="m-0 list-none p-0">
            {bericht.vorgaenge.map((v) => (
              <li key={`${v.typ}-${v.id}`} className="border-b border-border-decor py-1.5">
                {vorgangTitel(stand, v)}:{' '}
                {VORGANG_STATUS_TEXT[v.status] ?? v.status.toLowerCase().replace(/_/g, ' ')}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section aria-labelledby="demnaechst-titel">
        <h2 id="demnaechst-titel" className={abschnitt}>
          Demnächst
        </h2>
        {bericht.demnaechst.length === 0 ? (
          <p className="m-0 text-muted">In den nächsten drei Monaten steht nichts an.</p>
        ) : (
          <ul className="m-0 list-none p-0">
            {bericht.demnaechst.map((t) => (
              <li key={`${t.code}-${t.id}-${t.monat}`} className="border-b border-border-decor py-1.5">
                {terminText(t)}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
