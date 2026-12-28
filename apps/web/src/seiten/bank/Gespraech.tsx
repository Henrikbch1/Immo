import { apKostenTyp, type BefehlDaten, cents, type Spielstand, type Welt } from '@immo/sim-core';
import { formatProzentAusBp, gruppiereDeEingabe } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useId, useMemo, useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { knopfPrimaer, knopfUmriss, textLinkZiel } from '../../komponenten/knopf.ts';
import { Reiterleiste } from '../../komponenten/Reiterleiste.tsx';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useEntwurf } from '../../spiel/entwurf.ts';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import { ALLE_REGIONEN } from '../markt/suche.ts';
import { Bestaetigung } from './Bestaetigung.tsx';
import {
  type BankWahlZeile,
  bankWahl,
  brief,
  dispoAnsicht,
  eigenkapitalVorgabe,
  ersteBank,
  passendeAngebote,
  zielAnsicht,
} from './gespraechAnsicht.ts';
import type { Thema } from './suche.ts';

const REITER: ReadonlyArray<{ id: Thema; titel: string }> = [
  { id: 'betrag', titel: 'Wie viel geht?' },
  { id: 'ziel', titel: 'Was müsste sich ändern?' },
  { id: 'dispo', titel: 'Dispo kündigen' },
];

/** Obergrenze der Eingaben in Euro (Plausibilität des Feldes, keine Fachzahl). */
const MAX_EURO = 100_000_000;
/** Startwert für den Wunschpreis: so viel über dem, was heute geht, in Euro. */
const ZIEL_AUFSCHLAG_EURO = 50_000;

interface Entwurf {
  bankId: string;
  /** Eigenes Eigenkapital; leer heißt: der Höchstbetrag der Bank. */
  ek: string;
  ekEigen: boolean;
  ziel: string;
}

const alsEingabe = (cent: number) => gruppiereDeEingabe(String(Math.floor(cent / 100)));

/**
 * Bankgespräch (S-29, Z24): drei Themen, jedes mit Eingabe links und Antwort rechts. „Wie viel geht?“ holt die Bestätigung als Brief,
 * „Was müsste sich ändern?“ rechnet einen Wunschpreis durch, „Dispo kündigen“ zeigt Gewinn und Preis der Kündigung.
 */
export function Gespraech({
  stand,
  welt,
  thema,
  onThema,
}: {
  stand: Spielstand;
  welt: Welt | null;
  thema: Thema;
  onThema: (t: Thema) => void;
}) {
  const [e, setE] = useEntwurf<Entwurf>(`${stand.meta.seed}.bank`, () => ({
    bankId: ersteBank(stand, welt),
    ek: '',
    ekEigen: false,
    ziel: '',
  }));
  const banken = useMemo(() => bankWahl(stand, welt), [stand, welt]);
  const bankId = banken.some((b) => b.id === e.bankId) ? e.bankId : (banken[0]?.id ?? '');
  const wahl = <BankWahl banken={banken} bankId={bankId} onWaehlen={(id) => setE({ bankId: id })} />;

  return (
    <section aria-labelledby="gespraech-titel" className="mb-12">
      <h2 id="gespraech-titel" className="mt-0 mb-2 text-xl">
        Bankgespräch
      </h2>
      <Reiterleiste
        label="Themen im Bankgespräch"
        reiter={REITER}
        aktiv={thema}
        onWaehlen={onThema}
        idPrefix="gespraech"
      >
        {thema === 'betrag' ? (
          <ThemaBetrag
            stand={stand}
            welt={welt}
            bankId={bankId}
            bankName={banken.find((b) => b.id === bankId)?.name ?? ''}
            wahl={wahl}
            entwurf={e}
            onEntwurf={setE}
            onThema={onThema}
          />
        ) : thema === 'ziel' ? (
          <ThemaZiel
            stand={stand}
            welt={welt}
            bankId={bankId}
            wahl={wahl}
            entwurf={e}
            onEntwurf={setE}
            onThema={onThema}
          />
        ) : (
          <ThemaDispo stand={stand} welt={welt} />
        )}
      </Reiterleiste>
    </section>
  );
}

/** Zwei Spalten: links die Frage, rechts die Antwort. Auf dem Handy untereinander. */
function Spalten({ frage, antwort }: { frage: ReactNode; antwort: ReactNode }) {
  return (
    <div className="grid gap-x-10 gap-y-8 erweitert:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <div>{frage}</div>
      <div className="min-w-0 max-w-xl">{antwort}</div>
    </div>
  );
}

