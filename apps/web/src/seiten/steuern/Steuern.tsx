import { Link, useNavigate } from '@tanstack/react-router';
import { useMemo, useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { ErklaerLink } from '../../komponenten/ErklaerLink.tsx';
import { knopfPrimaer, textLinkZiel } from '../../komponenten/knopf.ts';
import { VereinfachtHinweis } from '../../lernpfad/VereinfachtHinweis.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { euro } from '../../spiel/texte.ts';
import { useNamen } from '../../spiel/useNamen.ts';
import { AnlageV } from './AnlageV.tsx';
import { Annahmen } from './Annahmen.tsx';
import { type SteuernAnsicht, type SteuernSuche, steuernAnsicht, steuernErklaerung } from './ansicht.ts';
import { Bescheide } from './Bescheide.tsx';
import { Bruecke } from './Bruecke.tsx';
import { Fristen } from './Fristen.tsx';

function Leer() {
  return (
    <div className="rounded-blatt border border-dashed border-border-control p-6">
      <p className="m-0 text-lg font-medium">Noch keine Steuern aus Vermietung</p>
      <p className="mt-1 mb-3 max-w-prose text-muted">
        Sobald dir ein Objekt gehört, siehst du hier jedes Jahr Einnahmen,{' '}
        <Begriff id="werbungskosten">Werbungskosten</Begriff> und <Begriff id="afa">Abschreibung</Begriff>,
        was davon die Steuer ändert und warum dein Konto etwas anderes zeigt als die Steuererklärung.
      </p>
      <Link to="/spiel/$spielId/markt" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
        Zum Markt
      </Link>
    </div>
  );
}

function Wahl({ titel, children }: { titel: string; children: React.ReactNode }) {
  return (
    <nav aria-label={titel} className="mb-3 flex flex-wrap items-baseline gap-x-4 gap-y-1">
      <span className="text-sm text-muted">{titel}</span>
      {children}
    </nav>
  );
}

/** Steuern (S-30): Anlage-V-Aufstellung, Wirkung, Brücke zum Cashflow, Fristen, Bescheide und die Annahmen dahinter. */
/** Bis zu drei Objekte stehen als Links nebeneinander, mehr wären auf dem Handy eine eigene Seite. */
const EBENEN_ALS_LINKS = 3;

function EbenenWahl({ a }: { a: SteuernAnsicht }) {
  const namen = useNamen();
  const navigate = useNavigate();
  return (
    <p className="mt-0 mb-2">
      <label className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
        Ebene
        <select
          className="min-h-11 rounded-bedien border border-border-control bg-raised px-3 text-base text-fg"
          value={a.gewaehlt ?? ''}
          onChange={(e) =>
            void navigate({
              to: '/spiel/$spielId/steuern',
              params: { spielId: SPIEL_ID },
              search: { jahr: a.jahr, ...(e.target.value ? { objekt: e.target.value } : {}) } as never,
            })
          }
        >
          <option value="">Gesamt</option>
          {a.objekte.map((o) => (
            <option key={o} value={o}>
              {namen.objekt(o)}
            </option>
          ))}
        </select>
      </label>
    </p>
  );
}

export function Steuern({ suche }: { suche: SteuernSuche }) {
  const namen = useNamen();
  const { stand, ladezustand } = useSpiel();
  const [meldung, setMeldung] = useState('');
  const [erkl, setErkl] = useState<{ was: 'afa' | 'ergebnis' | 'wirkung'; objektId: string | null } | null>(
    null,
  );
  const a = useMemo(() => (stand ? steuernAnsicht(stand, suche) : null), [stand, suche]);
  const erklaerung = useMemo(
    () => (stand && a && erkl ? steuernErklaerung(stand, a.jahr, erkl.was, erkl.objektId) : null),
    [stand, a, erkl],
  );

  return (
    <div className="max-w-6xl">
      <h1 className="mt-0 mb-1 text-3xl">Steuern{a ? ` ${a.jahr}` : ''}</h1>
      <VereinfachtHinweis gruppe="STEUERN" />
      {!stand ? (
        ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <Link to="/neu" className={knopfPrimaer}>
            Neues Spiel
          </Link>
        )
      ) : !a ? (
        <Leer />
      ) : (
        <>
          <p className="mt-0 mb-3 max-w-prose text-lg">{a.satz}</p>
          {a.jahre.length > 1 ? (
            <Wahl titel="Jahr">
              {a.jahre.map((j) =>
                j === a.jahr ? (
                  <span key={j} aria-current="page" className="font-medium">
                    {j}
                  </span>
                ) : (
                  <Link
                    key={j}
                    to="/spiel/$spielId/steuern"
                    params={{ spielId: SPIEL_ID }}
                    search={{ jahr: j, ...(a.gewaehlt ? { objekt: a.gewaehlt } : {}) } as never}
                    className={textLinkZiel}
                  >
                    {j}
                  </Link>
                ),
              )}
            </Wahl>
          ) : null}
          {a.objekte.length > EBENEN_ALS_LINKS ? (
            <EbenenWahl a={a} />
          ) : a.objekte.length > 1 ? (
            <Wahl titel="Ebene">
              {[null, ...a.objekte].map((o) =>
                o === a.gewaehlt ? (
                  <span key={o ?? 'alle'} aria-current="page" className="font-medium">
                    {o === null ? 'Gesamt' : namen.objekt(o)}
                  </span>
                ) : (
                  <Link
                    key={o ?? 'alle'}
                    to="/spiel/$spielId/steuern"
                    params={{ spielId: SPIEL_ID }}
                    search={{ jahr: a.jahr, ...(o ? { objekt: o } : {}) } as never}
                    className={textLinkZiel}
                  >
                    {o === null ? 'Gesamt' : namen.objekt(o)}
                  </Link>
                ),
              )}
            </Wahl>
          ) : null}
          <p className="mt-0 mb-1 text-sm text-muted">{a.standText}.</p>
          <p role="status" aria-live="polite" className="mt-0 mb-2 min-h-6 text-sm">
            {meldung}
          </p>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-8 erweitert:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
            <div className="min-w-0">
              <section aria-labelledby="anlage-titel">
                <h2 id="anlage-titel" className="mt-0 mb-2 text-xl">
                  <Begriff id="anlage-v">Anlage V</Begriff>, vereinfacht
                </h2>
                <AnlageV a={a} onErklaerung={(was, objektId) => setErkl({ was, objektId })} />
                {a.hkCent > 0 ? (
                  <p className="mt-2 mb-0 max-w-prose text-sm">
                    Davon nicht sofort abziehbar: {euro(a.hkCent, true)} Herstellungskosten aus Arbeiten in
                    den ersten drei Jahren. Sie wirken über die Abschreibung.
                  </p>
                ) : null}
                {a.selbstgenutzt.map((x) => (
                  <p key={x.objektId} className="mt-2 mb-0 max-w-prose text-sm">
                    In „{namen.objekt(x.objektId)}“ hast du {a.jahr}{' '}
                    {x.monate === 1 ? 'einen Monat' : `${x.monate} Monate`} selbst gewohnt. Für diese Zeit
                    gibt es keine Abschreibung, und Kosten von {euro(x.kostenCent, true)} zählen nicht.
                  </p>
                ))}
                {a.geschaetzt.length > 0 ? (
                  <p className="mt-2 mb-0 max-w-prose text-sm">
                    Gebäudeanteil geschätzt für{' '}
                    {a.geschaetzt.length === 1
                      ? `„${namen.objekt(a.geschaetzt[0] as string)}“`
                      : `${a.geschaetzt.length} Objekte`}
                    . Die Abschreibung hängt davon ab.{' '}
                    <a href="#annahmen" className={textLinkZiel}>
                      Kaufpreisaufteilung prüfen
                    </a>
                  </p>
                ) : null}
              </section>
              <section aria-labelledby="wirkung-titel" className="mt-8">
                <h2 id="wirkung-titel" className="mt-0 mb-1 text-xl">
                  Steuerwirkung
                </h2>
                <p className="mt-0 mb-1 text-lg font-medium">{a.wirkungText}</p>
                <p className="mt-0 mb-1 max-w-prose text-sm text-muted">
                  Gerechnet mit {a.varianteText}, ohne Solidaritätszuschlag und Kirchensteuer, ohne
                  Verlustvortrag.
                  {a.verlustUeberschuss
                    ? ' Der Verlust ist größer als dein übriges Einkommen, die Erstattung ist darauf begrenzt.'
                    : ''}{' '}
                  Das Geld fließt erst mit dem Bescheid.{' '}
                  <ErklaerLink
                    was="Steuerwirkung"
                    onClick={() => setErkl({ was: 'wirkung', objektId: null })}
                  />
                </p>
              </section>
            </div>
            <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] content-start gap-8">
              <section aria-labelledby="bruecke-titel">
                <h2 id="bruecke-titel" className="mt-0 mb-1 text-xl">
                  Vom Ergebnis zum Cashflow
                </h2>
                <p className="mt-0 mb-2 max-w-prose text-sm text-muted">
                  Das steuerliche Ergebnis und das Geld auf deinem Konto sind zwei verschiedene Zahlen.
                </p>
                <Bruecke zeilen={a.bruecke} />
              </section>
              <section aria-labelledby="fristen-titel">
                <h2 id="fristen-titel" className="mt-0 mb-1 text-xl">
                  Fristen und Grenzen
                </h2>
                <h3 className="mt-2 mb-0 text-base">
                  <Begriff id="fuenfzehn-prozent-grenze">15-Prozent-Grenze</Begriff>
                </h3>
                <p className="mt-0 mb-1 max-w-prose text-sm text-muted">
                  Arbeiten in den ersten drei Jahren, die 15 Prozent der Gebäudekosten übersteigen, zählen als
                  Herstellungskosten.
                </p>
                <Fristen fenster={a.fenster} />
                <h3 className="mt-4 mb-1 text-base">
                  <Begriff id="spekulationsfrist">Spekulationsfrist</Begriff>
                </h3>
                <ul className="m-0 list-none p-0">
                  {a.spekulation.map((s) => (
                    <li key={s.objektId} className="border-b border-border-decor py-2 text-sm">
                      {namen.objekt(s.objektId)}: {s.text}
                    </li>
                  ))}
                </ul>
              </section>
              <section aria-labelledby="bescheide-titel">
                <h2 id="bescheide-titel" className="mt-0 mb-2 text-xl">
                  Bescheide
                </h2>
                <Bescheide bescheide={a.bescheide} />
                <p className="mt-2 mb-0 text-sm">
                  <Link
                    to="/spiel/$spielId/jahresabschluss"
                    params={{ spielId: SPIEL_ID }}
                    search={{ jahr: a.jahr } as never}
                    className={textLinkZiel}
                  >
                    Zum Jahresabschluss {a.jahr}
                  </Link>
                </p>
              </section>
            </div>
          </div>
          <section id="annahmen" aria-labelledby="annahmen-titel" className="mt-10 scroll-mt-20">
            <h2 id="annahmen-titel" className="mt-0 mb-3 text-xl">
              Annahmen
            </h2>
            <Annahmen a={a} onFertig={setMeldung} />
          </section>
          <p role="note" className="mt-10 mb-0 text-sm text-muted">
            Vereinfachte Spielrechnung, Rechtsstand 30.09.2026, keine Steuerberatung.
          </p>
          <ErklaerKarte
            kennzahlen={erklaerung?.kennzahlen ?? {}}
            start={erklaerung?.start ?? null}
            onClose={() => setErkl(null)}
          />
        </>
      )}
    </div>
  );
}
