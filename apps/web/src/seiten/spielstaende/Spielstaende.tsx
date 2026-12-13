import { pw, spielstandHash } from '@immo/sim-core';
import type { Slot } from '@immo/storage';
import { Link } from '@tanstack/react-router';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { CheckpointListe } from '../../komponenten/CheckpointListe.tsx';
import { Dialog } from '../../komponenten/Dialog.tsx';
import { knopfKritisch, knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { setzePruefsumme } from '../../shell/pruefsumme.ts';
import { spielStore, useSpiel } from '../../spiel/app.ts';
import {
  benenne,
  dateiname,
  dupliziere,
  endgueltigLoeschen,
  exportiereSlot,
  importiereDatei,
  inDenPapierkorb,
  ladeSlot,
  ladeZeilen,
  type SlotZeile,
  speichereAls,
  stelleWiederHer,
  tageImPapierkorb,
} from '../../spiel/spielstaende.ts';
import { euro, LADEFEHLER_TEXTE, monatLang, PROFIL_TEXTE } from '../../spiel/texte.ts';
import { darfLoeschen, IMPORT_TEXT, nameBestaetigt, TYP_TEXT, tageText, teileZeilen } from './ansicht.ts';

const PAPIERKORB_TAGE = pw('speicher.papierkorbTage');

const feld = 'min-h-11 w-full rounded-bedien border border-border-control bg-surface px-3';

function datum(iso: string): string {
  return new Intl.DateTimeFormat('de-DE', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Berlin',
  }).format(new Date(iso));
}

