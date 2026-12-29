import { KAPITEL, type Kapitel } from '@immo/content';
import { referenzregionen } from '@immo/data';
import {
  type EigeneAngaben,
  type Haushalt,
  type Spielstand,
  STARTPROFIL_IDS,
  type StartprofilId,
  type Startwerte,
  startMonat,
  startwerte,
} from '@immo/sim-core';
import { formatEuro, formatProzentAusBp } from '@immo/ui';
import { useNavigate } from '@tanstack/react-router';
import { type ReactNode, type Ref, useEffect, useId, useRef, useState } from 'react';
import { KontoZeile } from '../komponenten/KontoZeile.tsx';
import { knopfKritisch, knopfPrimaer, knopfUmriss } from '../komponenten/knopf.ts';
import { RegionenOptionen } from '../komponenten/RegionenOptionen.tsx';
import { Zahlenfeld } from '../komponenten/Zahlenfeld.tsx';
import { useLernpfadFortschritt } from '../lernpfad/fortschritt.ts';
import { SPIEL_ID } from '../shell/navigation.ts';
import { spielStore, useSpiel } from '../spiel/app.ts';
import {
  type EigeneFelder,
  eigeneAngabenAus,
  folgenvorschau,
  GRENZEN,
  pruefeFelder,
  vorbelegung,
  vorschauWerte,
} from '../spiel/assistent.ts';
import { euro, HAUSHALT_TEXT, monatLang, PROFIL_TEXTE } from '../spiel/texte.ts';
import { dauerText, naechstesKapitel } from './lernpfad/ansicht.ts';

type Modus = 'FREI' | 'LERNPFAD';
type Schritt = 1 | 2 | 3;
/** Ein Kapitel hat einen festen Start, Startprofil und eigene Zahlen entfallen dort. */
const SCHRITTE: Record<Modus, { nr: Schritt; titel: string }[]> = {
  FREI: [
    { nr: 1, titel: 'Modus' },
    { nr: 2, titel: 'Startprofil' },
    { nr: 3, titel: 'Start' },
  ],
  LERNPFAD: [
    { nr: 1, titel: 'Modus' },
    { nr: 2, titel: 'Kapitel' },
  ],
};

const ganz = (c: number) => formatEuro(c, { ganz: true });

/** Wartet auf die Bestätigung, ein laufendes Spiel zu ersetzen. */
type Vorhaben = { profilId: StartprofilId; eigene?: EigeneAngaben; leben?: boolean };

