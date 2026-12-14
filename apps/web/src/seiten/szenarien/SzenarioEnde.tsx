import { kernLernziel } from '@immo/content';
import { szenarioPerId } from '@immo/data';
import { lernzielStand, monatAusText } from '@immo/sim-core';
import { formatProzentAusBp, formatZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { Check, Minus } from 'lucide-react';
import { useState } from 'react';
import { knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { monatKurz } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { begruendungText } from '../lernpfad/KapitelEnde.tsx';
import { auswertungAmEnde, marktVerlauf, type MarktVerlauf as Verlauf } from './ansicht.ts';
import { MarktVerlauf } from './MarktVerlauf.tsx';

const LEHRE_ART: Record<string, string> = {
  DATEN: 'aus den Datenreihen',
  FALLSTUDIE: 'aus der Fallstudie',
  DATEN_UND_FALLSTUDIE: 'aus Datenreihen und Fallstudie',
};

function VerlaufTabelle({ v }: { v: Verlauf }) {
  // Quartalsweise, damit die Tabelle lesbar bleibt; der letzte sichtbare Monat steht immer drin.
  const zeilen = v.zins.filter((_p, i) => i % 3 === 0 || i === v.zins.length - 1);
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse text-sm">
        <caption className="sr-only">Bauzins und Häuserpreisindex je Quartal</caption>
        <thead>
          <tr className="border-b border-border-decor text-left">
            <th scope="col" className="py-1 pr-4 font-medium">
              Monat
            </th>
            <th scope="col" className="py-1 pr-4 text-right font-medium">
              Bauzins
            </th>
            <th scope="col" className="py-1 pr-4 text-right font-medium">
              Häuserpreise (Start = 100)
            </th>
            <th scope="col" className="py-1 font-medium">
              Deine Entscheidung
            </th>
          </tr>
        </thead>
        <tbody>
          {zeilen.map((p, i) => {
            const preis = v.preis.find((q) => q.monat === p.monat)?.wert;
            const naechster = zeilen[i + 1]?.monat ?? p.monat + 1;
            const ent = v.entscheidungen.filter((e) => e.monat >= p.monat && e.monat < naechster);
            return (
              <tr key={p.monat} className="border-b border-border-decor">
                <th scope="row" className="py-1 pr-4 text-left font-normal">
                  {monatKurz(p.monat)}
                </th>
                <td className="tabular py-1 pr-4 text-right">{formatProzentAusBp(p.wert)}</td>
                <td className="tabular py-1 pr-4 text-right">
                  {preis === undefined ? 'noch offen' : formatZahl(preis / 100, 1)}
                </td>
                <td className="py-1">{ent.map((e) => e.text).join(', ')}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Ende eines historischen Szenarios (Z19 T7): Marktverlauf mit deinen Entscheidungen, Lernziele, Lehren mit Quelle. */
export function SzenarioEnde({ szenarioId }: { szenarioId: string }) {
  const sz = szenarioPerId(szenarioId);
  useSeitentitel(sz ? `${sz.titel}: Auswertung` : 'Auswertung');
  const { stand } = useSpiel();
  const [tabelle, setTabelle] = useState(false);
  const reihen = weltDerApp().marktreihen;
  const laeuftHier = Boolean(sz && stand?.meta.szenario?.id === sz.id);

  if (!sz || !stand || !laeuftHier || !reihen) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">{sz ? `${sz.titel}: Auswertung` : 'Auswertung'}</h1>
        <p className="text-muted">
          Die Auswertung zeigt den Verlauf deines Spiels in diesem Szenario. Gerade läuft kein Spiel dazu.
        </p>
        {sz ? (
          <Link to="/szenarien/$id" params={{ id: sz.id }} className={textLink}>
            Zum Szenario
          </Link>
        ) : (
          <Link to="/szenarien" className={textLink}>
            Zu den historischen Szenarien
          </Link>
        )}
      </div>
    );
  }

  const v = marktVerlauf(stand, sz, reihen);
  const a = auswertungAmEnde(stand, sz);
  const ziele = a ? lernzielStand(stand, a.lernziele.map(kernLernziel)) : [];
  const von = monatAusText(sz.start);
  const ende = monatAusText(sz.ende);

  return (
    <div className="max-w-3xl">
      <nav aria-label="Brotkrume" className="text-sm">
        <Link
          to="/szenarien/$id"
          params={{ id: sz.id }}
          className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
        >
          {sz.titel}
        </Link>
      </nav>
      <h1 className="mt-2 mb-1 text-3xl">{v.vollstaendig ? 'Auswertung' : 'Bisheriger Verlauf'}</h1>
      <p className="mt-0 max-w-prose text-muted">
        {v.vollstaendig
          ? `Der ganze Zeitraum bis ${monatKurz(ende)} mit deinen Entscheidungen.`
          : `Verlauf bis ${monatKurz(v.bis)}. Was danach kommt, siehst du erst, wenn du dort bist.`}
      </p>

      <section aria-labelledby="verlauf" className="mt-6 border-t border-border-decor pt-3">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="verlauf" className="mt-0 mb-2 text-xl">
            Markt und deine Entscheidungen
          </h2>
          <button
            type="button"
            className={knopfUmriss}
            aria-pressed={tabelle}
            onClick={() => setTabelle(!tabelle)}
          >
            {tabelle ? 'Als Diagramm zeigen' : 'Als Tabelle zeigen'}
          </button>
        </div>
        {tabelle ? <VerlaufTabelle v={v} /> : <MarktVerlauf verlauf={v} von={von} ende={ende} />}
        <p className="mt-2 mb-0 text-sm text-muted">
          Quelle: Deutsche Bundesbank (Hypothekarkredite an private Haushalte, über 10 Jahre fest) und
          Destatis Häuserpreisindex für bestehende Wohnimmobilien.
        </p>
      </section>

      {a ? (
        <>
          <section aria-labelledby="ziele" className="mt-6 border-t border-border-decor pt-3">
            <h2 id="ziele" className="mt-0 mb-2 text-xl">
              Deine Lernziele
            </h2>
            <ul className="m-0 list-none p-0">
              {ziele.map((z) => {
                const titel = a.lernziele.find((l) => l.id === z.id)?.titel ?? z.id;
                return (
                  <li key={z.id} className="flex gap-3 border-b border-border-decor py-2">
                    {z.erreicht ? (
                      <Check aria-hidden size={20} className="mt-0.5 shrink-0 text-positive" />
                    ) : (
                      <Minus aria-hidden size={20} className="mt-0.5 shrink-0 text-muted" />
                    )}
                    <div>
                      <p className="m-0 font-medium">
                        {titel}: {z.erreicht ? 'erreicht' : 'nicht erreicht'}
                      </p>
                      <p className="mt-0.5 mb-0 text-muted">{begruendungText(z)}</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>

          <section aria-labelledby="lehren" className="mt-6 border-t border-border-decor pt-3">
            <h2 id="lehren" className="mt-0 mb-1 text-xl">
              Was dieser Zeitraum zeigt
            </h2>
            <p className="mt-0 max-w-prose text-muted">
              Muster aus den Daten und aus der Rückschau von Praktikern. Keine Empfehlung für heute.
            </p>
            {a.lehren.map((l) => (
              <article key={l.titel} className="border-b border-border-decor py-3">
                <h3 className="m-0 text-lg">{l.titel}</h3>
                <p className="mt-1 mb-1 max-w-prose">{l.text}</p>
                <p className="m-0 text-sm text-muted">
                  Belegt {LEHRE_ART[l.art]}: {l.quellen.join('; ')}
                </p>
              </article>
            ))}
          </section>

          {a.debriefFragen.length > 0 ? (
            <section aria-labelledby="fragen" className="mt-6 border-t border-border-decor pt-3">
              <h2 id="fragen" className="mt-0 mb-2 text-xl">
                Zum Nachdenken
              </h2>
              <ul className="m-0 max-w-prose list-disc pl-5">
                {a.debriefFragen.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </section>
          ) : null}
        </>
      ) : (
        <p className="mt-6">
          <Link to="/spiel/$spielId/cockpit" params={{ spielId: SPIEL_ID }} className={textLink}>
            Weiterspielen
          </Link>
        </p>
      )}
    </div>
  );
}
