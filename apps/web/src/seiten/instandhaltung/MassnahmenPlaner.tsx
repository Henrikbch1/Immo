import type { BauteilTyp, BefehlDaten, MassnahmeUmfang } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { Check, Circle, CircleDot } from 'lucide-react';
import { useId, useState } from 'react';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { anzahlMonate, euro } from '../../spiel/texte.ts';
import { Fristen } from '../steuern/Fristen.tsx';
import type { InstandhaltungAnsicht, ProjektAnsicht } from './ansicht.ts';
import { FehlerZeile, useBefehlMitFehler } from './befehlMitFehler.tsx';
import { BAUTEIL_NAME, UMFANG_ERKLAERUNG, UMFANG_NAME } from './texte.ts';

/**
 * Maßnahmen-Planer (S-24): planen, drei Angebote einholen, mit Wirtschaftlichkeit beauftragen, den Bau als Tracker
 * verfolgen und nach der Abnahme die Umlage nach § 559 erklären. Jede Aktion läuft über Befehle des Kerns und lässt
 * sich bis „Weiter“ zurücknehmen.
 */
export function MassnahmenPlaner({
  a,
  onFertig,
}: {
  a: InstandhaltungAnsicht;
  onFertig: (t: string) => void;
}) {
  const { los, fehler } = useBefehlMitFehler(onFertig);
  const planbar = a.bauteile.filter((b) => b.planbar);
  const ausgefallen = a.bauteile.filter((b) => b.notreparatur);
  return (
    <section aria-labelledby="massnahmen-titel" className="mt-10">
      <h2 id="massnahmen-titel" className="mt-0 mb-1 text-xl">
        Maßnahmen
      </h2>
      <FehlerZeile fehler={fehler} />

      {ausgefallen.map((b) => (
        <div key={b.typ} className="mb-4 max-w-prose border-l-2 border-critical pl-4">
          <p className="m-0 font-medium">{b.name} ist ausgefallen</p>
          <p className="mt-1 mb-2 text-sm text-muted">
            Eine Notreparatur kostet einen Teil des Austauschs und verkürzt die Restlebensdauer. Ein Tausch
            lässt sich als Maßnahme unten planen. Bis dahin mindert dein Mieter die Miete.
          </p>
          <button
            type="button"
            className={knopfUmriss}
            onClick={() =>
              los(
                { typ: 'bauteilNotreparatur', objektId: a.objektId, bauteil: b.typ },
                `${b.name} notdürftig repariert.`,
              )
            }
          >
            {b.name} notdürftig reparieren
          </button>
        </div>
      ))}

      {planbar.length > 0 ? (
        <Planen a={a} planbar={planbar.map((b) => b.typ)} los={los} />
      ) : (
        <p className="m-0 max-w-prose text-muted">
          Alle Bauteile in deiner Wohnung haben schon eine Maßnahme. Das Gemeinschaftseigentum beschließt die
          Eigentümerversammlung.
        </p>
      )}

      {a.projekte.map((p) => (
        <Projekt key={p.id} p={p} los={los} />
      ))}

      {a.grenze ? (
        <div className="mt-8 max-w-prose">
          <p className="m-0 font-medium">Steuerliche Einordnung</p>
          <p className="mt-1 mb-1 text-muted">
            Arbeiten in den ersten drei Jahren nach dem Kauf zählen zusammen. Übersteigen sie 15 Prozent der
            Gebäudekosten, sind sie Herstellungskosten und wirken über die Abschreibung statt sofort.
          </p>
          <Fristen fenster={[a.grenze]} />
          <p className="mt-2 mb-0">
            <Link
              to="/spiel/$spielId/steuern"
              params={{ spielId: SPIEL_ID }}
              search={{ objekt: a.objektId } as never}
              className={textLinkZiel}
            >
              Alle Steuern dieses Objekts
            </Link>
          </p>
        </div>
      ) : null}
    </section>
  );
}

