import { lebenshaltungCent, nettoNachLageCent, pw, type Spielstand } from '@immo/sim-core';
import { formatEuro, formatZahl } from '@immo/ui';
import { ArrowDown, ArrowUp, Equal } from 'lucide-react';
import { KontoZeile } from '../../komponenten/KontoZeile.tsx';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import {
  letzterMonat,
  type MonatsAufteilung,
  type MonatsBereich,
  monatsAufteilung,
  reserveMonate,
} from '../../spiel/auswertung.ts';
import { euro, euroMitVorzeichen, monatLang } from '../../spiel/texte.ts';

const NBSP = ' ';

/** Konto als Kontoauszug-Zeilen: Stand, Überschuss im letzten Monat, Reserve. */
export function Konto({ stand, onErklaeren }: { stand: Spielstand; onErklaeren: () => void }) {
  const giro = stand.konten.giroCent;
  const { abschluss, veraenderungCent } = letzterMonat(stand);
  const aufteilung = abschluss ? monatsAufteilung(stand, abschluss.monat) : null;
  const reserve = reserveMonate(stand);
  const kosten = lebenshaltungCent(stand);

  return (
    <section aria-labelledby="konto-titel">
      <h2 id="konto-titel" className="m-0 mb-1 text-xl">
        Konto
      </h2>
      <dl className="m-0 border-t border-border-decor">
        <KontoZeile
          titel="Kontostand"
          wert={euro(giro)}
          betont
          kritisch={giro < 0}
          zusatz={
            <>
              {abschluss
                ? `Nach dem Monatsabschluss ${monatLang(abschluss.monat)}. `
                : 'Dein Startkapital, noch kein Monat abgeschlossen. '}
              <button
                type="button"
                aria-haspopup="dialog"
                onClick={onErklaeren}
                className={`${textLinkZiel} rounded-bedien`}
              >
                Wie wurde das berechnet?
              </button>
            </>
          }
        />
        {abschluss ? (
          <KontoZeile
            titel="Überschuss im letzten Monat"
            wert={euroMitVorzeichen(abschluss.saldoCent)}
            kritisch={abschluss.saldoCent < 0}
            zusatz={
              <>
                {monatLang(abschluss.monat)}: {formatEuro(abschluss.einnahmenCent)}{' '}
                {aufteilung?.nurHaushalt ? 'Gehalt' : 'Einnahmen'} minus {formatEuro(abschluss.ausgabenCent)}{' '}
                {aufteilung?.nurHaushalt ? 'Lebenshaltung' : 'Ausgaben'}.
                {aufteilung && !aufteilung.nurHaushalt ? <Aufteilung a={aufteilung} /> : null}
                <Veraenderung cent={veraenderungCent} />
              </>
            }
          />
        ) : (
          <KontoZeile
            titel="Überschuss im letzten Monat"
            wert="Noch kein Monat abgeschlossen"
            wertKlein
            zusatz={`Nach „Weiter“ steht hier, was im ${monatLang(stand.uhr.monat)} übrig bleibt: ${formatEuro(nettoNachLageCent(stand, stand.uhr.monat))} Gehalt minus ${formatEuro(kosten)} Lebenshaltung${Object.keys(stand.objekte).length > 0 ? ', dazu Miete und Kosten deiner Wohnung' : ''}.`}
          />
        )}
        <KontoZeile
          titel="Reserve"
          wert={reserve === null || giro <= 0 ? 'Keine Reserve' : `${formatZahl(reserve, 1)}${NBSP}Monate`}
          wertKlein={reserve === null || giro <= 0}
          kritisch={reserve !== null && reserve < pw('spieler.reserve.monate')}
          zusatz={
            <>
              So lange reicht dein Kontostand für die Lebenshaltung: {euro(Math.max(0, giro))} geteilt durch{' '}
              {formatEuro(kosten)} im Monat
              {stand.spieler.lebenshaltungGeschaetzt ? (
                <>
                  {' '}
                  (<span className="italic">geschätzt</span>)
                </>
              ) : null}
              .
            </>
          }
        />
      </dl>
    </section>
  );
}

const BEREICH_TEXT: Readonly<Record<MonatsBereich, string>> = {
  HAUSHALT: 'Haushalt: Gehalt und Lebenshaltung',
  OBJEKTE: 'Objekte: Mieten, Kosten und Raten',
  EINMALIG: 'Einmaliges: Kauf, Darlehen, Steuern',
};

/** Woher der Überschuss kommt: eine Zeile je Bereich, die Beträge ergeben zusammen den Überschuss. */
function Aufteilung({ a }: { a: MonatsAufteilung }) {
  return (
    <ul className="m-0 my-1.5 list-none p-0">
      {a.bereiche.map((b) => (
        <li key={b.bereich} className="flex items-baseline justify-between gap-4 py-0.5">
          <span>{BEREICH_TEXT[b.bereich]}</span>
          <span className={`tabular whitespace-nowrap ${b.saldoCent < 0 ? 'text-critical' : 'text-fg'}`}>
            {euroMitVorzeichen(b.saldoCent)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/** Veränderung ggü. Vormonat mit Vorzeichen, Pfeil und Text (AK-S06-5). */
function Veraenderung({ cent }: { cent: number | null }) {
  if (cent === null) return <span className="mt-0.5 block">Noch kein Vormonat zum Vergleich.</span>;
  const Icon = cent > 0 ? ArrowUp : cent < 0 ? ArrowDown : Equal;
  return (
    <span className="mt-0.5 flex items-baseline gap-1">
      <Icon aria-hidden size={14} strokeWidth={2} className="self-center" />
      {cent === 0 ? 'gleich wie im Vormonat' : `${euroMitVorzeichen(cent)} ggü. Vormonat`}
    </span>
  );
}
