import { bewerberSpringenAb, cents, maklerkosten, pruefeMiete, type Spielstand } from '@immo/sim-core';
import { formatZahl, gruppiereDeEingabe } from '@immo/ui';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { type DialogOption, Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { knopfPrimaer, textLink } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { SCHNITT_URTEIL, schnittMiete, schnittWirkung } from '../../spiel/schnitt.ts';
import { euro, FEHLER_TEXTE, monatKurz } from '../../spiel/texte.ts';
import { weltDerApp } from '../../spiel/welt.ts';
import { erwartung, type VermietungAnsicht } from './ansicht.ts';
import { MietartWaehlen, mietartAus, mietartStart } from './Mietart.tsx';
import { Mietband, MietWarnung } from './Mietband.tsx';
import { grenzeText, herkunftText, mietartText } from './texte.ts';

/** Obergrenze der Kaltmiete in Euro (Plausibilität des Feldes, keine Fachzahl). */
const KALTMIETE_MAX_EURO = 100_000;

const NBSP = ' ';

/** Inserat festlegen (S-23): Miete mit Live-Prüfung gegen die Mietpreisbremse, erwartete Bewerber, Weg der Vermarktung. */
export function Inserat({
  stand,
  a,
  onFertig,
}: {
  stand: Spielstand;
  a: VermietungAnsicht;
  onFertig: (text: string) => void;
}) {
  const fuehreAus = useBefehl();
  const welt = weltDerApp();
  const inserat = a.einheit.inserat;
  const startCent = inserat?.kaltmieteCent ?? a.grenze.vergleichsmieteCent;
  const [wert, setWert] = useState(() => gruppiereDeEingabe(String(Math.round(startCent / 100))));
  const [artEingabe, setArtEingabe] = useState(() => mietartStart(inserat?.mietart, startCent));
  const [offen, setOffen] = useState(false);
  const tat = inserat ? 'ändern' : 'schalten';
  const [fehler, setFehler] = useState<string | null>(null);
  const kaltEuro = gueltig(wert, 1, KALTMIETE_MAX_EURO, true);
  const kalt = kaltEuro !== null ? kaltEuro * 100 : null;
  const pruefung = kalt !== null ? pruefeMiete(stand, welt, a.einheit.id, cents(kalt)) : null;
  const mietart = mietartAus(artEingabe);
  const erwartet = (kanal: 'SELBST' | 'MAKLER') =>
    kalt !== null ? erwartung(stand, welt, a.einheit.id, kalt, kanal, mietart ?? undefined) : 0;
  const erwartetSelbst = erwartet('SELBST');
  const erwartetMakler = erwartet('MAKLER');
  const bewerberText = (bp: number) => formatZahl(bp / 10_000, 1);

  const bereit = kalt !== null && mietart !== null && pruefung?.wirkung !== 'BLOCK';
  const befehl = (kanal: 'SELBST' | 'MAKLER') =>
    kalt === null || mietart === null
      ? null
      : {
          typ: 'inserieren' as const,
          einheitId: a.einheit.id,
          kaltmieteCent: kalt,
          kanal,
          ...(mietart ? { mietart } : {}),
        };
  const springenAb =
    kalt !== null && bewerberSpringenAb(a.einheit, { kaltmieteCent: kalt, mietart: mietart ?? undefined });
  const daten = (kanal: 'SELBST' | 'MAKLER') => (offen ? befehl(kanal) : null);
  const vorSelbst = useVorschau(daten('SELBST'));
  const vorMakler = useVorschau(daten('MAKLER'));
  const sperrText = (v: typeof vorSelbst) =>
    v && !v.ok ? FEHLER_TEXTE[v.fehler[0]?.code ?? 'MIETE_UEBER_GRENZE'] : null;

  const optionen: DialogOption[] =
    kalt === null
      ? []
      : [
          {
            id: 'SELBST',
            titel: 'Selbst inserieren',
            einmalkosten: 'keine',
            risiko: `Etwa ${bewerberText(erwartetSelbst)} Bewerber im Monat, keine Garantie.`,
            zeit: 'Die ersten Bewerber kommen im nächsten Monat.',
            vorschau: vorSelbst,
            knopf: `Inserat für ${euro(kalt, true)} kalt ${tat} (ab ${monatKurz(stand.uhr.monat)})`,
            gesperrt: sperrText(vorSelbst),
          },
          {
            id: 'MAKLER',
            titel: 'Über einen Makler',
            einmalkosten: `${euro(maklerkosten(cents(kalt)), true)} bei Vertragsschluss`,
            risiko: `Etwa ${bewerberText(erwartetMakler)} Bewerber im Monat, mehr Auswahl.`,
            zeit: 'Die ersten Bewerber kommen im nächsten Monat.',
            vorschau: vorMakler,
            knopf: `Über Makler für ${euro(kalt, true)} kalt inserieren (Provision ${euro(maklerkosten(cents(kalt)), true)} bei Vertragsschluss)`,
            gesperrt: sperrText(vorMakler),
          },
        ];

  const schalten = (kanal: string) => {
    const b = befehl(kanal as 'SELBST' | 'MAKLER');
    if (b === null) return;
    const r = fuehreAus(b);
    if (!r.ok) return setFehler(FEHLER_TEXTE[r.fehler.code]);
    setFehler(null);
    setOffen(false);
    onFertig(
      `Inserat für ${euro(b.kaltmieteCent, true)} kalt ${inserat ? 'geändert' : 'geschaltet'}. Die ersten Bewerber kommen im nächsten Monat.`,
    );
  };

  return (
    <section aria-labelledby="inserat-titel" className="mt-8">
      <h2 id="inserat-titel" className="mt-0 mb-2 text-xl">
        {a.einheit.inserat ? 'Inserat ändern' : 'Inserat festlegen'}
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">{grenzeText(a.grenze, a.regionName)}</p>
      {herkunftText(a.grenze) ? (
        <p className="mt-0 mb-1 max-w-prose text-sm text-muted">{herkunftText(a.grenze)}</p>
      ) : null}
      {a.grenze.konflikt ? (
        <p className="mt-0 mb-3 flex max-w-prose items-start gap-1.5 text-sm">
          <TriangleAlert aria-hidden size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-warning" />
          <span>Hinweis zur Regel: {a.grenze.konflikt}</span>
        </p>
      ) : null}
      <Mietband g={a.grenze} wunschCent={kalt} />
      <div className="mt-3 max-w-sm">
        <Zahlenfeld
          label="Kaltmiete im Monat"
          wert={wert}
          onChange={setWert}
          einheit="€"
          min={1}
          max={KALTMIETE_MAX_EURO}
          ganzzahl
        />
      </div>
      {pruefung ? <MietWarnung p={pruefung} /> : null}

      <h3 className="mt-6 mb-2 text-lg">Art der Miete</h3>
      <MietartWaehlen
        stand={stand}
        einheitId={a.einheit.id}
        regionName={a.regionName}
        kaltmieteCent={kalt}
        eingabe={artEingabe}
        onChange={setArtEingabe}
      />

      <h3 className="mt-8 mb-2 text-lg">Erwartete Bewerber je Preis</h3>
      {a.schnitt ? (
        <p className="mt-0 mb-3 max-w-prose">
          Der Grundriss ist {SCHNITT_URTEIL[a.schnitt.urteil]}. {schnittWirkung(a.schnitt.punkte)}{' '}
          {schnittMiete(a.schnitt.punkte)}{' '}
          <ObjektLink objektId={a.einheit.objektId} reiter="einheiten" className={textLink}>
            Grundriss ansehen
          </ObjektLink>
        </p>
      ) : null}
      <table className="w-full max-w-xl border-collapse text-left">
        <caption className="sr-only">Erwartete Bewerber im Monat bei drei Mieten, selbst inseriert</caption>
        <thead>
          <tr className="border-b border-border-decor text-sm text-muted">
            <th scope="col" className="py-2 pr-4 font-medium">
              Kaltmiete
            </th>
            <th scope="col" className="py-2 pr-4 font-medium">
              Gegenüber der Vergleichsmiete
            </th>
            <th scope="col" className="py-2 text-right font-medium">
              Bewerber je Monat
            </th>
          </tr>
        </thead>
        <tbody>
          {a.preisstufen.map((p) => (
            <tr key={p.kaltmieteCent} className="border-b border-border-decor">
              <th scope="row" className="tabular py-2 pr-4 font-[inherit]">
                {euro(p.kaltmieteCent, true)}
                {p.pruefung.ueberGrenze ? ' (über der Grenze)' : ''}
              </th>
              <td className="py-2 pr-4">
                {p.abstandProzent === 0
                  ? 'wie die Vergleichsmiete'
                  : `${p.abstandProzent > 0 ? '+' : '−'}${Math.abs(p.abstandProzent)}${NBSP}Prozent`}
              </td>
              <td className="tabular py-2 text-right">
                {bewerberText(
                  mietart
                    ? erwartung(
                        stand,
                        welt,
                        a.einheit.id,
                        p.kaltmieteCent,
                        inserat?.kanal ?? 'SELBST',
                        mietart,
                      )
                    : p.erwartetBp,
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="mt-6">
        <button
          type="button"
          className={knopfPrimaer}
          aria-disabled={!bereit}
          onClick={() => {
            if (bereit) setOffen(true);
          }}
        >
          {kalt !== null
            ? `Inserat für ${euro(kalt, true)} kalt ${tat} (ab ${monatKurz(stand.uhr.monat)})`
            : `Inserat ${tat}`}
        </button>
      </div>

      <Entscheidungsdialog
        offen={offen}
        onSchliessen={() => {
          setFehler(null);
          setOffen(false);
        }}
        titel={`Inserat ${tat}`}
        kopf={`${a.regionName}, ${euro(kalt ?? 0, true)} kalt`}
        kontext={`${mietartText(mietart ?? undefined)} ${springenAb ? 'Deine bisherigen Bewerber haben sich auf das alte Inserat gemeldet und springen ab. ' : ''}Du wählst den Weg der Vermarktung. Bewerber kommen ab dem nächsten Monat, das Inserat läuft, bis du einen Mieter wählst.`}
        optionen={optionen}
        standardfolge={
          inserat
            ? 'Ohne Änderung läuft das Inserat weiter wie bisher.'
            : 'Ohne Inserat bleibt die Wohnung leer und kostet dich weiter Hausgeld.'
        }
        onWaehlen={(id) => schalten(id)}
        fehler={fehler}
      />
    </section>
  );
}
