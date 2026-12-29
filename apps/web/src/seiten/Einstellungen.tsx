import { MENTOR } from '@immo/content';
import type { Hilfestufe } from '@immo/sim-core';
import { gespeichertesThema, type Thema, wendeThemaAn } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { useEffect, useRef, useState } from 'react';
import { knopfKritisch, knopfUmriss, textLink } from '../komponenten/knopf.ts';
import { einblenden } from '../mentor/daempfung.ts';
import { mentorSpeicher } from '../mentor/verlauf.ts';
import { spielStore, useSpiel } from '../spiel/app.ts';
import { useBefehl } from '../spiel/hooks.ts';
import { type AbschlussAnzeige, setzeAbschlussAnzeige, useAbschlussAnzeige } from '../spiel/postAnzeige.ts';
import { euro, FEHLER_TEXTE, monatLang, PROFIL_TEXTE } from '../spiel/texte.ts';
import { rueckkehrSpeicher } from './cockpit/rueckkehrSpeicher.ts';
import { BERICHT_MODI } from './monatsbericht/texte.ts';

const THEMEN: { wert: Thema; titel: string; text: string }[] = [
  { wert: 'system', titel: 'Wie das System', text: 'Folgt der Einstellung deines Geräts.' },
  { wert: 'hell', titel: 'Hell', text: 'Heller Hintergrund.' },
  { wert: 'dunkel', titel: 'Dunkel', text: 'Dunkler Hintergrund, eigens abgestimmt.' },
  { wert: 'kontrast', titel: 'Hoher Kontrast', text: 'Stärkere Kontraste und Rahmen.' },
];

/** Rund um Pausen (Z26 T6), gilt für dieses Gerät. */
function Rueckkehr() {
  const v = rueckkehrSpeicher.use();
  return (
    <fieldset className="mt-6 rounded-blatt border border-border-decor p-4">
      <legend className="px-1 text-lg font-semibold">Pausen</legend>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-bedien p-2 hover:bg-surface">
        <input
          type="checkbox"
          checked={v.an}
          onChange={(e) => rueckkehrSpeicher.schreibe({ an: e.target.checked })}
          className="mt-1 size-4 accent-[var(--action-primary)]"
        />
        <span>
          <span className="block font-medium">Zeigen, wo du warst und wo du gut aufhören kannst</span>
          <span className="block text-sm text-muted">
            Nach mehreren Stunden Pause stehen deine letzten drei Entscheidungen im Cockpit. Nach einem Jahr
            oder einer Übergabe steht da, was beim nächsten Mal ansteht.
          </span>
        </span>
      </label>
    </fieldset>
  );
}

