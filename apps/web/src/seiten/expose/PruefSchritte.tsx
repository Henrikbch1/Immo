import {
  type AngebotSicht,
  AUFDECKUNGSMATRIX,
  dokumenteSicht,
  type Hilfestufe,
  type MonthIndex,
  PRUEF_ARTEN,
  type PruefArt,
  pruefVorschau,
  type RundgangSicht,
  type Spielstand,
} from '@immo/sim-core';
import { type ReactNode, useMemo, useState } from 'react';
import { Begriff } from '../../komponenten/Begriff.tsx';
import { type DialogOption, Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { knopfPrimaer } from '../../komponenten/knopf.ts';
import { type BefehlErgebnis, useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { euro, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import { dauerText, fertigText, MERKMAL_NAME, PRUEF_NAME } from './ansicht.ts';

const BEFEHL_TYP = {
  BESICHTIGUNG: 'besichtigungBuchen',
  UNTERLAGEN: 'unterlagenAnfordern',
  GUTACHTER: 'gutachterBestellen',
} as const satisfies Record<PruefArt, string>;

function deckAuf(art: PruefArt): string {
  const namen = Object.keys(AUFDECKUNGSMATRIX[art]).map((m) => MERKMAL_NAME[m as keyof typeof MERKMAL_NAME]);
  return namen.join(', ');
}

function kurzAufdeckt(art: PruefArt, haus: boolean, ohneBaulasten = false): ReactNode {
  if (art === 'BESICHTIGUNG')
    return 'Du gehst selbst durch und siehst dir 14 Stellen an: Umgebung, Fläche und was an Heizung, Elektrik, Dach, Fenstern und Wänden auffällt.';
  if (art === 'GUTACHTER')
    return 'Feuchte und Sanierungsbedarf mit Ursache und Kosten. Was er belegt, zählt in der Verhandlung.';
  return (
    <>
      {haus
        ? 'Laufende Kosten, Wohnfläche und Ist-Miete jeder Einheit'
        : 'Hausgeld, Rücklage, Wohnfläche, Ist-Miete, Sonderumlage'}{' '}
      und {ohneBaulasten ? 'Lasten im Grundbuch' : <Begriff id="baulast">Baulast</Begriff>} mit Beleg. Du
      liest die Dokumente selbst. Den Sanierungsbedarf nur grob.
    </>
  );
}

function besichtigtText(r: RundgangSicht): string {
  if (r.offen) return 'Dein Termin ist diesen Monat. Oben beginnst du den Rundgang.';
  const fehlt = r.gesamt - r.gesehen;
  if (fehlt === 0) return 'Besichtigt, alle Stellen angesehen.';
  return `Besichtigt, ${fehlt === 1 ? 'eine Stelle' : `${fehlt} Stellen`} nicht angesehen.`;
}

/** Stand der gelieferten Unterlagen: Du liest selbst, oder deine Checkliste geht sie am Monatsende durch (Z25). */
function unterlagenText(stand: Spielstand, sicht: AngebotSicht, fertig: MonthIndex): string {
  const d = dokumenteSicht(stand, sicht.id);
  // Unterlagen von vor Z25 kamen gleich mit dem Ergebnis.
  if (!d) return `Unterlagen erhalten, Ergebnis im ${monatLang(fertig)}. Es steht in der Tabelle.`;
  if (d.offen)
    return d.dokumente.some((x) => x.gelesen)
      ? 'Unterlagen erhalten. Oben liest du weiter.'
      : 'Unterlagen erhalten. Oben fängst du an zu lesen.';
  return d.selbst
    ? 'Unterlagen selbst gelesen. Was du angestrichen hast, steht in der Tabelle.'
    : 'Unterlagen durchgegangen. Das Ergebnis steht in der Tabelle.';
}

/**
 * Prüfschritte (S-13): je Schritt Kosten und Dauer im Knopf. Gebucht wird über den Entscheidungsdialog (O-04) mit
 * Folgenvorschau; der Befehl läuft über `useBefehl`.
 */
export function PruefSchritte({
  stand,
  sicht,
  hilfestufe,
}: {
  stand: Spielstand;
  sicht: AngebotSicht;
  hilfestufe: Hilfestufe;
}) {
  const befehl = useBefehl();
  const [offen, setOffen] = useState<PruefArt | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [meldung, setMeldung] = useState<{ art: PruefArt; text: string } | null>(null);
  // Die Buchungsmeldung gilt nur, solange der Auftrag läuft; danach steht das Ergebnis in der Tabelle.
  const meldungText = meldung && sicht.laufend.some((l) => l.art === meldung.art) ? meldung.text : null;

  const vorschauen = useMemo(
    () => PRUEF_ARTEN.map((a) => pruefVorschau(stand, sicht.id, a)),
    [stand, sicht.id],
  );

  const buche = (art: PruefArt) => {
    const v = vorschauen.find((x) => x.art === art);
    const ergebnis: BefehlErgebnis = befehl({ typ: BEFEHL_TYP[art], angebotId: sicht.id });
    if (!ergebnis.ok) {
      setFehler(FEHLER_TEXTE[ergebnis.fehler.code]);
      return;
    }
    setFehler(null);
    setOffen(null);
    if (v) {
      setMeldung({
        art,
        text:
          art === 'BESICHTIGUNG'
            ? `Besichtigung gebucht. Dein Termin ist im ${fertigText(stand.uhr.monat, v.dauerMin, v.dauerMax)}.`
            : art === 'UNTERLAGEN'
              ? `Unterlagen angefordert. Die Dokumente kommen ${fertigText(stand.uhr.monat, v.dauerMin, v.dauerMax)}. Du kannst sie selbst lesen oder deiner Checkliste überlassen.`
              : `Gutachter bestellt. Das Ergebnis kommt ${fertigText(stand.uhr.monat, v.dauerMin, v.dauerMax)} in deinen Posteingang.`,
      });
    }
  };

  const giro = stand.konten.giroCent;
  const folgen = {
    BESICHTIGUNG: useVorschau(offen ? { typ: BEFEHL_TYP.BESICHTIGUNG, angebotId: sicht.id } : null),
    UNTERLAGEN: useVorschau(offen ? { typ: BEFEHL_TYP.UNTERLAGEN, angebotId: sicht.id } : null),
    GUTACHTER: useVorschau(offen ? { typ: BEFEHL_TYP.GUTACHTER, angebotId: sicht.id } : null),
  } as const;
  // Im Dialog stehen nur Schritte, die du noch buchen kannst; der angeklickte ist gewählt.
  const optionen: DialogOption[] = vorschauen
    .filter(
      (v) => !sicht.laufend.some((l) => l.art === v.art) && !sicht.erledigt.some((e) => e.art === v.art),
    )
    .map((v) => ({
      id: v.art,
      titel: PRUEF_NAME[v.art].name,
      einmalkosten: v.kostenCent > 0 ? euro(v.kostenCent) : 'keine, der Makler besorgt die Unterlagen',
      zeit: `fertig ${fertigText(stand.uhr.monat, v.dauerMin, v.dauerMax)}`,
      risiko:
        v.kostenCent > 0
          ? 'Die Kosten bleiben gebucht, auch wenn ein anderer Käufer vorher zuschlägt.'
          : 'Ein anderer Käufer kann vorher zuschlagen, dann war nur die Zeit umsonst.',
      lernen: deckAuf(v.art),
      vorschau: folgen[v.art],
      knopf:
        v.kostenCent > 0
          ? `${PRUEF_NAME[v.art].knopf} für ${euro(v.kostenCent, true)}`
          : `${PRUEF_NAME[v.art].knopf}, kostenlos über den Makler`,
      gesperrt: v.fehler ? FEHLER_TEXTE[v.fehler.code] : null,
    }));

  return (
    <section aria-labelledby="pruef-titel">
      <h2 id="pruef-titel" className="mt-0 mb-1 text-xl">
        Prüfen
      </h2>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        Jeder Schritt kostet Zeit und meist Geld und deckt anderes auf. Bei einem Maklerangebot besorgt der
        Makler die Unterlagen kostenlos, er will ja verkaufen. Der Gutachter lohnt sich vor allem, wenn dir
        etwas verdächtig vorkommt. Gebucht wird erst nach deiner Bestätigung.
      </p>
      <p role="status" className="mt-0 mb-3 min-h-0 max-w-prose font-medium empty:hidden">
        {meldungText}
      </p>
      <ul className="m-0 list-none border-t border-border-decor p-0">
        {vorschauen.map((v) => {
          const laufend = sicht.laufend.find((l) => l.art === v.art);
          const fertig = sicht.erledigt.find((e) => e.art === v.art);
          const gesperrt = v.fehler !== null;
          const grundId = `pruef-grund-${v.art}`;
          return (
            <li
              key={v.art}
              className="grid gap-x-6 gap-y-3 border-b border-border-decor py-4 mittel:grid-cols-[minmax(0,1fr)_14rem]"
            >
              <div>
                <h3 className="m-0 text-lg font-semibold">{PRUEF_NAME[v.art].name}</h3>
                <p className="mt-1 mb-0 text-muted">
                  {kurzAufdeckt(v.art, sicht.objektart === 'MFH', sicht.ohneBaulasten)}
                </p>
              </div>
              {laufend ? (
                <p id={grundId} className="m-0 font-medium">
                  {v.art === 'BESICHTIGUNG'
                    ? `Termin gebucht für ${monatLang(laufend.fertig)}.`
                    : v.art === 'UNTERLAGEN'
                      ? `Angefordert, die Dokumente kommen im ${monatLang(laufend.fertig)}.`
                      : `Angefordert, das Ergebnis kommt im ${monatLang(laufend.fertig)}.`}
                </p>
              ) : fertig ? (
                <p id={grundId} className="m-0 font-medium">
                  {fertig.ergebnis === 'FERTIG'
                    ? v.art === 'BESICHTIGUNG' && sicht.rundgang
                      ? besichtigtText(sicht.rundgang)
                      : v.art === 'UNTERLAGEN'
                        ? unterlagenText(stand, sicht, fertig.fertig)
                        : `${PRUEF_NAME[v.art].erledigt}, Ergebnis im ${monatLang(fertig.fertig)}. Es steht in der Tabelle.`
                    : 'Abgebrochen, weil das Angebot nicht mehr verfügbar war.'}
                </p>
              ) : (
                <div>
                  <button
                    type="button"
                    aria-disabled={gesperrt}
                    aria-describedby={gesperrt ? grundId : undefined}
                    onClick={() => {
                      if (gesperrt) return;
                      setFehler(null);
                      setOffen(v.art);
                    }}
                    className={`${knopfPrimaer} w-full flex-col py-2`}
                  >
                    <span>{PRUEF_NAME[v.art].knopf}</span>
                    <span className="tabular text-sm font-normal">
                      {v.kostenCent > 0 ? euro(v.kostenCent, true) : 'kostenlos über den Makler'},{' '}
                      {dauerText(v.dauerMin, v.dauerMax)}
                    </span>
                  </button>
                  {gesperrt && v.fehler ? (
                    <p id={grundId} className="mt-2 mb-0 text-sm text-muted">
                      {FEHLER_TEXTE[v.fehler.code]}
                    </p>
                  ) : null}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {offen ? (
        <Entscheidungsdialog
          key={offen}
          offen
          onSchliessen={() => {
            setOffen(null);
            setFehler(null);
          }}
          titel={
            sicht.objektart === 'MFH' ? 'Wie willst du das Haus prüfen?' : 'Wie willst du die Wohnung prüfen?'
          }
          kopf={`Kontostand ${euro(giro, true)}`}
          kontext={
            (hilfestufe === 1
              ? `Jeder Schritt kostet Geld und Zeit und deckt anderes auf. Die Kosten werden sofort gebucht, das Ergebnis kommt in deinen Posteingang und in die Tabelle ${sicht.objektart === 'MFH' ? 'des Hauses' : 'der Wohnung'}.`
              : 'Jeder Schritt kostet Geld und Zeit und deckt anderes auf.') +
            (sicht.objektart === 'MFH'
              ? ' Bei einem Mehrfamilienhaus prüfen die Unterlagen jede Einheit mit: Das kostet je weiterer Einheit mehr und dauert länger.'
              : '')
          }
          optionen={optionen}
          vorauswahl={offen}
          standardfolge="Ohne Prüfung kennst du nur die Angaben aus dem Exposé. Was du übersiehst, kommt nach dem Kauf als Rechnung. Die Bank fragt nach fehlenden Unterlagen zurück."
          onWaehlen={(id) => buche(id as PruefArt)}
          fehler={fehler}
        />
      ) : null}
    </section>
  );
}