/** S-02 Startassistent (03 §2, ADR 0012): drei Schritte, Standardstart ab Schritt 1. */
export function Startassistent() {
  const { stand, ladezustand } = useSpiel();
  const navigate = useNavigate();
  const laedt = ladezustand === 'laedt';
  const ladeHinweisId = useId();
  const fortschritt = useLernpfadFortschritt();
  const kapitel = naechstesKapitel(KAPITEL, fortschritt, stand?.meta.szenario?.id);
  const [modus, setModus] = useState<Modus>('FREI');
  const [schritt, setSchritt] = useState<Schritt>(1);
  const [profilId, setProfilId] = useState<StartprofilId>('S1');
  const [felder, setFelder] = useState<EigeneFelder>(vorbelegung);
  const [versucht, setVersucht] = useState(false);
  const [leben, setLeben] = useState(true);
  const [vorhaben, setVorhaben] = useState<Vorhaben | null>(null);
  const titelRef = useRef<HTMLHeadingElement>(null);
  const ersterSchritt = useRef(true);

  const eigene = profilId === 'S6' ? eigeneAngabenAus(felder) : null;
  const werte = vorschauWerte(profilId, eigene);
  const startText = `Spiel starten, ${monatLang(startMonat())}`;

  // Beim Schrittwechsel Fokus auf die Überschrift des Schritts, damit Screenreader den neuen Inhalt lesen.
  useEffect(() => {
    if (ersterSchritt.current) {
      ersterSchritt.current = false;
      return;
    }
    titelRef.current?.focus();
  }, [schritt]);

  const starte = (v: Vorhaben) => {
    // Lädt der gespeicherte Stand noch, lehnt der Store ab; der Knopf erklärt das daneben.
    if (!spielStore.starte(v.profilId, v.eigene, { leben: v.leben ?? true })) return;
    void navigate({ to: '/spiel/$spielId/cockpit', params: { spielId: SPIEL_ID } });
  };
  const versuche = (v: Vorhaben) => {
    if (laedt) return;
    if (stand) setVorhaben(v);
    else starte(v);
  };
  /** Startknöpfe sind während des Ladens gesperrt, mit Hinweis statt stiller Sperre. */
  const startSperre = laedt ? { 'aria-disabled': true, 'aria-describedby': ladeHinweisId } : {};
  const ladeHinweis = laedt ? (
    <span id={ladeHinweisId} className="text-sm text-muted">
      Spielstand wird geladen. Starten geht gleich.
    </span>
  ) : null;

  const weiter = () => {
    if (modus === 'LERNPFAD') {
      // Die Kapitelseite nennt Lernziele und Dauer, startet das Spiel und fragt vor dem Ersetzen nach.
      if (kapitel) void navigate({ to: '/lernpfad/$kapitel', params: { kapitel: kapitel.id } });
      else void navigate({ to: '/lernpfad' });
      return;
    }
    if (schritt === 2 && profilId === 'S6' && !eigene) {
      setVersucht(true);
      return;
    }
    setSchritt((s) => (s < 3 ? ((s + 1) as Schritt) : s));
  };

  return (
    <div className="max-w-5xl">
      <div className="flex flex-wrap items-start justify-between gap-x-8 gap-y-3">
        <h1 className="m-0 text-3xl">Neues Spiel</h1>
        <div className="flex flex-col items-start gap-1 erweitert:items-end">
          <button
            type="button"
            className={knopfUmriss}
            onClick={() => versuche({ profilId: 'S1' })}
            {...startSperre}
          >
            Mit Standardwerten starten
          </button>
          {ladeHinweis ?? (
            <span className="text-sm text-muted">{PROFIL_TEXTE.S1.name} in Bremen, direkt ins Cockpit.</span>
          )}
        </div>
      </div>

      {stand ? <LaufendesSpiel stand={stand} /> : null}

      <Schrittanzeige schritt={schritt} schritte={SCHRITTE[modus]} />

      <div className="mt-6">
        {schritt === 1 ? (
          <SchrittModus titelRef={titelRef} modus={modus} onModus={setModus} kapitel={kapitel} />
        ) : schritt === 2 ? (
          <SchrittProfil
            titelRef={titelRef}
            profilId={profilId}
            onProfil={setProfilId}
            felder={felder}
            onFelder={setFelder}
            zeigeFehler={versucht && !eigene}
          />
        ) : (
          <SchrittStart
            titelRef={titelRef}
            werte={werte}
            profilId={profilId}
            leben={leben}
            onLeben={setLeben}
          />
        )}
      </div>

      {vorhaben && stand ? (
        <Ersetzen stand={stand} onErsetzen={() => starte(vorhaben)} onAbbrechen={() => setVorhaben(null)} />
      ) : (
        <div className="mt-8 flex flex-wrap items-center gap-3 border-t border-border-decor pt-5">
          {schritt < 3 ? (
            <button type="button" className={knopfPrimaer} onClick={weiter}>
              {modus === 'LERNPFAD' ? (
                kapitel ? (
                  `Weiter zu ${kapitel.nummer}: ${kapitel.titel}`
                ) : (
                  'Weiter zum Lernpfad'
                )
              ) : (
                <>
                  Weiter
                  <span className="sr-only"> zu Schritt {schritt + 1}</span>
                </>
              )}
            </button>
          ) : (
            <>
              <button
                type="button"
                className={knopfPrimaer}
                onClick={() => versuche({ profilId, leben, ...(eigene ? { eigene } : {}) })}
                {...startSperre}
              >
                {startText}
              </button>
              {laedt ? <span className="text-sm text-muted">Spielstand wird geladen.</span> : null}
            </>
          )}
          {schritt > 1 ? (
            <button
              type="button"
              className={knopfUmriss}
              onClick={() => setSchritt((s) => (s - 1) as Schritt)}
            >
              Zurück
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}

function LaufendesSpiel({ stand }: { stand: Spielstand }) {
  return (
    <p className="mt-4 mb-0 border-l-3 border-info bg-info-tint py-2 pr-3 pl-3 text-sm">
      Du hast ein laufendes Spiel: {PROFIL_TEXTE[stand.meta.profilId].name} im {monatLang(stand.uhr.monat)},
      Kontostand {euro(stand.konten.giroCent, true)}. Ein neues Spiel ersetzt es, vorher fragen wir nach.
    </p>
  );
}

function Ersetzen({
  stand,
  onErsetzen,
  onAbbrechen,
}: {
  stand: Spielstand;
  onErsetzen: () => void;
  onAbbrechen: () => void;
}) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => ref.current?.focus(), []);
  return (
    <section
      aria-labelledby="ersetzen-titel"
      className="mt-8 border-t-2 border-critical bg-critical-tint p-4 erweitert:p-5"
    >
      <h2 id="ersetzen-titel" ref={ref} tabIndex={-1} className="m-0 text-xl">
        Laufendes Spiel ersetzen?
      </h2>
      <p className="mt-2 mb-0 max-w-prose">
        Dein Spiel im {monatLang(stand.uhr.monat)} mit Kontostand {euro(stand.konten.giroCent, true)} wird
        gelöscht. Das lässt sich nicht rückgängig machen.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" className={knopfKritisch} onClick={onErsetzen}>
          Altes Spiel löschen und neu starten
        </button>
        <button type="button" className={knopfUmriss} onClick={onAbbrechen}>
          Abbrechen
        </button>
      </div>
    </section>
  );
}

/** Schrittanzeige: hier sind Nummern Information (ADR 0012, Grundsatz 2). */
function Schrittanzeige({
  schritt,
  schritte,
}: {
  schritt: Schritt;
  schritte: { nr: Schritt; titel: string }[];
}) {
  return (
    <div className="mt-6">
      <p className="m-0 mb-2 text-sm font-medium text-muted">
        Schritt {schritt} von {schritte.length}
      </p>
      <ol className="m-0 grid list-none grid-cols-3 gap-2 p-0">
        {schritte.map((s) => {
          const erreicht = s.nr <= schritt;
          return (
            <li
              key={s.nr}
              aria-current={s.nr === schritt ? 'step' : undefined}
              className={`border-t-3 pt-1.5 text-sm ${erreicht ? 'border-primary text-fg' : 'border-border-decor text-muted'} ${s.nr === schritt ? 'font-semibold' : ''}`}
            >
              <span className="tabular font-display">{s.nr}</span> {s.titel}
              {s.nr < schritt ? <span className="sr-only"> (erledigt)</span> : null}
            </li>
          );
        })}
      </ol>
    </div>
  );
}

function SchrittTitel({ titelRef, children }: { titelRef: Ref<HTMLHeadingElement>; children: ReactNode }) {
  return (
    <h2 ref={titelRef} tabIndex={-1} className="m-0 mb-3 text-2xl">
      {children}
    </h2>
  );
}

const option =
  'flex cursor-pointer items-start gap-3 border-b border-border-decor px-2 py-4 hover:bg-surface has-[:checked]:bg-surface';

function SchrittModus({
  titelRef,
  modus,
  onModus,
  kapitel,
}: {
  titelRef: Ref<HTMLHeadingElement>;
  modus: Modus;
  onModus: (m: Modus) => void;
  kapitel: Kapitel | null;
}) {
  const wahl = (m: Modus) => ({ value: m, checked: modus === m, onChange: () => onModus(m) });
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="contents">
        <SchrittTitel titelRef={titelRef}>Wie willst du spielen?</SchrittTitel>
      </legend>
      <div className="max-w-3xl border-t border-border-decor">
        <label className={option}>
          <input type="radio" name="modus" {...wahl('FREI')} className="mt-1.5 size-4" />
          <span>
            <span className="block text-lg font-medium">Freies Spiel, Start November 2026</span>
            <span className="block text-muted">
              Echte Regeln und Regionaldaten bis zum Datenstand, danach simuliert. Du bestimmst Tempo und
              Ziel.
            </span>
          </span>
        </label>
        <label className={option}>
          <input type="radio" name="modus" {...wahl('LERNPFAD')} className="mt-1.5 size-4" />
          <span>
            <span className="block text-lg font-medium">Lernpfad, Kapitel für Kapitel</span>
            <span className="block text-muted">
              Kurze Spiele mit festem Start und ein bis zwei Lernzielen. Am Ende siehst du, ob du sie erreicht
              hast.{' '}
              {kapitel
                ? `Als Nächstes: ${kapitel.nummer}, ${kapitel.titel}, ${dauerText(kapitel.dauerMinuten)}.`
                : 'Du hast alle Kapitel abgeschlossen und kannst jedes wiederholen.'}
            </span>
          </span>
        </label>
      </div>
    </fieldset>
  );
}

function Zahl({ titel, children }: { titel: string; children: ReactNode }) {
  return (
    <span className="tabular block gross:text-right">
      <span className="text-muted gross:sr-only">{titel} </span>
      {children}
    </span>
  );
}

function ProfilWerte({ w }: { w: Startwerte }) {
  return (
    <>
      <Zahl titel="Netto">
        {w.nettoSchwankungBp > 0 ? 'im Schnitt ' : ''}
        {ganz(w.nettoMonatCent)}
        {w.nettoSchwankungBp > 0 ? (
          <span className="block text-sm text-muted">
            schwankt bis {formatProzentAusBp(w.nettoSchwankungBp, 0)}
          </span>
        ) : null}
      </Zahl>
      <Zahl titel="Lebenshaltung">
        {ganz(w.lebenshaltungMonatCent)}
        <span className="block text-sm text-muted italic">geschätzt</span>
      </Zahl>
      <Zahl titel="Startkapital">{ganz(w.eigenkapitalCent)}</Zahl>
      <span className="block gross:text-left">
        <span className="text-muted gross:sr-only">Haushalt </span>
        {HAUSHALT_TEXT[w.haushalt]}
      </span>
      <span className="block">
        <span className="text-muted gross:sr-only">Region </span>
        {w.regionName}
      </span>
    </>
  );
}

const SPALTEN = 'gross:grid-cols-[1.25rem_minmax(0,1fr)_8rem_7.5rem_7.5rem_4.5rem_5rem]';

function SchrittProfil({
  titelRef,
  profilId,
  onProfil,
  felder,
  onFelder,
  zeigeFehler,
}: {
  titelRef: Ref<HTMLHeadingElement>;
  profilId: StartprofilId;
  onProfil: (p: StartprofilId) => void;
  felder: EigeneFelder;
  onFelder: (f: EigeneFelder) => void;
  zeigeFehler: boolean;
}) {
  const name = useId();
  return (
    <fieldset className="m-0 border-0 p-0">
      <legend className="contents">
        <SchrittTitel titelRef={titelRef}>Mit welchen Zahlen startest du?</SchrittTitel>
      </legend>
      <p className="mt-0 mb-4 max-w-prose text-muted">
        Netto, Lebenshaltung und Startkapital bestimmen, wie schnell dein Konto wächst. Die Lebenshaltung der
        Vorlagen ist geschätzt.
      </p>
      <div
        aria-hidden
        className={`hidden gap-x-4 border-b border-border-decor px-2 pb-2 text-sm text-muted gross:grid ${SPALTEN}`}
      >
        <span />
        <span>Profil</span>
        <span className="text-right">Netto im Monat</span>
        <span className="text-right">Lebenshaltung</span>
        <span className="text-right">Startkapital</span>
        <span>Haushalt</span>
        <span>Region</span>
      </div>
      <div className="border-t border-border-decor gross:border-t-0">
        {STARTPROFIL_IDS.map((id) => {
          const w = startwerte(id);
          const t = PROFIL_TEXTE[id];
          return (
            <div key={id}>
              <label
                className={`${option} grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 gap-y-1 ${SPALTEN} gross:gap-x-4`}
              >
                <input
                  type="radio"
                  name={name}
                  value={id}
                  checked={profilId === id}
                  onChange={() => onProfil(id)}
                  aria-labelledby={`${name}${id}n`}
                  aria-describedby={`${name}${id}w ${name}${id}k`}
                  className="mt-1.5 size-4"
                />
                <span className="min-w-0">
                  <span id={`${name}${id}n`} className="block text-lg font-medium">
                    {t.name}
                  </span>
                  <span id={`${name}${id}k`} className="block text-sm text-muted">
                    {t.kurz}
                  </span>
                </span>
                {id === 'S6' ? (
                  <span
                    id={`${name}${id}w`}
                    className="col-start-2 text-sm text-muted gross:col-span-5 gross:col-start-3 gross:self-center"
                  >
                    Eigene Werte für Netto, Lebenshaltung, Startkapital, Haushalt und Region.
                  </span>
                ) : (
                  <span
                    id={`${name}${id}w`}
                    className="col-start-2 grid grid-cols-2 gap-x-4 gap-y-1 text-sm mittel:grid-cols-3 gross:contents gross:text-base"
                  >
                    <ProfilWerte w={w} />
                  </span>
                )}
              </label>
              {id === 'S6' && profilId === 'S6' ? (
                <EigeneAngabenFelder felder={felder} onFelder={onFelder} zeigeFehler={zeigeFehler} />
              ) : null}
            </div>
          );
        })}
      </div>
    </fieldset>
  );
}

function EigeneAngabenFelder({
  felder,
  onFelder,
  zeigeFehler,
}: {
  felder: EigeneFelder;
  onFelder: (f: EigeneFelder) => void;
  zeigeFehler: boolean;
}) {
  const regionId = useId();
  const haushaltName = useId();
  const setze = (teil: Partial<EigeneFelder>) => onFelder({ ...felder, ...teil });
  const pruefung = pruefeFelder(felder);
  const eigene = pruefung.angaben;
  const minus = eigene && eigene.lebenshaltungMonatCent > eigene.nettoMonatCent;

  return (
    <div className="border-b border-border-decor bg-surface px-2 pt-4 pb-5 mittel:pl-9">
      <p className="mt-0 mb-4 text-sm text-muted">Deine Zahlen bleiben auf diesem Gerät.</p>
      <div className="grid max-w-3xl gap-x-6 gap-y-2 mittel:grid-cols-3">
        <Zahlenfeld
          label="Netto im Monat"
          wert={felder.netto}
          onChange={(v) => setze({ netto: v })}
          einheit="€"
          min={GRENZEN.netto.min}
          max={GRENZEN.netto.max}
        />
        <Zahlenfeld
          label="Lebenshaltung im Monat"
          wert={felder.lebenshaltung}
          onChange={(v) => setze({ lebenshaltung: v })}
          einheit="€"
          min={GRENZEN.lebenshaltung.min}
          max={GRENZEN.lebenshaltung.max}
          hinweis="Miete, Essen, Versicherungen, Freizeit"
        />
        <Zahlenfeld
          label="Startkapital"
          wert={felder.startkapital}
          onChange={(v) => setze({ startkapital: v })}
          einheit="€"
          min={GRENZEN.startkapital.min}
          max={GRENZEN.startkapital.max}
        />
      </div>
      <div className="mt-2 grid max-w-3xl gap-x-6 gap-y-4 mittel:grid-cols-[auto_minmax(0,1fr)]">
        <fieldset className="m-0 border-0 p-0">
          <legend className="mb-1 p-0 text-sm font-medium">Haushalt</legend>
          <div className="flex gap-4">
            {(['SINGLE', 'PAAR'] as Haushalt[]).map((h) => (
              <label key={h} className="flex min-h-11 cursor-pointer items-center gap-2">
                <input
                  type="radio"
                  name={haushaltName}
                  value={h}
                  checked={felder.haushalt === h}
                  onChange={() => setze({ haushalt: h })}
                  className="size-4"
                />
                {HAUSHALT_TEXT[h]}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label htmlFor={regionId} className="block text-sm font-medium">
            Region
          </label>
          <select
            id={regionId}
            value={felder.regionId}
            onChange={(e) => setze({ regionId: e.target.value })}
            className="mt-1 min-h-11 w-full max-w-sm rounded-bedien border border-border-control bg-raised px-3 text-fg"
          >
            <RegionenOptionen regionen={referenzregionen} />
          </select>
        </div>
      </div>
      {minus ? (
        <p className="mt-3 mb-0 max-w-prose text-sm">
          Deine Lebenshaltung liegt über dem Netto. Das Konto sinkt dann jeden Monat. Du kannst trotzdem
          starten.
        </p>
      ) : null}
      {pruefung.fehler && (zeigeFehler || pruefung.obergrenze) ? (
        <p role={zeigeFehler ? 'alert' : undefined} className="mt-3 mb-0 max-w-prose text-sm text-critical">
          ✕ {pruefung.fehler}
        </p>
      ) : null}
    </div>
  );
}

function SchrittStart({
  titelRef,
  werte,
  profilId,
  leben,
  onLeben,
}: {
  titelRef: Ref<HTMLHeadingElement>;
  werte: Startwerte;
  profilId: StartprofilId;
  leben: boolean;
  onLeben: (v: boolean) => void;
}) {
  const lebenHinweisId = useId();
  const ueberschuss = werte.nettoMonatCent - werte.lebenshaltungMonatCent;
  const geschaetzt = profilId !== 'S6';
  return (
    <section>
      <SchrittTitel titelRef={titelRef}>So startest du</SchrittTitel>
      <div className="grid gap-x-12 gap-y-6 erweitert:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <dl className="m-0 border-t border-border-decor">
          <KontoZeile
            titel="Profil"
            wert={PROFIL_TEXTE[profilId].name}
            wertKlein
            zusatz={`${HAUSHALT_TEXT[werte.haushalt]}, ${werte.regionName}, Start im ${monatLang(startMonat())}`}
          />
          <KontoZeile titel="Startkapital" wert={formatEuro(werte.eigenkapitalCent)} />
          {werte.geerbteEtw ? (
            <KontoZeile
              titel="Im Bestand"
              wert="Geerbte Eigentumswohnung"
              wertKlein
              zusatz="Vermietet und ohne Schulden. Wert und Miete siehst du nach dem Start im Bestand, sie sind geschätzt."
            />
          ) : null}
          <KontoZeile
            titel="Netto im Monat"
            wert={formatEuro(werte.nettoMonatCent)}
            {...(werte.nettoSchwankungBp > 0
              ? { zusatz: `Im Schnitt, schwankt bis ${formatProzentAusBp(werte.nettoSchwankungBp, 0)}.` }
              : {})}
          />
          <KontoZeile
            titel={
              <>
                Lebenshaltung im Monat
                {geschaetzt ? (
                  <span className="ml-2 text-sm font-normal text-muted italic">geschätzt</span>
                ) : null}
              </>
            }
            wert={formatEuro(werte.lebenshaltungMonatCent)}
          />
          <KontoZeile titel="Bleibt im Monat" wert={euro(ueberschuss)} kritisch={ueberschuss < 0} />
        </dl>
        <div>
          <h3 className="m-0 mb-2 font-display text-xl font-semibold">Was dann passiert</h3>
          {folgenvorschau(werte).map((s) => (
            <p key={s} className="mt-0 mb-3 max-w-prose text-lg">
              {s}
            </p>
          ))}
          <p className="m-0 max-w-prose text-sm text-muted">
            Jeder Klick auf „Weiter“ schließt einen Monat ab. Im Markt findest du Angebote, die du prüfen und
            durchrechnen kannst.
          </p>
          <div className="mt-6 border-t border-border-decor pt-3">
            <label className="flex min-h-11 items-center gap-3 text-lg">
              <input
                type="checkbox"
                className="size-5 shrink-0 accent-primary"
                checked={leben}
                onChange={(e) => onLeben(e.target.checked)}
                aria-describedby={lebenHinweisId}
              />
              Dein Leben läuft weiter
            </label>
            <p id={lebenHinweisId} className="m-0 max-w-prose text-sm text-muted">
              Gehalt und Lebenshaltung steigen jeden Januar. Ab dem zweiten Jahr kann etwas dazwischenkommen,
              zum Beispiel Kurzarbeit, eine neue Stelle oder ein kaputtes Auto. Ohne Haken bleibt beides
              gleich. Nach dem Start lässt sich das nicht mehr ändern.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