/** S-04 Einstellungen: Darstellung und Spielstand. */
export function Einstellungen() {
  const [thema, setThema] = useState<Thema>(gespeichertesThema);

  return (
    <div className="max-w-2xl">
      <h1 className="mt-0 text-3xl font-semibold">Einstellungen</h1>
      <fieldset className="rounded-blatt border border-border-decor p-4">
        <legend className="px-1 text-lg font-semibold">Darstellung</legend>
        <div className="grid gap-2">
          {THEMEN.map((t) => (
            <label
              key={t.wert}
              className="flex min-h-11 cursor-pointer items-start gap-3 rounded-bedien p-2 hover:bg-surface"
            >
              <input
                type="radio"
                name="thema"
                value={t.wert}
                checked={thema === t.wert}
                onChange={() => {
                  setThema(t.wert);
                  wendeThemaAn(t.wert);
                }}
                className="mt-1 size-4 accent-[var(--action-primary)]"
              />
              <span>
                <span className="block font-medium">{t.titel}</span>
                <span className="block text-sm text-muted">{t.text}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Hilfe />
      <Mentor />
      <Rueckkehr />
      <Bericht />
      <PostAbschluss />
      <Spielstand />
    </div>
  );
}

export const HILFESTUFEN: { stufe: Hilfestufe; titel: string; text: string; folge: string }[] = [
  {
    stufe: 1,
    titel: 'Lernmodus',
    text: 'Ausführliche Hinweise zu jedem Feld und jeder Kennzahl.',
    folge:
      'Im Kalkulator und im Exposé erklärt dir jedes Feld, worauf es ankommt. Das Spiel selbst bleibt gleich.',
  },
  {
    stufe: 2,
    titel: 'Standard',
    text: 'Kurze Hinweise, wo sie wirklich helfen.',
    folge: 'Du siehst die kurzen Hinweise unter den Feldern, aber keine ausführlichen Erklärungen.',
  },
  {
    stufe: 3,
    titel: 'Profi',
    text: 'Nur Zahlen und ihre Herkunft.',
    folge: 'Hinweise und Einführungstexte verschwinden. Die Herkunft jeder Zahl bleibt sichtbar.',
  },
];

/** Hilfestufe: wirkt nur auf Hinweise, nie auf Zahlen. Wechsel ist jederzeit umkehrbar. */
function Hilfe() {
  const { stand } = useSpiel();
  const befehl = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  const aktuell = stand?.einstellungen.hilfestufe;
  const folge = HILFESTUFEN.find((h) => h.stufe === aktuell)?.folge;

  return (
    <fieldset
      className="mt-6 rounded-blatt border border-border-decor p-4"
      disabled={!stand}
      aria-describedby="hilfe-folge"
    >
      <legend className="px-1 text-lg font-semibold">Hilfe</legend>
      <div className="grid gap-2">
        {HILFESTUFEN.map((h) => (
          <label
            key={h.stufe}
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-bedien p-2 hover:bg-surface"
          >
            <input
              type="radio"
              name="hilfestufe"
              value={h.stufe}
              checked={aktuell === h.stufe}
              onChange={() => {
                const r = befehl({ typ: 'hilfestufeSetzen', stufe: h.stufe });
                setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
              }}
              className="mt-1 size-4 accent-[var(--action-primary)]"
            />
            <span>
              <span className="block font-medium">{h.titel}</span>
              <span className="block text-sm text-muted">{h.text}</span>
            </span>
          </label>
        ))}
      </div>
      <p id="hilfe-folge" className="mt-3 mb-0 px-1 text-sm" aria-live="polite">
        {fehler ??
          (folge
            ? `Folge: ${folge}`
            : 'Die Hilfestufe gehört zu deinem Spiel. Starte ein Spiel, um sie zu wählen.')}
      </p>
    </fieldset>
  );
}

/**
 * Mentor (03 O-03, Z20 T7): proaktive Hinweise an oder aus, ausgeblendete Themen wieder einschalten. Gilt für dieses
 * Gerät, nicht für den Spielstand; das Panel hinter dem Fragezeichen bleibt immer erreichbar.
 */
function Mentor() {
  const v = mentorSpeicher.use();
  return (
    <fieldset className="mt-6 rounded-blatt border border-border-decor p-4">
      <legend className="px-1 text-lg font-semibold">Mentor</legend>
      <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-bedien p-2 hover:bg-surface">
        <input
          type="checkbox"
          checked={v.an}
          onChange={(e) => mentorSpeicher.aendere((alt) => ({ ...alt, an: e.target.checked }))}
          className="mt-1 size-4 accent-[var(--action-primary)]"
        />
        <span>
          <span className="block font-medium">Hinweise vom Mentor zeigen</span>
          <span className="block text-sm text-muted">
            Kurze Hinweise oben im Inhalt, höchstens einer je Seite. Das Fragezeichen oben rechts öffnet den
            Mentor immer.
          </span>
        </span>
      </label>
      {v.aus.length > 0 ? (
        <>
          <p className="mt-3 mb-1 px-1 font-medium">Ausgeblendete Themen</p>
          <ul className="m-0 list-none p-0">
            {v.aus.map((t) => (
              <li key={t} className="flex min-h-11 flex-wrap items-center justify-between gap-2 px-1">
                <span>{MENTOR.themen[t].titel}</span>
                <button
                  type="button"
                  className={knopfUmriss}
                  onClick={() => mentorSpeicher.aendere((alt) => einblenden(alt, t))}
                >
                  Wieder einschalten
                  <span className="sr-only">: {MENTOR.themen[t].titel}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mt-2 mb-0 px-1 text-sm text-muted">Kein Thema ausgeblendet.</p>
      )}
    </fieldset>
  );
}

/** Monatsbericht: wann er sich von selbst öffnet. Wirkt nur auf die Anzeige, nie auf das Spiel. */
function Bericht() {
  const { stand } = useSpiel();
  const befehl = useBefehl();
  const [fehler, setFehler] = useState<string | null>(null);
  const aktuell = stand?.einstellungen.monatsbericht;
  const folge = BERICHT_MODI.find((m) => m.wert === aktuell)?.text;

  return (
    <fieldset
      className="mt-6 rounded-blatt border border-border-decor p-4"
      disabled={!stand}
      aria-describedby="bericht-folge"
    >
      <legend className="px-1 text-lg font-semibold">Monatsbericht</legend>
      <div className="grid gap-2">
        {BERICHT_MODI.map((m) => (
          <label
            key={m.wert}
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-bedien p-2 hover:bg-surface"
          >
            <input
              type="radio"
              name="monatsbericht"
              value={m.wert}
              checked={aktuell === m.wert}
              onChange={() => {
                const r = befehl({ typ: 'monatsberichtSetzen', modus: m.wert });
                setFehler(r.ok ? null : FEHLER_TEXTE[r.fehler.code]);
              }}
              className="mt-1 size-4 accent-[var(--action-primary)]"
            />
            <span>
              <span className="block font-medium">{m.titel}</span>
              <span className="block text-sm text-muted">{m.text}</span>
            </span>
          </label>
        ))}
      </div>
      <p id="bericht-folge" className="mt-3 mb-0 px-1 text-sm" aria-live="polite">
        {fehler ??
          (folge
            ? `Folge: ${folge}`
            : 'Der Bericht gehört zu deinem Spiel. Starte ein Spiel, um ihn einzustellen.')}
      </p>
    </fieldset>
  );
}

const ABSCHLUSS_MODI: { wert: AbschlussAnzeige; titel: string; text: string }[] = [
  { wert: 'zeigen', titel: 'Anzeigen', text: 'Jeder Monatsabschluss kommt als neue Nachricht.' },
  {
    wert: 'ruhig',
    titel: 'Anzeigen, aber nie als neu',
    text: 'Der Abschluss steht im Posteingang, zählt aber nicht als ungelesen und ist nicht fett.',
  },
  {
    wert: 'aus',
    titel: 'Ausblenden',
    text: 'Der Abschluss fehlt im Posteingang. Den Monatsbericht öffnest du weiter über den Hinweis nach jedem Monat.',
  },
];

/** Monatsabschluss im Posteingang: Vorliebe dieses Geräts, unabhängig vom Spielstand. */
function PostAbschluss() {
  const aktuell = useAbschlussAnzeige();
  return (
    <fieldset className="mt-6 rounded-blatt border border-border-decor p-4">
      <legend className="px-1 text-lg font-semibold">Monatsabschluss im Posteingang</legend>
      <div className="grid gap-2">
        {ABSCHLUSS_MODI.map((m) => (
          <label
            key={m.wert}
            className="flex min-h-11 cursor-pointer items-start gap-3 rounded-bedien p-2 hover:bg-surface"
          >
            <input
              type="radio"
              name="monatsabschluss"
              value={m.wert}
              checked={aktuell === m.wert}
              onChange={() => setzeAbschlussAnzeige(m.wert)}
              className="mt-1 size-4 accent-[var(--action-primary)]"
            />
            <span>
              <span className="block font-medium">{m.titel}</span>
              <span className="block text-sm text-muted">{m.text}</span>
            </span>
          </label>
        ))}
      </div>
      <p className="mt-3 mb-0 px-1 text-sm">
        Gilt für dieses Gerät und alle Spiele darauf. Am Spiel selbst ändert sich nichts.
      </p>
    </fieldset>
  );
}

/** Spiel löschen mit Folgenvorschau direkt am Knopf, ohne Browser-Dialog. */
function Spielstand() {
  const { stand, ladezustand, loeschfehler } = useSpiel();
  const [frage, setFrage] = useState(false);
  const [geloescht, setGeloescht] = useState(false);
  const knopf = useRef<HTMLButtonElement>(null);
  const abgebrochen = useRef(false);

  // Der Knopf „Spiel löschen“ ist während der Frage nicht im DOM; der Fokus kehrt erst nach dem Neuaufbau zurück.
  useEffect(() => {
    if (!frage && abgebrochen.current) {
      abgebrochen.current = false;
      knopf.current?.focus();
    }
  }, [frage]);

  return (
    <section aria-labelledby="spielstand-titel" className="mt-6 rounded-blatt border border-border-decor p-4">
      <h2 id="spielstand-titel" className="m-0 px-1 text-lg">
        Spielstand
      </h2>
      <div className="px-1" aria-live="polite">
        {stand ? (
          <>
            <p className="mt-2 mb-3">
              {PROFIL_TEXTE[stand.meta.profilId].name}, {monatLang(stand.uhr.monat)}, Kontostand{' '}
              <span className="tabular">{euro(stand.konten.giroCent, true)}</span>. Gespeichert auf diesem
              Gerät.
            </p>
            {frage ? (
              <div className="border-l-3 border-critical bg-critical-tint p-3">
                <p className="m-0">
                  Dein Spiel im {monatLang(stand.uhr.monat)} mit Kontostand{' '}
                  {euro(stand.konten.giroCent, true)} wird gelöscht. Das lässt sich nicht rückgängig machen.
                </p>
                <div className="mt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    className={knopfKritisch}
                    onClick={async () => {
                      // Fehler fängt der Store ab und zeigt ihn als Hinweis oben an (`loeschfehler`).
                      const ok = await spielStore.loesche();
                      setFrage(false);
                      setGeloescht(ok);
                    }}
                  >
                    Spiel endgültig löschen
                  </button>
                  <button
                    type="button"
                    className={knopfUmriss}
                    onClick={() => {
                      abgebrochen.current = true;
                      setFrage(false);
                    }}
                  >
                    Abbrechen
                  </button>
                </div>
              </div>
            ) : (
              <button ref={knopf} type="button" className={knopfUmriss} onClick={() => setFrage(true)}>
                Spiel löschen
              </button>
            )}
          </>
        ) : (
          <p className="mt-2 mb-0">
            {loeschfehler
              ? 'Spiel beendet, aber auf diesem Gerät nicht gelöscht. Hinweise dazu stehen oben. '
              : geloescht
                ? 'Spiel gelöscht. '
                : ladezustand === 'laedt'
                  ? 'Spielstand wird geladen. '
                  : 'Kein Spiel gespeichert. '}
            <Link to="/neu" className={textLink}>
              Neues Spiel starten
            </Link>
          </p>
        )}
      </div>
    </section>
  );
}
