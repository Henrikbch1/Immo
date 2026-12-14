import { kapitelPerId, kernLernziel } from '@immo/content';
import { kapitelAbgeschlossen, type LernzielStand, lernzielStand } from '@immo/sim-core';
import { Link } from '@tanstack/react-router';
import { Check, Minus } from 'lucide-react';
import { useEffect } from 'react';
import { knopfPrimaer, knopfUmriss, textLink } from '../../komponenten/knopf.ts';
import { meldeKapitelEnde } from '../../lernpfad/fortschritt.ts';
import { useSeitentitel } from '../../lernpfad/useSeitentitel.ts';
import { useSpiel } from '../../spiel/app.ts';
import { euro } from '../../spiel/texte.ts';

/** Satz zur Begründung eines Lernziels, aus dem Ergebnis des Kerns (Zustand und Protokoll, INV-04). */
export function begruendungText(z: LernzielStand): string {
  const w = z.begruendung.werte;
  switch (z.begruendung.code) {
    case 'LEBENSHALTUNG_BESTAETIGT':
      return `Du hast deine Lebenshaltung von ${euro(w.lebenshaltungCent ?? 0, true)} im Monat bestätigt.`;
    case 'LEBENSHALTUNG_OFFEN':
      return 'Deine Lebenshaltung ist noch eine Schätzung. Bestätige sie im Haushalt.';
    case 'ANTRAG_BEANTWORTET':
      return `Du hast ${w.gestellt ?? 0} ${w.gestellt === 1 ? 'Anfrage' : 'Anfragen'} gestellt, davon ${w.beantwortet === 1 ? 'ist eine' : `sind ${w.beantwortet ?? 0}`} beantwortet.`;
    case 'ANTRAG_OFFEN':
      return 'Es liegt noch keine beantwortete Kreditanfrage vor.';
    case 'OBJEKT_GEKAUFT':
      return w.objekte === 1 ? 'Du besitzt ein Objekt.' : `Du besitzt ${w.objekte ?? 0} Objekte.`;
    case 'OBJEKT_OFFEN':
      return `Du besitzt noch kein Objekt, gebraucht wird mindestens ${w.ziel ?? 1}.`;
    case 'DARLEHEN_LAEUFT':
      return 'Ein Darlehen ist ausgezahlt und läuft.';
    case 'DARLEHEN_OFFEN':
      return 'Es ist noch kein Darlehen ausgezahlt.';
    case 'MIETVERTRAG_LAEUFT':
      return 'Ein Mietvertrag läuft.';
    case 'MIETVERTRAG_OFFEN':
      return 'Es läuft noch kein Mietvertrag.';
    case 'KAUTION_TREUHAND':
      return `Eine Kaution von ${euro(w.kautionCent ?? 0, true)} liegt getrennt vom Giro auf dem Treuhandkonto.`;
    case 'KAUTION_OFFEN':
      return 'Es liegt noch keine Kaution auf dem Treuhandkonto.';
    case 'GEPRUEFT_VOR_KAUF':
      return 'Vor deinem Kaufangebot hast du das Objekt besichtigt und Unterlagen angefordert.';
    case 'PRUEFUNG_OFFEN':
      return `Vor dem Kaufangebot fehlt noch: ${w.besichtigt ? '' : 'Besichtigung'}${!w.besichtigt && !w.unterlagen ? ' und ' : ''}${w.unterlagen ? '' : 'Unterlagen anfordern'}.`;
    case 'ZINS_LANG_FEST':
      return `Dein längstes Darlehen hat ${w.laengste ?? 0} Jahre Zinsbindung, gebraucht waren mindestens ${w.ziel ?? 0}.`;
    case 'ZINS_KURZ_FEST':
      return (w.laengste ?? 0) === 0
        ? `Es läuft noch kein Darlehen. Gebraucht wird eines mit mindestens ${w.ziel ?? 0} Jahren Zinsbindung.`
        : `Dein längstes Darlehen hat ${w.laengste} Jahre Zinsbindung, gebraucht werden mindestens ${w.ziel ?? 0}.`;
    case 'NKA_ZUGEGANGEN':
      return (w.saldoCent ?? 0) >= 0
        ? `Deine Abrechnung für ${w.jahr} ist rechtzeitig zugegangen, mit einer Nachzahlung von ${euro(w.saldoCent ?? 0, true)}.`
        : `Deine Abrechnung für ${w.jahr} ist rechtzeitig zugegangen, mit einem Guthaben von ${euro(-(w.saldoCent ?? 0), true)} für deinen Mieter.`;
    case 'NKA_OFFEN':
      return 'Es ist noch keine Abrechnung bei deinem Mieter angekommen.';
    case 'STEUER_BESCHEID':
      return (w.saldoCent ?? 0) <= 0
        ? `Der Bescheid für ${w.jahr} ist da, mit einer Erstattung von ${euro(-(w.saldoCent ?? 0), true)}.`
        : `Der Bescheid für ${w.jahr} ist da, mit einer Nachzahlung von ${euro(w.saldoCent ?? 0, true)}.`;
    case 'STEUER_OFFEN':
      return (w.erklaert ?? 0) > 0
        ? 'Deine Erklärung ist abgegeben, der Bescheid steht noch aus.'
        : 'Du hast noch keine Steuererklärung abgegeben.';
    case 'ERHOEHUNG_WIRKT':
      return `Die neue Kaltmiete von ${euro(w.mieteCent ?? 0)} gilt.`;
    case 'ERHOEHUNG_VERLANGT':
      return `Du hast ${euro(w.betragCent ?? 0)} Kaltmiete verlangt. Die Antwort deines Mieters steht noch aus.`;
    case 'ERHOEHUNG_ABGELEHNT':
      return `Dein Mieter hat die Erhöhung auf ${euro(w.betragCent ?? 0)} abgelehnt. Es bleibt die Klage auf Zustimmung.`;
    case 'ERHOEHUNG_OFFEN':
      return 'Du hast noch keine Mieterhöhung nach der Vergleichsmiete verlangt.';
    default:
      return z.erreicht ? 'Erreicht.' : 'Noch nicht erreicht.';
  }
}