function herunterladen(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

type Frage = { art: 'laden' | 'loeschen'; zeile: SlotZeile } | null;

/** S-03 Spielstände: laden, speichern, umbenennen, duplizieren, exportieren, importieren, löschen mit Papierkorb. */
export function Spielstaende() {
  const { stand, monatsanfang, keyframes, rueckblicke } = useSpiel();
  const [zeilen, setZeilen] = useState<SlotZeile[] | null>(null);
  const [meldung, setMeldung] = useState<{ text: string; fehler: boolean }>({ text: '', fehler: false });
  const [neuerName, setNeuerName] = useState('');
  const [umbenenne, setUmbenenne] = useState<{ slot: Slot; name: string } | null>(null);
  const [frage, setFrage] = useState<Frage>(null);
  const [bestaetigung, setBestaetigung] = useState('');
  const dateiFeld = useRef<HTMLInputElement>(null);
  const nameId = useId();

  const neuLaden = useCallback(async () => {
    await spielStore.gespeichert();
    setZeilen(await ladeZeilen());
  }, []);

  useEffect(() => {
    void neuLaden();
  }, [neuLaden]);

  // Prüfsumme des laufenden Spiels in der Fußzeile (AK-S03-1: nach Export und Import dieselbe).
  useEffect(() => {
    setzePruefsumme(stand ? spielstandHash(stand) : null);
    return () => setzePruefsumme(null);
  }, [stand]);

  const sage = (text: string, fehler = false) => setMeldung({ text, fehler });
  const { aktiv, papierkorb } = teileZeilen(zeilen ?? []);

  const speichern = async () => {
    if (!stand) return;
    const name =
      neuerName.trim() || `${PROFIL_TEXTE[stand.meta.profilId].name}, ${monatLang(stand.uhr.monat)}`;
    await spielStore.gespeichert();
    await speichereAls(name, stand, monatsanfang, keyframes, undefined, rueckblicke);
    setNeuerName('');
    sage(`Gespeichert als „${name}“.`);
    await neuLaden();
  };

  const laden = async (z: SlotZeile) => {
    const r = await ladeSlot(z.slot);
    if (!r.ok) return sage(LADEFEHLER_TEXTE[r.grund === 'KEIN_SPIEL' ? 'SCHEMA' : r.grund], true);
    if (spielStore.get().ladezustand === 'laedt') {
      return sage('Dein laufendes Spiel wird gerade noch geladen. Versuche es gleich noch einmal.', true);
    }
    if (stand && z.stand?.hash !== spielstandHash(stand)) {
      await spielStore.gespeichert();
      await speichereAls(
        `Vor dem Laden: ${monatLang(stand.uhr.monat)}`,
        stand,
        monatsanfang,
        keyframes,
        undefined,
        rueckblicke,
      );
    }
    if (!spielStore.ersetzeSpiel(r.stand, r.monatsanfang ?? null, r.keyframes ?? [], r.rueckblicke ?? [])) {
      return sage('Der Stand ließ sich gerade nicht laden. Versuche es gleich noch einmal.', true);
    }
    sage(`„${z.name}“ ist geladen. Dein bisheriges Spiel liegt als eigener Stand bereit.`);
    await neuLaden();
  };

  const exportieren = async (z: SlotZeile) => {
    const blob = await exportiereSlot(z.slot);
    if (!blob) return sage('Dieser Stand lässt sich nicht lesen und deshalb nicht exportieren.', true);
    herunterladen(blob, dateiname(z.name));
    sage(`„${z.name}“ ist als ${dateiname(z.name)} heruntergeladen.`);
  };

  const dateiGewaehlt = async (datei: File | undefined) => {
    if (!datei) return;
    const name = datei.name.replace(/\.immosave$/i, '') || 'Importierter Stand';
    const r = await importiereDatei(datei, name);
    if (dateiFeld.current) dateiFeld.current.value = '';
    if (!r.ok) return sage(IMPORT_TEXT[r.grund], true);
    sage(
      `„${name}“ ist importiert. Dein laufendes Spiel ist unverändert; lade den Stand, um mit ihm zu spielen.`,
    );
    await neuLaden();
  };

  const duplizieren = async (z: SlotZeile) => {
    const neu = await dupliziere(z.slot, `Kopie von ${z.name}`);
    sage(
      neu ? `„${z.name}“ ist dupliziert.` : 'Dieser Stand lässt sich nicht lesen und nicht duplizieren.',
      !neu,
    );
    await neuLaden();
  };

  const umbenennen = async () => {
    if (!umbenenne?.name.trim()) return;
    await benenne(umbenenne.slot, umbenenne.name.trim());
    setUmbenenne(null);
    sage('Umbenannt.');
    await neuLaden();
  };

  const schliesseFrage = () => {
    setFrage(null);
    setBestaetigung('');
  };

  return (
    <div className="max-w-5xl">
      <h1 className="mt-0 mb-2 text-3xl">Spielstände</h1>
      <p className="mt-0 mb-4 max-w-prose text-muted">
        Hier speicherst du dein Spiel unter einem Namen, holst einen früheren Stand zurück und tauschst
        Spielstände als Datei aus. Alles bleibt auf diesem Gerät.
      </p>
      <p
        role="status"
        aria-live="polite"
        className={`mt-0 mb-4 min-h-6 ${meldung.fehler ? 'font-medium text-critical' : ''}`}
      >
        {meldung.text}
      </p>

      <section aria-labelledby="speichern-titel" className="mb-8 border-t border-border-decor pt-4">
        <h2 id="speichern-titel" className="mt-0 mb-2 text-xl">
          Dieses Spiel speichern unter
        </h2>
        {stand ? (
          <form
            className="flex flex-wrap items-end gap-3"
            onSubmit={(e) => {
              e.preventDefault();
              void speichern();
            }}
          >
            <div className="grow basis-64">
              <label htmlFor={nameId} className="mb-1 block text-sm text-muted">
                Name (freiwillig)
              </label>
              <input
                id={nameId}
                className={feld}
                value={neuerName}
                maxLength={60}
                placeholder={`${PROFIL_TEXTE[stand.meta.profilId].name}, ${monatLang(stand.uhr.monat)}`}
                onChange={(e) => setNeuerName(e.target.value)}
              />
            </div>
            <button type="submit" className={knopfPrimaer}>
              Speichern
            </button>
          </form>
        ) : (
          <p className="m-0 text-muted">Es läuft kein Spiel, das du speichern könntest.</p>
        )}
      </section>

      <CheckpointListe ueberschriftId="checkpoint-titel" />

      <section aria-labelledby="liste-titel" className="mb-8">
        <div className="mb-2 flex flex-wrap items-baseline justify-between gap-3">
          <h2 id="liste-titel" className="m-0 text-xl">
            Deine Spielstände
          </h2>
          <div>
            <input
              ref={dateiFeld}
              id="import-datei"
              type="file"
              accept=".immosave,application/gzip"
              className="sr-only"
              onChange={(e) => void dateiGewaehlt(e.target.files?.[0])}
            />
            <label htmlFor="import-datei" className={`${knopfUmriss} cursor-pointer`}>
              Spielstand importieren (.immosave)
            </label>
          </div>
        </div>
        {zeilen === null ? (
          <p className="text-muted">Deine Spielstände werden gelesen.</p>
        ) : aktiv.length === 0 ? (
          <div className="rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Noch kein Spielstand.</p>
            <p className="mt-1 mb-3 text-muted">Starte ein neues Spiel.</p>
            <Link to="/neu" className={knopfPrimaer}>
              Neues Spiel starten
            </Link>
          </div>
        ) : (
          <ul className="m-0 list-none border-t border-border-decor p-0">
            {aktiv.map((z) => (
              <li key={z.slot} className="border-b border-border-decor py-4">
                {umbenenne?.slot === z.slot ? (
                  <form
                    className="mb-3 flex flex-wrap items-end gap-3"
                    onSubmit={(e) => {
                      e.preventDefault();
                      void umbenennen();
                    }}
                  >
                    <div className="grow basis-64">
                      <label htmlFor={`name-${z.slot}`} className="mb-1 block text-sm text-muted">
                        Neuer Name
                      </label>
                      <input
                        id={`name-${z.slot}`}
                        className={feld}
                        value={umbenenne.name}
                        maxLength={60}
                        // biome-ignore lint/a11y/noAutofocus: Das Feld erscheint auf Wunsch des Spielers, der Fokus soll dorthin.
                        autoFocus
                        onChange={(e) => setUmbenenne({ slot: z.slot, name: e.target.value })}
                        onKeyDown={(e) => e.key === 'Escape' && setUmbenenne(null)}
                      />
                    </div>
                    <button type="submit" className={knopfPrimaer}>
                      Namen speichern
                    </button>
                    <button type="button" className={knopfUmriss} onClick={() => setUmbenenne(null)}>
                      Abbrechen
                    </button>
                  </form>
                ) : (
                  <h3 className="mt-0 mb-1 text-lg">{z.name}</h3>
                )}
                <dl className="m-0 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2 erweitert:grid-cols-4">
                  <Angabe titel="Typ" wert={TYP_TEXT[z.typ]} />
                  {z.stand ? (
                    <>
                      <Angabe
                        titel="Spieldatum"
                        wert={`${monatLang(z.stand.monat as never)}, ${PROFIL_TEXTE[z.stand.profilId].name}`}
                      />
                      <Angabe titel="Nettovermögen" wert={euro(z.stand.nettovermoegenCent, true)} />
                      <Angabe titel="Prüfsumme" wert={z.stand.hash.slice(0, 12)} mono />
                    </>
                  ) : (
                    <div className="sm:col-span-2 erweitert:col-span-3">
                      <dt className="text-muted">Zustand</dt>
                      <dd className="m-0 font-medium text-critical">
                        {z.ladeGrund ? LADEFEHLER_TEXTE[z.ladeGrund] : 'Nicht lesbar.'}
                      </dd>
                    </div>
                  )}
                  <Angabe titel="Gespeichert am" wert={datum(z.gespeichertAm)} />
                </dl>
                <div className="mt-3 flex flex-wrap gap-2">
                  {z.stand ? (
                    <button
                      type="button"
                      className={knopfPrimaer}
                      onClick={() => setFrage({ art: 'laden', zeile: z })}
                    >
                      Laden
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className={knopfUmriss}
                    aria-label={`${z.name} umbenennen`}
                    onClick={() => setUmbenenne({ slot: z.slot, name: z.name })}
                  >
                    Umbenennen
                  </button>
                  {z.stand ? (
                    <>
                      <button
                        type="button"
                        className={knopfUmriss}
                        aria-label={`${z.name} duplizieren`}
                        onClick={() => void duplizieren(z)}
                      >
                        Duplizieren
                      </button>
                      <button
                        type="button"
                        className={knopfUmriss}
                        aria-label={`${z.name} exportieren`}
                        onClick={() => void exportieren(z)}
                      >
                        Exportieren
                      </button>
                    </>
                  ) : null}
                  {darfLoeschen(z) ? (
                    <button
                      type="button"
                      className={knopfUmriss}
                      aria-label={`${z.name} löschen`}
                      onClick={() => setFrage({ art: 'loeschen', zeile: z })}
                    >
                      Löschen
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby="papierkorb-titel" className="mb-8">
        <h2 id="papierkorb-titel" className="mt-0 mb-2 text-xl">
          Papierkorb
        </h2>
        {papierkorb.length === 0 ? (
          <p className="m-0 text-muted">
            Gelöschte Spielstände bleiben hier {PAPIERKORB_TAGE} Tage wiederherstellbar.
          </p>
        ) : (
          <ul className="m-0 list-none border-t border-border-decor p-0">
            {papierkorb.map((z) => (
              <li
                key={z.slot}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-border-decor py-3"
              >
                <div>
                  <p className="m-0 font-medium">{z.name}</p>
                  <p className="m-0 text-sm text-muted">
                    Gelöscht am {datum(z.geloeschtAm as string)}, wiederherstellbar{' '}
                    {tageText(tageImPapierkorb(z.geloeschtAm as string, new Date()))}.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    className={knopfUmriss}
                    aria-label={`${z.name} wiederherstellen`}
                    onClick={async () => {
                      await stelleWiederHer(z.slot);
                      sage(`„${z.name}“ ist wiederhergestellt.`);
                      await neuLaden();
                    }}
                  >
                    Wiederherstellen
                  </button>
                  <button
                    type="button"
                    className={knopfKritisch}
                    aria-label={`${z.name} endgültig löschen`}
                    onClick={async () => {
                      await endgueltigLoeschen(z.slot);
                      sage(`„${z.name}“ ist endgültig gelöscht.`);
                      await neuLaden();
                    }}
                  >
                    Endgültig löschen
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <p className="text-sm text-muted">
        Fehlt dir ein Spiel?{' '}
        <Link to="/neu" className={textLink}>
          Neues Spiel starten
        </Link>
        .
      </p>

      <Dialog
        offen={frage?.art === 'laden'}
        onSchliessen={schliesseFrage}
        titel={frage ? `„${frage.zeile.name}“ laden` : ''}
        fuss={
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={knopfPrimaer}
              data-startfokus
              onClick={async () => {
                const z = frage?.zeile;
                schliesseFrage();
                if (z) await laden(z);
              }}
            >
              Laden
            </button>
            <button type="button" className={knopfUmriss} onClick={schliesseFrage}>
              Abbrechen
            </button>
          </div>
        }
      >
        {frage?.zeile.stand ? (
          <p className="m-0 max-w-prose">
            Du wechselst zum Stand im {monatLang(frage.zeile.stand.monat as never)} mit einem Nettovermögen
            von {euro(frage.zeile.stand.nettovermoegenCent, true)}.
            {stand && frage.zeile.stand.hash !== spielstandHash(stand)
              ? ` Dein laufendes Spiel im ${monatLang(stand.uhr.monat)} wird vorher unter „Vor dem Laden“ gesichert, du verlierst nichts.`
              : ''}
          </p>
        ) : null}
      </Dialog>

      <Dialog
        offen={frage?.art === 'loeschen'}
        onSchliessen={schliesseFrage}
        titel={frage ? `„${frage.zeile.name}“ löschen` : ''}
        fuss={
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className={knopfKritisch}
              aria-disabled={!frage || !nameBestaetigt(bestaetigung, frage.zeile.name)}
              onClick={async () => {
                const z = frage?.zeile;
                if (!z || !nameBestaetigt(bestaetigung, z.name)) return;
                schliesseFrage();
                await inDenPapierkorb(z.slot);
                sage(`„${z.name}“ liegt im Papierkorb und ist ${PAPIERKORB_TAGE} Tage wiederherstellbar.`);
                await neuLaden();
              }}
            >
              In den Papierkorb
            </button>
            <button type="button" className={knopfUmriss} onClick={schliesseFrage}>
              Abbrechen
            </button>
          </div>
        }
      >
        <p className="mt-0 max-w-prose">
          Der Stand kommt in den Papierkorb und bleibt dort {PAPIERKORB_TAGE} Tage wiederherstellbar. Tippe
          zur Bestätigung den Namen ein.
        </p>
        <label htmlFor="loeschen-name" className="mb-1 block text-sm text-muted">
          Name des Spielstands
        </label>
        <input
          id="loeschen-name"
          data-startfokus
          className={feld}
          value={bestaetigung}
          autoComplete="off"
          onChange={(e) => setBestaetigung(e.target.value)}
        />
        <p className="mt-2 mb-0 min-h-5 text-sm text-muted">
          {frage && bestaetigung && !nameBestaetigt(bestaetigung, frage.zeile.name)
            ? `Der Name lautet „${frage.zeile.name}“.`
            : ''}
        </p>
      </Dialog>
    </div>
  );
}

function Angabe({ titel, wert, mono }: { titel: string; wert: string; mono?: boolean }) {
  return (
    <div>
      <dt className="text-muted">{titel}</dt>
      <dd className={`m-0 ${mono ? 'tabular font-mono' : ''}`}>{wert}</dd>
    </div>
  );
}
