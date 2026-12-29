import type { WeltLand } from '@immo/sim-core';
import { formatEuro, formatProzentAusBp, formatZahl, gruppiereDeEingabe, parseDeZahl } from '@immo/ui';
import { Link } from '@tanstack/react-router';
import { type ReactNode, useEffect, useId, useState } from 'react';
import { textLink, textLinkZiel } from '../../komponenten/knopf.ts';
import { RegionenOptionen } from '../../komponenten/RegionenOptionen.tsx';
import { landName } from '../../regionen/laender.ts';
import { SPIEL_ID } from '../../shell/navigation.ts';
import {
  hatFilter,
  LANGE_AB,
  landAusSuche,
  landSuche,
  type MarktSuche,
  PLATTFORM_WERTE,
  PREIS_MAX_GRENZE,
  RENDITE_STUFEN,
  SORT_TEXT,
  SORTIERUNGEN,
} from './ansicht.ts';
import { PLATTFORM_ART, PLATTFORM_NAME } from './plattformen.ts';

export interface RegionOption {
  id: string;
  name: string;
  land: WeltLand;
  anzahl: number;
}

/** Aktionen neben der Trefferzahl als Text, damit die erste Zeile der Liste nicht unter den Bildschirmrand rutscht. */
const AKTION = `${textLink} min-h-11 cursor-pointer border-0 bg-transparent p-0`;
const FELD =
  'mt-1 min-h-11 w-full rounded-bedien border border-border-control bg-raised px-3 text-fg fokus-am-rahmen';

/** Entprellter Wert für die Live-Region: Screenreader hören die Trefferzahl erst, wenn die Eingabe ruht. */
function useEntprellt<T>(wert: T, ms: number): T {
  const [w, setW] = useState(wert);
  useEffect(() => {
    const t = setTimeout(() => setW(wert), ms);
    return () => clearTimeout(t);
  }, [wert, ms]);
  return w;
}

/**
 * Filterleiste (S-11, K-10): Region, Höchstpreis, nur neue, Sortierung. Jede Änderung geht in die URL (Deep-Link);
 * die Trefferzahl steht sichtbar und in einer höflichen Live-Region.
 */