function BankWahl({
  banken,
  bankId,
  onWaehlen,
}: {
  banken: readonly BankWahlZeile[];
  bankId: string;
  onWaehlen: (id: string) => void;
}) {
  const gruppe = useId();
  return (
    <fieldset className="m-0 mb-5 border-0 p-0">
      <legend className="mb-1 text-sm font-medium">Mit welcher Bank sprichst du?</legend>
      {banken.map((b) => (
        <label
          key={b.id}
          className="flex min-h-11 cursor-pointer items-start gap-3 border-b border-border-decor py-2 hover:bg-surface"
        >
          <input
            type="radio"
            name={gruppe}
            className="mt-0.5 size-5 shrink-0 accent-primary"
            checked={b.id === bankId}
            onChange={() => onWaehlen(b.id)}
          />
          <span>
            <span className={`block ${b.id === bankId ? 'font-semibold' : ''}`}>{b.name}</span>
            <span className="block text-sm text-muted">{b.lage}</span>
          </span>
        </label>
      ))}
    </fieldset>
  );
}

function ThemaBetrag({
  stand,
  welt,
  bankId,
  bankName,
  wahl,
  entwurf,
  onEntwurf,
  onThema,
}: {
  stand: Spielstand;
  welt: Welt | null;
  bankId: string;
  bankName: string;
  wahl: ReactNode;
  entwurf: Entwurf;
  onEntwurf: (teil: Partial<Entwurf>) => void;
  onThema: (t: Thema) => void;
}) {
  const fuehreAus = useBefehl();
  const [erklaeren, setErklaeren] = useState(false);
  const [meldung, setMeldung] = useState('');
  const vorgabe = eigenkapitalVorgabe(stand, bankId);
  const kontoEuro = Math.max(1, Math.floor((vorgabe?.kontoCent ?? 0) / 100));
  const ekText = entwurf.ekEigen ? entwurf.ek : alsEingabe(vorgabe?.hoechstensCent ?? 0);
  const ekEuro = gueltig(ekText, 1, kontoEuro, true);
  const daten: BefehlDaten | null =
    ekEuro === null ? null : { typ: 'bestaetigungAnfragen', bankId, ekEinsatzCent: ekEuro * 100 };
  const vorschau = useVorschau(daten);
  const fehler = vorschau && !vorschau.ok ? vorschau.fehler[0]?.code : undefined;
  const grund =
    vorgabe?.hoechstensCent === 0
      ? 'Mit deinem Kontostand lohnt sich die Anfrage noch nicht.'
      : fehler
        ? FEHLER_TEXTE[fehler]
        : daten
          ? null
          : 'Gib dein Eigenkapital in ganzen Euro ein.';
  const b = useMemo(() => brief(stand, bankId, welt), [stand, bankId, welt]);
  const passend = useMemo(() => passendeAngebote(stand, welt), [stand, welt]);
  const punkte = apKostenTyp('bestaetigungAnfragen');

  const anfragen = () => {
    if (!daten || grund) return;
    const r = fuehreAus(daten);
    setMeldung(r.ok ? `Die ${bankName} hat dir geantwortet.` : FEHLER_TEXTE[r.fehler.code]);
  };

  return (
    <>
      <Spalten
        frage={
          <>
            <p className="mt-0 mb-4">
              Eine <Begriff id="finanzierungsbestaetigung">Finanzierungsbestätigung</Begriff> holst du dir,
              bevor du suchst. Die Bank prüft dich, noch kein Objekt.
            </p>
            {wahl}
            <Zahlenfeld
              label="Eigenkapital, das du einsetzt"
              wert={ekText}
              onChange={(ek) => onEntwurf({ ek, ekEigen: true })}
              einheit="€"
              min={1}
              max={kontoEuro}
              ganzzahl
              hinweis={vorgabe?.hinweis}
            />
            <button
              type="button"
              className={`${b && !b.ungueltig ? knopfUmriss : knopfPrimaer} mt-4`}
              aria-disabled={grund ? true : undefined}
              aria-describedby="bestaetigung-hinweis"
              onClick={anfragen}
            >
              {b ? 'Neu anfragen' : 'Bestätigung anfragen'}
            </button>
            <p id="bestaetigung-hinweis" className="mt-2 mb-0 text-sm text-muted">
              {grund ??
                `Kostet ${punkte === 1 ? 'einen Aktionspunkt' : `${punkte} Aktionspunkte`} und kein Geld. Die Antwort kommt sofort, zurücknehmen lässt sich die Anfrage nicht.`}
            </p>
            <p role="status" aria-live="polite" className="sr-only">
              {meldung}
            </p>
          </>
        }
        antwort={
          b ? (
            <>
              <Bestaetigung brief={b} onErklaeren={() => setErklaeren(true)} onZiel={() => onThema('ziel')} />
              {passend ? <WasDerBriefBringt p={passend} /> : null}
            </>
          ) : (
            <div className="rounded-blatt border border-dashed border-border-control px-5 py-6 mittel:px-8">
              <p className="m-0 font-medium">Noch kein Brief von der {bankName}</p>
              <p className="mt-1 mb-0 text-muted">
                Nach deiner Anfrage steht hier, bis zu welchem Kaufpreis die Bank mitgeht, mit welchem
                Darlehen und wie lange das gilt.
              </p>
            </div>
          )
        }
      />
      {b?.inhalt.typ === 'BESTAETIGT' ? (
        <ErklaerKarte
          kennzahlen={{ [b.inhalt.kennzahl.schluessel]: b.inhalt.kennzahl }}
          start={erklaeren ? b.inhalt.kennzahl.schluessel : null}
          onClose={() => setErklaeren(false)}
        />
      ) : null}
    </>
  );
}