function Planen({
  a,
  planbar,
  los,
}: {
  a: InstandhaltungAnsicht;
  planbar: BauteilTyp[];
  los: (d: BefehlDaten, ok: string) => void;
}) {
  const [bauteil, setBauteil] = useState<BauteilTyp>(planbar[0] as BauteilTyp);
  const [umfang, setUmfang] = useState<MassnahmeUmfang>('INSTANDSETZUNG');
  const gruppe = useId();
  const wahl = planbar.includes(bauteil) ? bauteil : (planbar[0] as BauteilTyp);
  return (
    <form
      className="mb-6 max-w-prose"
      onSubmit={(e) => {
        e.preventDefault();
        los(
          { typ: 'massnahmePlanen', objektId: a.objektId, bauteil: wahl, umfang },
          `${BAUTEIL_NAME[wahl]}: ${UMFANG_NAME[umfang]} geplant.`,
        );
      }}
    >
      <h3 className="mt-0 mb-2 text-lg">Neue Maßnahme planen</h3>
      <label htmlFor={`${gruppe}-bauteil`} className="block font-medium">
        Bauteil
      </label>
      <select
        id={`${gruppe}-bauteil`}
        value={wahl}
        onChange={(e) => setBauteil(e.target.value as BauteilTyp)}
        className="mt-1 mb-3 min-h-11 rounded-bedien border border-border-control bg-raised px-3"
      >
        {planbar.map((t) => (
          <option key={t} value={t}>
            {BAUTEIL_NAME[t]}
          </option>
        ))}
      </select>
      <fieldset className="m-0 mb-3 border-0 p-0">
        <legend className="p-0 font-medium">Umfang</legend>
        {(['INSTANDSETZUNG', 'MODERNISIERUNG'] as const).map((u) => (
          <label key={u} className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
            <input
              type="radio"
              name={`${gruppe}-umfang`}
              checked={umfang === u}
              onChange={() => setUmfang(u)}
              className="mt-1.5 size-4"
            />
            <span>
              {UMFANG_NAME[u]}
              <span className="block text-sm text-muted">{UMFANG_ERKLAERUNG[u]}</span>
            </span>
          </label>
        ))}
      </fieldset>
      <button type="submit" className={knopfPrimaer}>
        {BAUTEIL_NAME[wahl]}: {UMFANG_NAME[umfang]} planen
      </button>
    </form>
  );
}

