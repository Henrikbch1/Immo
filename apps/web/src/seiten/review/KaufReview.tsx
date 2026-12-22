import { type Kennzahl as KennzahlT, kaufReview } from '@immo/sim-core';
import { formatZahl } from '@immo/ui';
import { Link, useParams } from '@tanstack/react-router';
import { CloudRain, Signpost, Sun, TrendingUp } from 'lucide-react';
import { useMemo, useState } from 'react';
import { ErklaerKarte } from '../../komponenten/ErklaerKarte.tsx';
import { knopfPrimaer, knopfUmriss, textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { useSpiel } from '../../spiel/app.ts';
import { useBefehl } from '../../spiel/hooks.ts';
import { objektName } from '../../spiel/namen.ts';
import { euro, euroMitVorzeichen, FEHLER_TEXTE, monatLang } from '../../spiel/texte.ts';
import {
  ART_TEXT,
  annahmenVorschlag,
  LERNFRAGE_TEXT,
  NOTIZ_MAX,
  POSTEN_TEXT,
  sortiereZeilen,
  URSACHE_TEXT,
} from './ansicht.ts';

const ART_ICON = { ENTSCHEIDUNG: Signpost, PECH: CloudRain, GLUECK: Sun, MARKT: TrendingUp } as const;

function wertText(k: KennzahlT, leerstand: boolean): string {
  return leerstand
    ? `${formatZahl(k.wert)} ${k.wert === 1 ? 'Monat' : 'Monate'}`
    : euroMitVorzeichen(k.wert, true);
}

/** S-42 Kauf-Review: deine Erwartung beim Kauf gegen das Ist der ersten Monate, mit Ursache und Lernfrage. */
export function KaufReview() {
  const [annahmenFertig, setAnnahmenFertig] = useState(false);
  const { objektId } = useParams({ strict: false }) as { objektId: string };
  const { stand, ladezustand } = useSpiel();
  const befehl = useBefehl();
  const [erklaerung, setErklaerung] = useState<string | null>(null);
  const [notiz, setNotiz] = useState('');
  const [fehler, setFehler] = useState<string | null>(null);
  const [fertig, setFertig] = useState(false);
  const r = useMemo(
    () => (stand && Object.hasOwn(stand.objekte, objektId) ? kaufReview(stand, objektId) : null),
    [stand, objektId],
  );
  const eintrag = stand?.review[objektId];

  if (!stand || !r || !eintrag) {
    return (
      <div className="max-w-4xl">
        <h1 className="mt-0 text-3xl">Rückblick auf deinen Kauf</h1>
        {ladezustand === 'laedt' ? (
          <p className="text-muted">Dein Spielstand wird geladen.</p>
        ) : (
          <div className="mt-3 rounded-blatt border border-dashed border-border-control p-6">
            <p className="m-0 text-lg font-medium">Zu diesem Objekt gibt es keinen Rückblick</p>
            <p className="mt-1 text-muted">Prüfe den Link oder öffne deinen Bestand.</p>
            <Link to="/spiel/$spielId/bestand" params={{ spielId: SPIEL_ID }} className={knopfPrimaer}>
              Zum Bestand
            </Link>
          </div>
        )}
      </div>
    );
  }

  const zeilen = sortiereZeilen(r);
  const kennzahlen = Object.fromEntries(
    zeilen.flatMap((z) => [z.erwartet, z.ist]).map((k) => [k.schluessel, k]),
  );
  const lern = LERNFRAGE_TEXT[r.lernfrage];
  const frueh = stand.uhr.monat < eintrag.faellig;
  const abgeschlossen = r.gesehen || fertig;

  const abschliessen = () => {
    const antwort = befehl({
      typ: 'kaufReviewAbschliessen',
      objektId,
      ...(notiz.trim() ? { notiz: notiz.trim() } : {}),
    });
    if (antwort.ok) {
      if (notiz.trim()) befehl({ typ: 'tagebuchNotiz', text: notiz.trim(), objektId });
      setFehler(null);
      setFertig(true);
    } else setFehler(FEHLER_TEXTE[antwort.fehler.code]);
  };
  const flaecheM2 =
    Object.values(stand.einheiten)
      .filter((e) => e.objektId === objektId)
      .reduce((a, e) => a + e.flaecheM2x100, 0) / 100;
  const vorschlag = annahmenVorschlag(r, flaecheM2, stand.einstellungen.annahmen);
  const uebernehmen = () => {
    const antwort = befehl({
      typ: 'annahmenUebernehmen',
      annahmen: Object.fromEntries(vorschlag.map((v) => [v.feld, v.wert])),
    });
    if (antwort.ok) setAnnahmenFertig(true);
    else setFehler(FEHLER_TEXTE[antwort.fehler.code]);
  };

  return (
    <div className="max-w-4xl">
      <p className="mt-0 mb-1 text-sm">
        <ObjektLink objektId={objektId} className={textLinkZiel}>
          {objektName(stand, objektId)}
        </ObjektLink>
      </p>
      <h1 className="mt-0 mb-1 text-3xl">Rückblick auf deinen Kauf</h1>
      <p className="mt-0 mb-4 max-w-prose text-muted">
        {frueh
          ? `Der Rückblick ist ab ${monatLang(eintrag.faellig)} vollständig. Bis dahin siehst du den Stand nach ${r.monate} ${r.monate === 1 ? 'Monat' : 'Monaten'}.`
          : `Ist aus deinem Hauptbuch, gemittelt über ${r.monate} ${r.monate === 1 ? 'Monat' : 'Monaten'} seit der Übergabe.`}
      </p>

      {r.erwartungText ? (
        <section aria-labelledby="erw-titel" className="mb-6">
          <h2 id="erw-titel" className="mt-0 mb-1 text-lg">
            Was du beim Kauf geschrieben hast
          </h2>
          <blockquote className="m-0 max-w-prose border-l-2 border-border-decor pl-3">
            {r.erwartungText}
          </blockquote>
        </section>
      ) : null}

      <div className="overflow-x-auto">
        <table className="w-full border-collapse text-left">
          <caption className="sr-only">Erwartet gegen tatsächlich, mit Ursache der Abweichung</caption>
          <thead>
            <tr className="border-b border-border-control text-sm text-muted">
              <th scope="col" className="py-2 pr-3 font-medium">
                Posten
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Erwartet
              </th>
              <th scope="col" className="py-2 pr-3 text-right font-medium">
                Tatsächlich
              </th>
              <th scope="col" className="py-2 font-medium">
                Ursache
              </th>
            </tr>
          </thead>
          <tbody>
            {zeilen.map((z) => {
              const leer = z.posten === 'LEERSTAND';
              return (
                <tr key={z.posten} className="border-b border-border-decor align-top">
                  <th scope="row" className="py-2 pr-3 font-normal">
                    {POSTEN_TEXT[z.posten]}
                  </th>
                  <td className="tabular py-2 pr-3 text-right">
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      className={textLink}
                      onClick={() => setErklaerung(z.erwartet.schluessel)}
                    >
                      {wertText(z.erwartet, leer)}
                    </button>
                  </td>
                  <td className="tabular py-2 pr-3 text-right">
                    <button
                      type="button"
                      aria-haspopup="dialog"
                      className={textLink}
                      onClick={() => setErklaerung(z.ist.schluessel)}
                    >
                      {wertText(z.ist, leer)}
                    </button>
                  </td>
                  <td className="py-2 text-sm">
                    {z.ursache ? (
                      <>
                        {z.art ? (
                          <span className="inline-flex items-center gap-1 font-medium">
                            {(() => {
                              const Icon = ART_ICON[z.art];
                              return <Icon aria-hidden size={16} strokeWidth={1.75} />;
                            })()}
                            {ART_TEXT[z.art]}:
                          </span>
                        ) : null}{' '}
                        {URSACHE_TEXT[z.ursache]}
                      </>
                    ) : (
                      <span className="text-muted">Keine nennenswerte Abweichung.</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-sm text-muted">
        Gekauft hast du mit einem Cashflow von{' '}
        {euro(zeilen.find((z) => z.posten === 'CF_VOR_STEUERN')?.erwartet.wert ?? 0, true)} im Monat vor
        Steuern.
      </p>

      <section aria-labelledby="lern-titel" className="mt-8">
        <h2 id="lern-titel" className="mt-0 mb-1 text-lg">
          {lern.titel}
        </h2>
        <p className="mt-0 max-w-prose">{lern.text}</p>
      </section>

      <section aria-labelledby="annahmen-titel" className="mt-8">
        <h2 id="annahmen-titel" className="mt-0 mb-1 text-lg">
          Annahmen für künftige Käufe
        </h2>
        {vorschlag.length === 0 ? (
          <p className="m-0 max-w-prose">
            Mietausfall und Hausgeld lagen nah an deiner Rechnung. Es gibt nichts anzupassen.
          </p>
        ) : annahmenFertig ? (
          <p role="status" className="m-0 max-w-prose">
            Übernommen. Der Kalkulator rechnet bei neuen Angeboten mit diesen Werten; ändern kannst du sie
            dort jederzeit.
          </p>
        ) : (
          <>
            <p className="mt-0 max-w-prose">
              Wenn du willst, rechnet der Kalkulator bei neuen Angeboten mit den Werten aus diesem Jahr.
            </p>
            <table className="mb-3 text-sm">
              <caption className="sr-only">Folgen: bisherige und künftige Annahmen</caption>
              <thead>
                <tr className="text-left text-muted">
                  <th scope="col" className="py-1 pr-6 font-normal">
                    Annahme
                  </th>
                  <th scope="col" className="py-1 pr-6 font-normal">
                    Bisher
                  </th>
                  <th scope="col" className="py-1 font-normal">
                    Künftig
                  </th>
                </tr>
              </thead>
              <tbody>
                {vorschlag.map((v) => (
                  <tr key={v.feld} className="border-t border-border-decor">
                    <th scope="row" className="py-1 pr-6 text-left font-normal">
                      {v.titel}
                    </th>
                    <td className="tabular py-1 pr-6">{v.bisher}</td>
                    <td className="tabular py-1 font-medium">{v.kuenftig}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <button type="button" className={knopfUmriss} onClick={uebernehmen}>
              Annahmen übernehmen
            </button>
          </>
        )}
      </section>

      <section aria-labelledby="notiz-titel" className="mt-8">
        <h2 id="notiz-titel" className="mt-0 mb-1 text-lg">
          Notiz ins Tagebuch
        </h2>
        {abgeschlossen ? (
          <p role="status" className="m-0 max-w-prose">
            {r.notiz ? `Deine Notiz: ${r.notiz}` : 'Du hast den Rückblick abgeschlossen.'}
          </p>
        ) : (
          <div className="grid max-w-prose gap-2">
            <label htmlFor="review-notiz" className="text-sm text-muted">
              Was nimmst du für den nächsten Kauf mit? (freiwillig)
            </label>
            <textarea
              id="review-notiz"
              rows={3}
              maxLength={NOTIZ_MAX}
              value={notiz}
              onChange={(e) => setNotiz(e.target.value)}
              className="rounded-bedien border border-border-control bg-surface p-2"
            />
            <p role="alert" className="m-0 min-h-5 text-sm font-medium text-critical">
              {fehler}
            </p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={knopfPrimaer} onClick={abschliessen}>
                Rückblick abschließen
              </button>
              <ObjektLink objektId={objektId} className={knopfUmriss}>
                Zurück zum Objekt
              </ObjektLink>
            </div>
          </div>
        )}
      </section>

      <ErklaerKarte kennzahlen={kennzahlen} start={erklaerung} onClose={() => setErklaerung(null)} />
    </div>
  );
}
