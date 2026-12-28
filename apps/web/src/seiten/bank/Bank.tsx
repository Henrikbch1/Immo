import type { Spielstand, Welt } from '@immo/sim-core';
import { formatProzentAusBp } from '@immo/ui';
import { Link, useNavigate } from '@tanstack/react-router';
import { Check, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { euro } from '../../spiel/texte.ts';
import { useNamen } from '../../spiel/useNamen.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { formatWert, ZEITBEZUG } from '../../texte/kennzahlen.ts';
import { OhneSpiel } from '../cockpit/OhneSpiel.tsx';
import { AngebotLink } from '../markt/AngebotsListe.tsx';
import { type BankAnsicht, bankAnsicht } from './ansicht.ts';
import { Gespraech } from './Gespraech.tsx';
import type { BankSuche, Thema } from './suche.ts';

/** S-29 Bank: Bankgespräch mit Finanzierungsbestätigung, darunter Kreditrahmen, Haushaltsrechnung, Beleihung und Portfoliobetrachtung. */
export function Bank({ suche = {} }: { suche?: BankSuche }) {
  const { stand, ladezustand } = useSpiel();
  const welt = useMemo(() => weltDerApp(), []);
  const a = useMemo(() => (stand ? bankAnsicht(stand, welt) : null), [stand, welt]);
  if (!stand || !a) return <OhneSpiel titel="Bank" laedt={ladezustand === 'laedt'} />;
  return <BankMitAnsicht a={a} stand={stand} welt={welt} thema={suche.thema ?? 'betrag'} />;
}

function BankMitAnsicht({
  a,
  stand,
  welt,
  thema,
}: {
  a: BankAnsicht;
  stand: Spielstand;
  welt: Welt;
  thema: Thema;
}) {
  const namen = useNamen();
  const navigate = useNavigate();
  const [offen, setOffen] = useState<string | null>(null);
  return (
    <div className="max-w-5xl">
      <h1 className="mt-0 mb-1 text-3xl">Bank</h1>
      <p className="mt-0 mb-6 max-w-prose text-muted">
        Sprich mit der Bank, bevor du suchst. Darunter steht, wie sie deinen Haushalt und deinen Bestand
        rechnet. Hast du ein Objekt gefunden, geht es unter{' '}
        <Link
          to="/spiel/$spielId/finanzen/anfrage"
          params={{ spielId: SPIEL_ID }}
          className="text-primary underline"
        >
          Finanzierung anfragen
        </Link>{' '}
        weiter.
      </p>

      <Gespraech
        stand={stand}
        welt={welt}
        thema={thema}
        onThema={(t) => {
          void navigate({
            to: '/spiel/$spielId/bank',
            params: { spielId: SPIEL_ID },
            search: t === 'betrag' ? {} : { thema: t },
            replace: true,
            resetScroll: false,
          });
        }}
      />

      <section aria-labelledby="rahmen-titel">
        <h2 id="rahmen-titel" className="mt-0 mb-2 text-xl">
          <Begriff id="kreditrahmen">Kreditrahmen</Begriff> je Bank
        </h2>
        <ul className="m-0 list-none space-y-4 p-0">
          {a.banken.map((b) => (
            <li key={b.bankId} className="border-t border-border-decor pt-3">
              <p className="m-0 font-medium">{b.name}</p>
              <div
                role="img"
                aria-label={`${b.name}: ${b.satz}`}
                className="mt-2 flex h-4 overflow-hidden rounded-bedien border border-border-control"
              >
                <div className="bg-primary" style={{ width: `${b.genutztBp / 100}%` }} />
                <div className="flex-1 bg-surface" />
              </div>
              <dl className="m-0 mt-2 grid grid-cols-2 gap-x-6 text-sm sm:grid-cols-3">
                <div>
                  <dt className="text-muted">Genutzt</dt>
                  <dd className="tabular m-0">{euro(b.rahmen.genutztCent, true)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Rahmen frei</dt>
                  <dd className="tabular m-0">{euro(b.rahmen.freiCent, true)}</dd>
                </div>
                <div>
                  <dt className="text-muted">Rahmen gesamt</dt>
                  <dd className="tabular m-0">{euro(b.rahmen.rahmenCent, true)}</dd>
                </div>
              </dl>
              <p className="mt-1 mb-0 text-sm">
                {b.satz}{' '}
                <button
                  type="button"
                  aria-haspopup="dialog"
                  aria-label={`Wie wurde der Rahmen der ${b.name} berechnet?`}
                  className={`${textLinkZiel} text-sm`}
                  onClick={() => setOffen('bank.kreditrahmen')}
                >
                  Wie wurde das berechnet?
                </button>
              </p>
            </li>
          ))}
        </ul>
        {a.hebel ? (
          <div className="mt-4 max-w-prose rounded-blatt border border-border-control p-4">
            <p className="m-0 font-medium">Wenn der Rahmen ausgeschöpft ist, gibt es zwei Hebel</p>
            <ul className="mt-2 mb-0 space-y-2 pl-5">
              {a.hebel.map((h) => (
                <li key={h}>{h}</li>
              ))}
            </ul>
          </div>
        ) : null}
      </section>

      {a.haushalt.length > 0 ? (
        <section aria-labelledby="haushalt-titel" className="mt-8">
          <h2 id="haushalt-titel" className="mt-0 mb-2 text-xl">
            Haushaltsrechnung nach Bankansatz
          </h2>
          <dl className="m-0 max-w-2xl border-t border-border-decor">
            {a.haushalt.map((z) => (
              <div
                key={z.zeile}
                className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-border-decor py-2"
              >
                <dt>{z.zeile}</dt>
                <dd className="m-0">
                  <button
                    type="button"
                    aria-haspopup="dialog"
                    aria-label={`${z.zeile}: ${formatWert(z.kennzahl.wert, z.kennzahl.einheit)} ${ZEITBEZUG[z.kennzahl.zeitbezug]}. Wie wurde das berechnet?`}
                    onClick={() => setOffen(z.kennzahl.schluessel)}
                    className="tabular rounded-bedien text-right underline decoration-dotted underline-offset-4 hover:decoration-solid"
                  >
                    {formatWert(z.kennzahl.wert, z.kennzahl.einheit)} {ZEITBEZUG[z.kennzahl.zeitbezug]}
                  </button>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}

      <section aria-labelledby="beleihung-titel" className="mt-8">
        <h2 id="beleihung-titel" className="mt-0 mb-2 text-xl">
          Beleihung je Objekt
        </h2>
        {a.beleihung.length === 0 ? (
          <p className="text-muted">
            Noch kein beliehenes Objekt. Sobald ein Darlehen ausgezahlt ist, steht hier die Beleihung mit der
            Schwelle der Banken.
          </p>
        ) : (
          <ul className="m-0 list-none space-y-3 p-0">
            {a.beleihung.map((o) => (
              <li key={o.objektId} className="max-w-2xl">
                <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                  <ObjektLink objektId={o.objektId} reiter="finanzierung" className={textLinkZiel}>
                    {namen.objekt(o.objektId)}
                  </ObjektLink>
                  <span className="tabular">
                    {formatProzentAusBp(o.beleihungBp, 1)} beliehen, {o.unter ? 'unter' : 'über'} der Schwelle
                    von {formatProzentAusBp(o.schwelleBp, 1)}
                  </span>
                </div>
                <div
                  role="img"
                  aria-label={`Beleihung ${formatProzentAusBp(o.beleihungBp, 1)} bei einer Schwelle von ${formatProzentAusBp(o.schwelleBp, 1)}`}
                  className="relative mt-1 h-3 rounded-bedien border border-border-control bg-surface"
                >
                  <div
                    className="h-full bg-primary"
                    style={{ width: `${Math.min(100, o.beleihungBp / 100)}%` }}
                  />
                  <div
                    className="absolute inset-y-[-4px] w-0.5 bg-fg"
                    style={{ left: `${Math.min(100, o.schwelleBp / 100)}%` }}
                  />
                </div>
                <p className="mt-1 mb-0 text-sm text-muted">
                  Restschuld {euro(o.restschuldCent, true)} bei einem Marktwert von{' '}
                  {euro(o.marktwertCent, true)}. Der senkrechte Strich markiert die Schwelle.
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="portfolio-titel" className="mt-8">
        <h2 id="portfolio-titel" className="mt-0 mb-1 text-xl">
          Portfoliobetrachtung
        </h2>
        {a.kriterien ? (
          <>
            <p className="mt-0 mb-2 max-w-prose text-muted">
              Reicht dein Haushalt allein für einen neuen Kauf nicht, schaut die Bank auf den{' '}
              <Begriff id="portfoliobetrachtung">ganzen Bestand</Begriff>.
              {a.portfolioTraegt
                ? ' Heute trägt dein Bestand einen weiteren Kauf.'
                : ' Heute trägt dein Bestand einen weiteren Kauf nicht, mindestens eine Bedingung ist offen.'}
            </p>
            <ul className="m-0 max-w-2xl list-none p-0">
              {a.kriterien.map((k) => (
                <li key={k.id} className="flex items-start gap-2 border-b border-border-decor py-2">
                  {k.erfuellt ? (
                    <Check aria-hidden size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-success" />
                  ) : (
                    <X aria-hidden size={18} strokeWidth={2} className="mt-0.5 shrink-0 text-critical" />
                  )}
                  <span>
                    <span className="font-medium">{k.titel}:</span> {k.erfuellt ? 'erfüllt' : 'nicht erfüllt'}
                    . {k.text}
                  </span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-muted">
            Ohne Bestand gibt es nichts zu betrachten. Mit dem ersten Objekt zeigt dir die Bank hier, ob dein
            Bestand weitere Käufe trägt.
          </p>
        )}
      </section>

      <section aria-labelledby="berater-titel" className="mt-8">
        <h2 id="berater-titel" className="mt-0 mb-1 text-xl">
          Deine Bankberater
        </h2>
        <p className="mt-0 mb-2 max-w-prose text-muted">
          Wer dich gut kennt, nennt dir auch ein{' '}
          <Begriff id="off-market-angebot">Angebot ohne Inserat</Begriff>. Auf Kreditrahmen und Prüfung hat
          die Beziehung keinen Einfluss.
        </p>
        <ul className="m-0 max-w-2xl list-none border-b border-border-decor p-0">
          {a.berater.map((k) => (
            <li key={k.id} className="border-t border-border-decor py-3">
              <p className="m-0 flex flex-wrap items-baseline justify-between gap-x-4">
                <span>
                  <span className="font-medium">{k.name}</span>, {k.bank}
                </span>
                <span className="tabular">{k.stand}</span>
              </p>
              <p className="mt-1 mb-0 text-sm text-muted">{k.heute}</p>
              {k.hinweise.map((h) => (
                <p key={h.angebotId} className="mt-1 mb-0 text-sm">
                  Aktueller Hinweis:{' '}
                  <AngebotLink angebotId={h.angebotId} className={textLinkZiel}>
                    {h.text}
                  </AngebotLink>
                </p>
              ))}
            </li>
          ))}
        </ul>
        <p className="mt-3 mb-0">
          <Link to="/spiel/$spielId/kontakte" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
            Kontakte treffen
          </Link>
        </p>
      </section>
      <ErklaerKarte kennzahlen={a.erklaerung} start={offen} onClose={() => setOffen(null)} />
    </div>
  );
}