export function Filter({
  suche,
  regionen,
  treffer,
  gesamt,
  vorgabe,
  mitBestaetigung,
  onAendere,
  onZuruecksetzen,
  aktion,
}: {
  suche: MarktSuche;
  regionen: readonly RegionOption[];
  treffer: number;
  gesamt: number;
  /** Die Region stammt aus der Vorgabe (deine eigene), nicht aus deiner Wahl. */
  vorgabe: boolean;
  /** Du hast eine gültige Finanzierungsbestätigung, nach der sich filtern lässt. */
  mitBestaetigung: boolean;
  onAendere: (neu: MarktSuche) => void;
  onZuruecksetzen: () => void;
  /** Steht unter der Trefferzahl: die Suche speichern. */
  aktion?: ReactNode;
}) {
  const id = useId();
  // Auf dem Handy bleibt die Filterleiste zu, damit die erste Angebotskarte über der Falz beginnt.
  const [offen] = useState(
    () => typeof window.matchMedia !== 'function' || window.matchMedia('(min-width: 840px)').matches,
  );
  const [preisText, setPreisText] = useState(
    suche.preisMax !== undefined ? gruppiereDeEingabe(String(suche.preisMax)) : '',
  );
  // Zurücksetzen oder Deep-Link von außen: Textfeld nachziehen, aber nicht während der Eingabe überschreiben.
  const [zuletzt, setZuletzt] = useState(suche.preisMax);
  if (zuletzt !== suche.preisMax) {
    setZuletzt(suche.preisMax);
    if (parseDeZahl(preisText) !== suche.preisMax) {
      setPreisText(suche.preisMax !== undefined ? gruppiereDeEingabe(String(suche.preisMax)) : '');
    }
  }

  const weitere = [
    suche.renditeMin,
    suche.plattform,
    suche.bestaetigt,
    suche.nurNeu,
    suche.gesenkt,
    suche.lange,
    suche.traegt,
  ].filter((x) => x !== undefined).length;
  // Offen nur, wenn beim Öffnen der Seite schon einer wirkt (Deep-Link), sonst beginnt die Liste weiter oben.
  const [weitereOffen] = useState(() => weitere > 0);

  const preisZahl = parseDeZahl(preisText);
  const preisFehler =
    preisText.trim() !== '' &&
    (preisZahl === null || !Number.isInteger(preisZahl) || preisZahl <= 0 || preisZahl > PREIS_MAX_GRENZE)
      ? 'Bitte einen Betrag in ganzen Euro eingeben, z. B. 250.000.'
      : null;

  const aenderePreis = (roh: string) => {
    const text = gruppiereDeEingabe(roh, preisText);
    setPreisText(text);
    const z = parseDeZahl(text);
    if (text.trim() === '') onAendere({ ...suche, preisMax: undefined });
    else if (z !== null && Number.isInteger(z) && z > 0 && z <= PREIS_MAX_GRENZE) {
      onAendere({ ...suche, preisMax: z });
    }
  };

  const ansage = useEntprellt(`${formatZahl(treffer)} von ${formatZahl(gesamt)} Angeboten`, 400);
  const land = landAusSuche(suche.region);
  const inLand = land ? regionen.find((r) => r.land === land) : undefined;
  const aktiv = inLand ? { name: landName(inLand.land) } : regionen.find((r) => r.id === suche.region);
  // Nur die Vorgabe wirkt: dann heißt es „in deiner Region“ mit dem Weg zu allen, statt „Aktiv“ mit Zurücksetzen.
  const nurVorgabe = vorgabe && aktiv !== undefined && !hatFilter({ ...suche, region: undefined });

  return (
    <section aria-label="Filter" className="border-t border-border-decor pt-1">
      <details open={offen}>
        <summary className="min-h-11 cursor-pointer py-2 font-medium">Filter und Sortierung</summary>
        <div className="grid grid-cols-1 gap-x-4 gap-y-3 mittel:grid-cols-2">
          <div>
            <label htmlFor={`${id}-region`} className="block text-sm font-medium">
              Region
            </label>
            <select
              id={`${id}-region`}
              className={FELD}
              value={suche.region ?? ''}
              onChange={(e) => onAendere({ ...suche, region: e.target.value || undefined })}
            >
              <option value="">Alle Regionen ({formatZahl(gesamt)})</option>
              <RegionenOptionen
                regionen={regionen}
                text={(r) => `${r.name} (${r.anzahl})`}
                vorLand={(land, name, rs) =>
                  rs.length > 1 ? (
                    <option value={landSuche(land)}>
                      Ganz {name} ({rs.reduce((s, r) => s + r.anzahl, 0)})
                    </option>
                  ) : null
                }
              />
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-preis`} className="block text-sm font-medium">
              Höchstpreis in Euro
            </label>
            <input
              id={`${id}-preis`}
              type="text"
              inputMode="numeric"
              autoComplete="off"
              className={`${FELD} tabular text-right`}
              value={preisText}
              placeholder="kein Limit"
              aria-invalid={preisFehler ? true : undefined}
              aria-describedby={preisFehler ? `${id}-preis-fehler` : undefined}
              onChange={(e) => aenderePreis(e.target.value)}
            />
            {preisFehler ? (
              <p id={`${id}-preis-fehler`} className="mt-1 mb-0 text-sm text-critical">
                Fehler: {preisFehler}
              </p>
            ) : null}
          </div>
          <div>
            <label htmlFor={`${id}-art`} className="block text-sm font-medium">
              Objektart
            </label>
            <select
              id={`${id}-art`}
              className={FELD}
              value={suche.art ?? ''}
              onChange={(e) =>
                onAendere({
                  ...suche,
                  art: e.target.value === 'ETW' || e.target.value === 'MFH' ? e.target.value : undefined,
                })
              }
            >
              <option value="">Wohnungen und Häuser</option>
              <option value="ETW">Eigentumswohnungen</option>
              <option value="MFH">Mehrfamilienhäuser</option>
            </select>
          </div>
          <div>
            <label htmlFor={`${id}-sort`} className="block text-sm font-medium">
              Sortierung
            </label>
            <select
              id={`${id}-sort`}
              className={FELD}
              value={suche.sort ?? 'neu'}
              onChange={(e) => {
                const s = SORTIERUNGEN.find((x) => x === e.target.value) ?? 'neu';
                onAendere({ ...suche, sort: s === 'neu' ? undefined : s });
              }}
            >
              {SORTIERUNGEN.map((s) => (
                <option key={s} value={s}>
                  {SORT_TEXT[s]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <details open={weitereOffen} className="mt-1">
          <summary className="min-h-11 cursor-pointer py-2 font-medium">
            Weitere Filter{weitere > 0 ? ` (${weitere} aktiv)` : ''}
          </summary>
          <div className="grid grid-cols-1 gap-x-4 gap-y-3 mittel:grid-cols-2">
            <div>
              <label htmlFor={`${id}-rendite`} className="block text-sm font-medium">
                Bruttorendite laut Exposé
              </label>
              <select
                id={`${id}-rendite`}
                className={FELD}
                value={suche.renditeMin ?? ''}
                onChange={(e) =>
                  onAendere({ ...suche, renditeMin: e.target.value ? Number(e.target.value) : undefined })
                }
              >
                <option value="">Jede</option>
                {RENDITE_STUFEN.map((r) => (
                  <option key={r} value={r}>
                    Ab {formatProzentAusBp(r, 0)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor={`${id}-plattform`} className="block text-sm font-medium">
                Plattform
              </label>
              <select
                id={`${id}-plattform`}
                className={FELD}
                value={suche.plattform ?? ''}
                onChange={(e) =>
                  onAendere({ ...suche, plattform: PLATTFORM_WERTE.find((p) => p === e.target.value) })
                }
              >
                <option value="">Alle, ohne Doppelte</option>
                {PLATTFORM_WERTE.map((p) => (
                  <option key={p} value={p}>
                    {PLATTFORM_NAME[p]}, {PLATTFORM_ART[p]}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid gap-x-4 mittel:col-span-2 mittel:grid-cols-2">
              {mitBestaetigung ? (
                <label className="flex min-h-11 items-center gap-3">
                  <input
                    type="checkbox"
                    className="size-5 shrink-0 accent-primary"
                    checked={suche.bestaetigt === true}
                    onChange={(e) => onAendere({ ...suche, bestaetigt: e.target.checked ? true : undefined })}
                  />
                  Passt zu meiner Bestätigung
                </label>
              ) : null}
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  checked={suche.traegt === true}
                  onChange={(e) => onAendere({ ...suche, traegt: e.target.checked ? true : undefined })}
                />
                Trägt sich selbst
              </label>
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  checked={suche.nurNeu === true}
                  onChange={(e) => onAendere({ ...suche, nurNeu: e.target.checked ? true : undefined })}
                />
                Nur neue in diesem Monat
              </label>
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  checked={suche.gesenkt === true}
                  onChange={(e) => onAendere({ ...suche, gesenkt: e.target.checked ? true : undefined })}
                />
                Preis gesenkt
              </label>
              <label className="flex min-h-11 items-center gap-3">
                <input
                  type="checkbox"
                  className="size-5 shrink-0 accent-primary"
                  checked={suche.lange === true}
                  onChange={(e) => onAendere({ ...suche, lange: e.target.checked ? true : undefined })}
                />
                Seit {LANGE_AB} Monaten oder länger
              </label>
            </div>
          </div>
          {mitBestaetigung ? null : (
            <p className="mt-1 mb-2 text-sm text-muted">
              Mit einer Finanzierungsbestätigung kannst du nach Angeboten filtern, die deine Bank mitträgt.{' '}
              <Link to="/spiel/$spielId/bank" params={{ spielId: SPIEL_ID }} className={textLinkZiel}>
                Bestätigung holen
              </Link>
            </p>
          )}
        </details>
      </details>

      <div className="mt-1 flex flex-wrap items-center gap-x-5">
        <p className="m-0 font-medium">
          {treffer === 1 ? '1 Angebot' : `${formatZahl(treffer)} Angebote`}
          {nurVorgabe
            ? ` in deiner Region, ${aktiv.name}`
            : hatFilter(suche)
              ? ` von ${formatZahl(gesamt)}`
              : ''}
        </p>
        {nurVorgabe ? (
          <button type="button" onClick={() => onAendere({ ...suche, region: undefined })} className={AKTION}>
            Alle {formatZahl(gesamt)} Angebote zeigen
          </button>
        ) : hatFilter(suche) ? (
          <>
            <p className="m-0 text-sm text-muted">
              Aktiv:{' '}
              {[
                aktiv ? aktiv.name : null,
                suche.preisMax !== undefined
                  ? `bis ${formatEuro(suche.preisMax * 100, { ganz: true })}`
                  : null,
                suche.art ? (suche.art === 'MFH' ? 'Mehrfamilienhäuser' : 'Eigentumswohnungen') : null,
                suche.renditeMin !== undefined
                  ? `ab ${formatProzentAusBp(suche.renditeMin, 0)} Bruttorendite`
                  : null,
                suche.plattform ? PLATTFORM_NAME[suche.plattform] : null,
                suche.nurNeu ? 'nur neue' : null,
                suche.gesenkt ? 'Preis gesenkt' : null,
                suche.lange ? `seit mindestens ${LANGE_AB} Monaten` : null,
                suche.bestaetigt ? 'passt zu deiner Bestätigung' : null,
                suche.traegt ? 'trägt sich selbst' : null,
              ]
                .filter(Boolean)
                .join(', ')}
            </p>
            <button type="button" onClick={onZuruecksetzen} className={AKTION}>
              Alle zurücksetzen
            </button>
          </>
        ) : null}
        {aktion}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {ansage}
      </p>
    </section>
  );
}