function WasDerBriefBringt({ p }: { p: NonNullable<ReturnType<typeof passendeAngebote>> }) {
  const inRegion = p.inRegion > 0;
  return (
    <div className="mt-5">
      <p className="m-0 max-w-prose">
        {inRegion
          ? `In deiner Region ${p.inRegion === 1 ? 'passt' : 'passen'} heute ${p.inRegion} von ${p.inRegionGesamt} Angeboten zu deiner Bestätigung.`
          : p.ueberall > 0
            ? `In deiner Region passt heute kein Angebot zu deiner Bestätigung, in allen Regionen zusammen sind es ${p.ueberall}.`
            : 'Heute passt kein Angebot auf dem Markt zu deiner Bestätigung.'}{' '}
        {p.ueberall > 0 ? (
          <Link
            to="/spiel/$spielId/markt"
            params={{ spielId: SPIEL_ID }}
            search={{ bestaetigt: true, ...(inRegion ? {} : { region: ALLE_REGIONEN }) } as never}
            className={textLinkZiel}
          >
            Passende Angebote ansehen
          </Link>
        ) : null}
      </p>
      <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
        Im Spiel antwortet diese Bank schneller auf deinen Antrag, solange der Brief gilt. Bietest du für ein
        Objekt, dessen Preis er deckt, gibt der Verkäufer es seltener an jemand anderen. Der Preis ändert sich
        dadurch nicht.
      </p>
    </div>
  );
}