function Projekt({ p, los }: { p: ProjektAnsicht; los: (d: BefehlDaten, ok: string) => void }) {
  return (
    <article aria-labelledby={`p-${p.id}`} className="mt-8 max-w-3xl border-t border-border-decor pt-4">
      <h3 id={`p-${p.id}`} className="mt-0 mb-2 text-lg">
        {p.titel}
      </h3>
      <Tracker p={p} />
      {p.status === 'BAU' ? (
        <div
          role="img"
          aria-label={`Baufortschritt ${formatProzentAusBp(p.baufortschrittBp, 0)}`}
          className="mt-3 h-2 w-full max-w-md overflow-hidden rounded-bedien bg-surface"
        >
          <div
            className="h-full bg-primary"
            style={{ width: `${Math.min(100, p.baufortschrittBp / 100)}%` }}
          />
        </div>
      ) : null}
      {p.restText ? <p className="mt-2 mb-0">{p.restText}</p> : null}
      {p.kostenText ? <p className="mt-2 mb-0">{p.kostenText}</p> : null}
      {p.nachlassText ? <p className="mt-2 mb-0 max-w-prose">{p.nachlassText}</p> : null}
      {p.mieterHinweis ? <p className="mt-2 mb-0 max-w-prose">{p.mieterHinweis}</p> : null}

      {p.status === 'GEPLANT' ? (
        <div className="mt-3">
          <button
            type="button"
            className={knopfPrimaer}
            onClick={() => los({ typ: 'angeboteEinholen', projektId: p.id }, 'Drei Angebote liegen vor.')}
          >
            Drei Angebote einholen
          </button>
        </div>
      ) : null}

      {p.angebote.length > 0 ? (
        <ul className="m-0 mt-3 grid list-none gap-4 p-0">
          {p.angebote.map((o) => (
            <li key={o.nr} className="border-t border-border-decor pt-3">
              <p className="m-0 font-medium">
                Angebot {o.nr}, {o.qualitaetText}: {euro(o.kostenCent, true)}, etwa{' '}
                {anzahlMonate(o.dauerMonate)}
              </p>
              <dl className="m-0 mt-1 grid max-w-xl grid-cols-[max-content_1fr] gap-x-6 gap-y-0.5 text-sm">
                {o.foerderungCent > 0 ? (
                  <>
                    <dt className="text-muted">Förderung</dt>
                    <dd className="tabular m-0">
                      {euro(o.foerderungCent, true)}, du zahlst netto {euro(o.nettoCent, true)}
                    </dd>
                  </>
                ) : null}
                <dt className="text-muted">Mehrmiete</dt>
                <dd className="m-0">
                  {o.umlageMonatCent !== null ? (
                    <>
                      <span className="tabular">
                        bis zu {euro(o.umlageMonatCent, true)} im Monat, {euro(o.umlageMonatCent * 12, true)}{' '}
                        im Jahr
                      </span>
                      . {o.umlageHinweis}
                    </>
                  ) : (
                    o.umlageHinweis
                  )}
                </dd>
                <dt className="text-muted">Wert</dt>
                <dd className="m-0">
                  <span className="tabular">bis zu {euro(o.wertzuwachsCent, true)}</span> mehr Wert der
                  Wohnung, rechnerisch nach der Abnahme
                </dd>
                <dt className="text-muted">Risiko</dt>
                <dd className="m-0">{o.risikoHinweis}</dd>
              </dl>
              <button
                type="button"
                className={`${knopfUmriss} mt-2`}
                onClick={() =>
                  los({ typ: 'beauftragen', projektId: p.id, angebotNr: o.nr }, `Angebot ${o.nr} beauftragt.`)
                }
              >
                Angebot {o.nr} beauftragen: {euro(o.kostenCent, true)}
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {p.status === 'ABGENOMMEN' && p.wertzuwachs !== null && p.wertzuwachs > 0 ? (
        <p className="mt-2 mb-0">Rechnerischer Wertzuwachs: bis zu {euro(p.wertzuwachs, true)}.</p>
      ) : null}
      {p.umlageErklaert ? <p className="mt-2 mb-0">{p.umlageErklaert}</p> : null}
      {p.umlage ? (
        <div className="mt-3 max-w-prose">
          <h4 className="mt-0 mb-1 text-base">Modernisierungsumlage nach § 559 BGB</h4>
          {p.umlage.sperre ? (
            <p className="m-0 text-muted">{p.umlage.sperre}</p>
          ) : (
            <>
              <p className="mt-0 mb-2 text-sm text-muted">{p.umlage.wirksamText}</p>
              <ul className="m-0 grid list-none gap-3 p-0">
                {p.umlage.optionen.map((o) => (
                  <li key={o.verfahren} className="border-t border-border-decor pt-2">
                    <p className="m-0 font-medium">{o.name}</p>
                    {o.erklaerung ? <p className="m-0 text-sm text-muted">{o.erklaerung}</p> : null}
                    {o.zulaessig ? (
                      <>
                        <p className="tabular mt-1 mb-2">
                          Anrechenbar {euro(o.anrechenbarCent, true)}, Erhöhung {euro(o.erhoehungCent, true)}{' '}
                          im Monat
                          {o.gekappt ? ', gekappt' : ''}.
                        </p>
                        <button
                          type="button"
                          className={knopfUmriss}
                          onClick={() =>
                            los(
                              { typ: 'umlageErklaeren', projektId: p.id, verfahren: o.verfahren },
                              `Umlage erklärt: ${euro(o.erhoehungCent, true)} im Monat.`,
                            )
                          }
                        >
                          {o.name} erklären: {euro(o.erhoehungCent, true)} mehr im Monat
                        </button>
                      </>
                    ) : (
                      <p className="mt-1 mb-0">{o.grund ?? 'Das geht im Moment nicht.'}</p>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      ) : null}
    </article>
  );
}

/** Fortschritts-Tracker K-14: geordnete Liste, Status als Text und Symbol, `aria-current="step"` am aktuellen Schritt. */
function Tracker({ p }: { p: ProjektAnsicht }) {
  return (
    <ol className="m-0 flex list-none flex-col gap-1 p-0 mittel:flex-row mittel:flex-wrap mittel:gap-x-6">
      {p.schritte.map((s) => (
        <li
          key={s.status}
          aria-current={s.zustand === 'aktuell' ? 'step' : undefined}
          className={`flex items-center gap-2 ${s.zustand === 'ausstehend' ? 'text-muted' : ''} ${s.zustand === 'aktuell' ? 'font-semibold' : ''}`}
        >
          {s.zustand === 'erledigt' ? (
            <Check aria-hidden size={16} />
          ) : s.zustand === 'aktuell' ? (
            <CircleDot aria-hidden size={16} />
          ) : (
            <Circle aria-hidden size={16} />
          )}
          <span>
            {s.text}
            <span className="sr-only">
              {s.zustand === 'erledigt'
                ? ', erledigt'
                : s.zustand === 'aktuell'
                  ? ', aktueller Schritt'
                  : ', steht aus'}
            </span>
          </span>
        </li>
      ))}
    </ol>
  );
}