const gemeldet = new Set<string>();

/** Kapitel-Ende (S-33): Lernziele mit Begründung, Rückblick-Fragen, Musterlösung und „Wiederholen“. */
export function KapitelEnde({ kapitelId }: { kapitelId: string }) {
  const k = kapitelPerId(kapitelId);
  useSeitentitel(k ? `${k.nummer}: Abschluss` : 'Abschluss');
  const { stand } = useSpiel();
  const laeuftHier = Boolean(k && stand?.meta.szenario?.id === k.szenario);
  const ziele = k ? k.lernziele.map(kernLernziel) : [];
  const stande = stand && k && laeuftHier ? lernzielStand(stand, ziele) : null;
  const fertig = stand && stande ? kapitelAbgeschlossen(stand, ziele) : false;

  useEffect(() => {
    // Nur ein beendeter Lauf zählt (alle Ziele erreicht oder Szenario-Ende); ein Blick mitten im Kapitel meldet nichts.
    if (!k || !stande || !fertig) return;
    const schluessel = `${k.id}|${stande.map((z) => `${z.id}${z.erreicht}`).join()}`;
    if (gemeldet.has(schluessel)) return;
    gemeldet.add(schluessel);
    meldeKapitelEnde(
      k.id,
      stande.filter((z) => z.erreicht).map((z) => z.id),
      stande.every((z) => z.erreicht),
    );
  }, [k, stande, fertig]);

  if (!k) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">Kapitel {kapitelId}</h1>
        <Link to="/lernpfad" className={textLink}>
          Zum Lernpfad
        </Link>
      </div>
    );
  }
  if (!stande) {
    return (
      <div className="max-w-2xl">
        <h1 className="mt-0 text-3xl">
          {k.nummer}: {k.titel}
        </h1>
        <div className="mt-6 rounded-blatt border border-dashed border-border-control p-6">
          <p className="m-0 text-lg font-medium">Kein Lauf dieses Kapitels aktiv</p>
          <p className="mt-1 mb-3 text-muted">
            Der Abschluss steht nach einem Lauf von {k.nummer} bereit. Beginne das Kapitel, spiele es durch,
            und komme dann hierher.
          </p>
          <Link to="/lernpfad/$kapitel" params={{ kapitel: k.id }} className={knopfPrimaer}>
            Zum Kapitel
          </Link>
        </div>
      </div>
    );
  }
  const erreicht = stande.filter((z) => z.erreicht).length;
  return (
    <div className="max-w-3xl">
      <nav aria-label="Brotkrume" className="text-sm">
        <Link
          to="/lernpfad"
          className="inline-flex min-h-11 items-center text-primary underline hover:no-underline"
        >
          Lernpfad
        </Link>
      </nav>
      <h1 className="mt-2 mb-1 text-3xl">
        {k.nummer}: {fertig && erreicht === stande.length ? 'Geschafft' : 'Abschluss'}
      </h1>
      <p className="mt-0 text-lg text-muted" role="status">
        {erreicht} von {stande.length} Lernzielen erreicht.
        {erreicht < stande.length
          ? ' Das ist kein Scheitern: du siehst unten, was noch fehlt, und kannst das Kapitel wiederholen.'
          : ''}
      </p>

      <section aria-labelledby="ziele" className="mt-4 border-t border-border-decor pt-3">
        <h2 id="ziele" className="mt-0 mb-2 text-xl">
          Deine Lernziele
        </h2>
        <ul className="m-0 list-none p-0">
          {stande.map((z) => {
            const ziel = k.lernziele.find((l) => l.id === z.id);
            return (
              <li key={z.id} className="flex gap-3 border-b border-border-decor py-3">
                {z.erreicht ? (
                  <Check aria-hidden size={20} className="mt-0.5 shrink-0 text-positive" />
                ) : (
                  <Minus aria-hidden size={20} className="mt-0.5 shrink-0 text-muted" />
                )}
                <div>
                  <p className="m-0 font-medium">
                    {ziel?.titel ?? z.id}: {z.erreicht ? 'erreicht' : 'noch nicht erreicht'}
                  </p>
                  <p className="mt-0.5 mb-0 text-muted">{begruendungText(z)}</p>
                </div>
              </li>
            );
          })}
        </ul>
      </section>

      {k.debriefFragen.length > 0 ? (
        <section aria-labelledby="rueckblick" className="mt-6">
          <h2 id="rueckblick" className="mt-0 mb-2 text-xl">
            Rückblick
          </h2>
          <p className="mt-0 text-muted">Drei Minuten für dich, ohne Wertung:</p>
          <ol className="m-0 max-w-prose list-decimal pl-5">
            {k.debriefFragen.map((q) => (
              <li key={q} className="py-1">
                {q}
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/lernpfad/$kapitel/loesung" params={{ kapitel: k.id }} className={knopfPrimaer}>
          Musterlösung ansehen
        </Link>
        <Link to="/lernpfad/$kapitel" params={{ kapitel: k.id }} className={knopfUmriss}>
          Wiederholen
        </Link>
        <Link to="/lernpfad" className={knopfUmriss}>
          Zurück zum Lernpfad
        </Link>
      </div>
    </div>
  );
}