function ThemaZiel({
  stand,
  welt,
  bankId,
  wahl,
  entwurf,
  onEntwurf,
  onThema,
}: {
  stand: Spielstand;
  welt: Welt | null;
  bankId: string;
  wahl: ReactNode;
  entwurf: Entwurf;
  onEntwurf: (teil: Partial<Entwurf>) => void;
  onThema: (t: Thema) => void;
}) {
  const [start] = useState(() => {
    const e = brief(stand, bankId, welt)?.inhalt;
    const bis = e?.typ === 'BESTAETIGT' ? e.kaufpreisCent : stand.konten.giroCent * 2;
    return alsEingabe(Math.floor(bis / 1_000_000) * 1_000_000 + ZIEL_AUFSCHLAG_EURO * 100);
  });
  const text = entwurf.ziel === '' ? start : entwurf.ziel;
  const zielEuro = gueltig(text, 1, MAX_EURO, true);
  const z = useMemo(
    () => (zielEuro === null ? null : zielAnsicht(stand, bankId, cents(zielEuro * 100), welt)),
    [stand, bankId, zielEuro, welt],
  );
  return (
    <Spalten
      frage={
        <>
          <p className="mt-0 mb-4">
            Nenn der Bank einen Kaufpreis. Sie rechnet mit deinem ganzen Eigenkapital und sagt dir, was fehlt.
          </p>
          {wahl}
          <Zahlenfeld
            label="Kaufpreis, den du dir wünschst"
            wert={text}
            onChange={(ziel) => onEntwurf({ ziel })}
            einheit="€"
            min={1}
            max={MAX_EURO}
            ganzzahl
            hinweis="Das Gespräch kostet nichts und ändert nichts an deinem Spiel."
          />
        </>
      }
      antwort={
        z ? (
          <div aria-live="polite">
            <h3 className="mt-0 mb-3 text-lg">{z.urteil}</h3>
            <dl className="m-0">
              <Rechenzeile titel="Kaufpreis" cent={z.kaufpreisCent} />
              <Rechenzeile titel="Kaufnebenkosten" cent={z.knkCent} />
              <Rechenzeile titel="Dein Eigenkapital" cent={-z.ekEinsatzCent} />
              <Rechenzeile titel="Darlehen, das du brauchst" cent={z.darlehenCent} summe />
            </dl>
            {z.auswege.length > 0 ? (
              <>
                <p className="mt-5 mb-1 font-medium">Das würde reichen</p>
                <ul className="m-0 max-w-prose list-disc space-y-2 pl-5">
                  {z.auswege.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </>
            ) : null}
            {z.sparenOhneRahmenCent !== null ? (
              <p className="mt-2 mb-0">
                <button type="button" className={textLinkZiel} onClick={() => onThema('dispo')}>
                  Ansehen, was die Kündigung bedeutet
                </button>
              </p>
            ) : null}
            {z.gruendeSaetze.length > 0 ? (
              <>
                <p className="mt-5 mb-1 font-medium">Daran liegt es</p>
                <ul className="m-0 max-w-prose list-disc space-y-2 pl-5 text-muted">
                  {z.gruendeSaetze.map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </>
            ) : null}
            {z.ergebnis === 'GEHT' ? (
              <p className="mt-4 mb-0">
                <button type="button" className={textLinkZiel} onClick={() => onThema('betrag')}>
                  Bestätigung holen
                </button>
              </p>
            ) : null}
          </div>
        ) : (
          <p className="m-0 text-muted">Gib links einen Kaufpreis in ganzen Euro ein.</p>
        )
      }
    />
  );
}

function Rechenzeile({ titel, cent, summe = false }: { titel: string; cent: number; summe?: boolean }) {
  return (
    <div
      className={`flex flex-wrap items-baseline justify-between gap-x-4 py-1.5 ${summe ? 'border-t border-fg font-semibold' : ''}`}
    >
      <dt>{titel}</dt>
      <dd className="tabular m-0 ml-auto whitespace-nowrap">{euro(cent, true)}</dd>
    </div>
  );
}

function ThemaDispo({ stand, welt }: { stand: Spielstand; welt: Welt | null }) {
  const fuehreAus = useBefehl();
  const vorschau = useVorschau({ typ: 'rahmenKuendigen' });
  const [fehler, setFehler] = useState<string | null>(null);
  const a = useMemo(() => dispoAnsicht(stand, welt), [stand, welt]);
  if (a.rahmenCent === 0) {
    return (
      <p className="m-0 max-w-prose">
        {a.gekuendigt !== null
          ? `Du hast Dispo und Kartenrahmen im ${monatLang(a.gekuendigt)} gekündigt. Die Banken setzen dafür keine Belastung mehr an. Ins Minus darf dein Konto jetzt nicht mehr rutschen.`
          : 'Du hast weder Dispo noch Kartenrahmen. Hier gibt es nichts zu kündigen.'}
      </p>
    );
  }
  const code = vorschau && !vorschau.ok ? vorschau.fehler[0]?.code : undefined;
  const grund = code ? FEHLER_TEXTE[code] : null;
  const kuendigen = () => {
    if (grund) return;
    const r = fuehreAus({ typ: 'rahmenKuendigen' });
    setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
  };
  return (
    <Spalten
      frage={
        <>
          <p className="mt-0 mb-3">
            Dein Dispo und der Rahmen deiner Kreditkarte betragen zusammen {euro(a.rahmenCent, true)}. Viele
            Banken rechnen das als Belastung, auch wenn du den Rahmen nie nutzt. Im Spiel setzen alle{' '}
            {euro(a.belastungCent, true)} im Monat an, der Satz von {formatProzentAusBp(a.belastungBp, 1)} ist
            geschätzt.
          </p>
          <p className="mt-0 mb-4">
            Kündigst du, fehlt dir das Polster: Heute kannst du dein Konto um bis zu{' '}
            {euro(a.ueberziehenCent, true)} überziehen, danach gar nicht mehr. Eine Rechnung, die dein Konto
            nicht hergibt, ist dann sofort ein Rückstand.
          </p>
          <button
            type="button"
            className={knopfPrimaer}
            aria-disabled={grund ? true : undefined}
            aria-describedby="dispo-hinweis"
            onClick={kuendigen}
          >
            Dispo und Kartenrahmen kündigen
          </button>
          <p id="dispo-hinweis" className="mt-2 mb-0 text-sm text-muted">
            {grund ??
              'Bis zum nächsten „Weiter“ kannst du das zurücknehmen. Danach bekommst du den Rahmen im Spiel nicht wieder.'}
          </p>
          {fehler ? (
            <p role="alert" className="mt-2 mb-0 text-sm font-medium text-critical">
              {fehler}
            </p>
          ) : null}
        </>
      }
      antwort={
        <>
          <h3 className="mt-0 mb-1 text-lg">So viel Darlehen trägt dein Haushalt noch</h3>
          <dl className="m-0">
            {a.banken.map((b) => (
              <div key={b.id} className="border-b border-border-decor py-3">
                <dt className="font-medium">{b.name}</dt>
                <dd className="m-0 mt-1 flex flex-wrap items-baseline justify-between gap-x-6">
                  <span className="tabular text-muted">Heute {euro(b.heuteCent, true)}</span>
                  <span className="tabular font-semibold">Nach der Kündigung {euro(b.danachCent, true)}</span>
                </dd>
              </div>
            ))}
          </dl>
        </>
      }
    />
  );
}
