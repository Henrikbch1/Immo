import { jahrVon, kontoErklaerung, offeneEntscheidungen, pw, type Spielstand } from '@immo/sim-core';
import { formatEuro, formatZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { ArrowDown, ArrowUp, CalendarDays, CircleAlert, Equal } from 'lucide-react';
import { useState } from 'react';
import { ErklaerKarte } from '../komponenten/ErklaerKarte.tsx';
import { Kontoauszug } from '../komponenten/Kontoauszug.tsx';
import { KontoZeile } from '../komponenten/KontoZeile.tsx';
import { knopfPrimaer, textLink } from '../komponenten/knopf.ts';
import { NachrichtLink } from '../komponenten/NachrichtLink.tsx';
import { SPIEL_ID } from '../shell/navigation.ts';
import { useSpiel } from '../spiel/app.ts';
import {
  demnaechst,
  letzterMonat,
  reserveMonate,
  type Termin,
  ungeleseneInfos,
} from '../spiel/auswertung.ts';
import { useAbschlussAnzeige } from '../spiel/postAnzeige.ts';
import {
  BESCHAEFTIGUNG_TEXT,
  euro,
  euroMitVorzeichen,
  HAUSHALT_TEXT,
  monatKurz,
  monatLang,
  NACHRICHT_TEXTE,
  PROFIL_TEXTE,
} from '../spiel/texte.ts';

const NBSP = ' ';

/** Leer- und Ladezustand, gemeinsam für alle Seiten, die ein laufendes Spiel brauchen. */
export function OhneSpiel({ titel, laedt }: { titel: string; laedt: boolean }) {
  return (
    <div className="max-w-2xl">
      <h1 className="mt-0 text-3xl">{titel}</h1>
      {laedt ? (
        <p className="text-muted" aria-busy="true">
          Dein Spielstand wird geladen.
        </p>
      ) : (
        <div className="mt-6 rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Noch kein Spiel</p>
          <p className="mt-1 text-muted">
            Wähle ein Startprofil und beginne im November 2026. Das dauert weniger als eine Minute.
          </p>
          <Link to="/neu" className={knopfPrimaer}>
            Neues Spiel starten
          </Link>
        </div>
      )}
    </div>
  );
}

/** S-06 Cockpit (03 §2, ADR 0012): Konto als Kontoauszug-Zeilen, Zu entscheiden, Demnächst, letzte Buchungen. */
export function Cockpit() {
  const { stand, ladezustand } = useSpiel();
  if (!stand) return <OhneSpiel titel="Cockpit" laedt={ladezustand === 'laedt'} />;
  return <CockpitMitSpiel stand={stand} />;
}

function CockpitMitSpiel({ stand }: { stand: Spielstand }) {
  const [erklaerung, setErklaerung] = useState<string | null>(null);
  const sp = stand.spieler;
  const profil = PROFIL_TEXTE[stand.meta.profilId];

  return (
    <div className="max-w-6xl">
      <header className="mb-6">
        <h1 className="mt-0 mb-1 text-3xl">Cockpit</h1>
        <p className="m-0 text-muted">
          {profil.name}: {HAUSHALT_TEXT[sp.haushalt]}, {BESCHAEFTIGUNG_TEXT[sp.beschaeftigung]}, in{' '}
          {sp.regionName}. Spielmonat {monatLang(stand.uhr.monat)}.
        </p>
      </header>

      <div className="grid gap-x-12 gap-y-10 erweitert:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="flex flex-col gap-10">
          <Konto stand={stand} onErklaeren={() => setErklaerung('konto.giro')} />
          <NaechsterSchritt stand={stand} />
        </div>
        <div className="flex flex-col gap-10">
          <ZuEntscheiden stand={stand} />
          <Demnaechst stand={stand} />
        </div>
      </div>

      <section aria-labelledby="auszug-titel" className="mt-10">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-x-6">
          <h2 id="auszug-titel" className="m-0 text-xl">
            Kontoauszug
          </h2>
          <Link to="/spiel/$spielId/finanzen" params={{ spielId: SPIEL_ID }} className={textLink}>
            Alle Buchungen
          </Link>
        </div>
        <Kontoauszug buchungen={stand.journal.slice(-6)} titelId="auszug-titel" />
      </section>

      <ErklaerKarte
        kennzahlen={{ 'konto.giro': kontoErklaerung(stand) }}
        start={erklaerung}
        onClose={() => setErklaerung(null)}
      />
    </div>
  );
}

function Konto({ stand, onErklaeren }: { stand: Spielstand; onErklaeren: () => void }) {
  const giro = stand.konten.giroCent;
  const { abschluss, veraenderungCent } = letzterMonat(stand);
  const reserve = reserveMonate(stand);
  const kosten = stand.spieler.lebenshaltungMonatCent;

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
                className={`${textLink} rounded-bedien`}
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
                {monatLang(abschluss.monat)}: {formatEuro(abschluss.einnahmenCent)} Gehalt minus{' '}
                {formatEuro(abschluss.ausgabenCent)} Lebenshaltung. <Veraenderung cent={veraenderungCent} />
              </>
            }
          />
        ) : (
          <KontoZeile
            titel="Überschuss im letzten Monat"
            wert="Noch kein Monat abgeschlossen"
            wertKlein
            zusatz={`Nach „Weiter“ steht hier, was im ${monatLang(stand.uhr.monat)} übrig bleibt: ${formatEuro(stand.spieler.nettoMonatCent)} Gehalt minus ${formatEuro(kosten)} Lebenshaltung.`}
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

function NaechsterSchritt({ stand }: { stand: Spielstand }) {
  return (
    <section aria-labelledby="schritt-titel">
      <h2 id="schritt-titel" className="m-0 mb-2 text-xl">
        Nächster Schritt
      </h2>
      <p className="m-0 max-w-prose">
        Sieh dir im Markt die Angebote an und rechne eine Wohnung im Kalkulator durch, bevor du dich
        entscheidest.
      </p>
      {stand.meta.profilId === 'S5' ? (
        <p className="mt-2 mb-0 max-w-prose text-muted">
          Eure geerbte Wohnung kommt mit Sprint Z8 in den Bestand.
        </p>
      ) : null}
      <p className="mt-3 mb-0">
        <Link to="/rechner/kalkulator" className={textLink}>
          Wohnung im Kalkulator durchrechnen
        </Link>
      </p>
    </section>
  );
}

function ZuEntscheiden({ stand }: { stand: Spielstand }) {
  const offen = Object.values(stand.posteingang)
    .filter((n) => n.status === 'OFFEN')
    .sort(
      (a, b) =>
        (a.frist ?? Number.MAX_SAFE_INTEGER) - (b.frist ?? Number.MAX_SAFE_INTEGER) || a.monat - b.monat,
    );
  const blockiert = offeneEntscheidungen(stand).length;
  const neu = ungeleseneInfos(stand, useAbschlussAnzeige());

  return (
    <section aria-labelledby="entscheiden-titel">
      <h2 id="entscheiden-titel" className="m-0 mb-1 text-xl">
        Zu entscheiden{offen.length > 0 ? ` (${offen.length})` : ''}
      </h2>
      {offen.length === 0 ? (
        <p className="m-0 border-t border-border-decor pt-3">
          Nichts offen. Du kannst den Monat abschließen.
        </p>
      ) : (
        <ul className="m-0 list-none border-t border-border-decor p-0">
          {offen.slice(0, 3).map((n) => (
            <li key={n.id} className="border-b border-border-decor">
              <NachrichtLink
                nachrichtId={n.id}
                className="flex items-start gap-3 py-3 text-fg no-underline hover:bg-surface"
              >
                <CircleAlert
                  aria-hidden
                  size={18}
                  strokeWidth={1.75}
                  className="mt-0.5 shrink-0 text-warning"
                />
                <span className="min-w-0 flex-1">
                  <span className="block font-medium">{NACHRICHT_TEXTE[n.code].titel(n)}</span>
                  <span className="block text-sm text-muted">
                    offen seit {monatKurz(n.monat)}
                    {n.frist !== undefined ? `, Frist ${monatKurz(n.frist)}` : ''}
                    {n.stoppt ? '. „Weiter“ wartet darauf.' : ''}
                  </span>
                </span>
              </NachrichtLink>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 mb-0 text-sm">
        <Link to="/spiel/$spielId/post" params={{ spielId: SPIEL_ID }} className={textLink}>
          {offen.length > 3 ? `Alle ${offen.length} im Posteingang` : 'Zum Posteingang'}
        </Link>
        {neu > 0 ? (
          <span className="text-muted">
            {' '}
            {neu === 1 ? 'Eine neue Nachricht' : `${neu} neue Nachrichten`} zum Lesen.
          </span>
        ) : null}
        {blockiert > 0 ? <span className="sr-only"> „Weiter“ ist angehalten.</span> : null}
      </p>
    </section>
  );
}

function terminText(t: Termin, stand: Spielstand): string {
  const sp = stand.spieler;
  switch (t.art) {
    case 'MONATSABSCHLUSS':
      return sp.nettoSchwankungBp > 0
        ? `Monatsabschluss: Gehalt um ${formatEuro(sp.nettoMonatCent)} (schwankt), Lebenshaltung ${formatEuro(sp.lebenshaltungMonatCent)}`
        : `Monatsabschluss: Gehalt ${formatEuro(sp.nettoMonatCent)}, Lebenshaltung ${formatEuro(sp.lebenshaltungMonatCent)}`;
    case 'NEUES_JAHR':
      return `Das Jahr ${jahrVon(t.monat)} beginnt`;
    case 'FRIST': {
      const n = stand.posteingang[t.nachrichtId];
      return n ? `Frist: ${NACHRICHT_TEXTE[n.code].titel(n)}` : 'Frist';
    }
  }
}

function Demnaechst({ stand }: { stand: Spielstand }) {
  const termine = demnaechst(stand);
  return (
    <section aria-labelledby="demnaechst-titel">
      <h2 id="demnaechst-titel" className="m-0 mb-1 text-xl">
        Demnächst
      </h2>
      <ul className="m-0 list-none border-t border-border-decor p-0">
        {termine.map((t) => (
          <li
            key={`${t.art}-${t.monat}`}
            className="grid grid-cols-[5.5rem_minmax(0,1fr)] gap-x-3 border-b border-border-decor py-2"
          >
            <span className="tabular flex items-baseline gap-1.5 text-sm text-muted">
              <CalendarDays aria-hidden size={14} strokeWidth={1.75} className="shrink-0 self-center" />
              {monatKurz(t.monat)}
            </span>
            <span className="text-sm">{terminText(t, stand)}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 mb-0 text-sm">
        <Link to="/spiel/$spielId/kalender" params={{ spielId: SPIEL_ID }} className={textLink}>
          Alle Fristen im Kalender
        </Link>
      </p>
    </section>
  );
}
