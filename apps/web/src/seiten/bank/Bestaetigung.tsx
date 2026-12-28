import { CircleAlert } from 'lucide-react';
import type { ReactNode } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { euro, monatLang } from '../../spiel/texte.ts';
import type { Brief } from './gespraechAnsicht.ts';

/**
 * Finanzierungsbestätigung als Brief der Bank (Z24): ein Blatt mit Absender, Datum und Rechnung. Der Kaufpreis steht als Summe unter
 * dem Strich, weil er aus Darlehen, Eigenkapital und Nebenkosten entsteht. Ein überholter Brief bleibt lesbar und sagt zuerst, warum.
 */
export function Bestaetigung({
  brief,
  onErklaeren,
  onZiel,
}: {
  brief: Brief;
  onErklaeren: () => void;
  onZiel: () => void;
}) {
  const { inhalt } = brief;
  return (
    <article
      aria-label={`Brief der ${brief.bank}`}
      className="rounded-blatt border border-border-control bg-raised px-5 py-5 shadow-kante mittel:px-8 mittel:py-7"
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-6 border-b border-border-decor pb-3">
        <p className="m-0 font-display text-lg font-semibold">{brief.bank}</p>
        <p className="m-0 text-sm text-muted">{monatLang(brief.monat)}</p>
      </header>

      {brief.ungueltig ? (
        <p className="mt-4 mb-0 flex items-start gap-2 font-medium">
          <CircleAlert aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-warning" />
          <span>{brief.ungueltig}</span>
        </p>
      ) : null}

      <h3 className="mt-5 mb-2 text-xl">
        {inhalt.typ === 'BESTAETIGT' ? 'Finanzierungsbestätigung' : 'Zu deiner Anfrage'}
      </h3>
      {inhalt.typ === 'BESTAETIGT' ? (
        <>
          <p className="mt-0 mb-4 max-w-prose">
            Wir haben dein Einkommen, dein Eigenkapital und deinen Bestand geprüft. So viel würden wir dir
            heute finanzieren:
          </p>
          <dl className="m-0">
            <Posten titel="Darlehen, höchstens">{euro(inhalt.darlehenCent, true)}</Posten>
            <Posten titel="Dein Eigenkapital">{euro(inhalt.ekCent, true)}</Posten>
            <Posten titel={<Begriff id="kaufnebenkosten">Kaufnebenkosten</Begriff>}>
              {euro(-inhalt.knkCent, true)}
            </Posten>
            <div className="flex flex-wrap items-baseline gap-x-4 border-t border-fg border-b-3 border-b-fg [border-bottom-style:double] py-2">
              <dt className="flex-1 font-semibold">Kaufpreis bis</dt>
              <dd className="tabular m-0 ml-auto font-display text-3xl font-semibold whitespace-nowrap">
                {euro(inhalt.kaufpreisCent, true)}
              </dd>
            </div>
          </dl>
          <p className="mt-2 mb-0">
            <button
              type="button"
              aria-haspopup="dialog"
              className={`${textLinkZiel} text-sm`}
              onClick={onErklaeren}
            >
              Wie wurde das berechnet?
            </button>
          </p>
          <p className="mt-4 mb-0 max-w-prose">{inhalt.grenze}</p>
          <p className="mt-3 mb-0 max-w-prose">
            Das prüfen wir noch: das Objekt, den Beleihungswert und die Unterlagen. Dieser Brief ist deshalb
            keine Zusage.
          </p>
          <p className="mt-3 mb-0 font-medium">Gültig bis Ende {monatLang(brief.gueltigBis)}</p>
        </>
      ) : (
        <>
          <p className="mt-0 mb-3 max-w-prose">
            Eine Finanzierung können wir dir heute nicht bestätigen. Der Grund:
          </p>
          <ul className="m-0 max-w-prose list-disc space-y-2 pl-5">
            {inhalt.gruende.map((g) => (
              <li key={g}>{g}</li>
            ))}
          </ul>
          <p className="mt-4 mb-0">
            <button type="button" className={textLinkZiel} onClick={onZiel}>
              Fragen, was sich ändern müsste
            </button>
          </p>
        </>
      )}
    </article>
  );
}

function Posten({ titel, children }: { titel: ReactNode; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-x-4 py-1.5">
      <dt>{titel}</dt>
      <dd className="tabular m-0 whitespace-nowrap">{children}</dd>
    </div>
  );
}
