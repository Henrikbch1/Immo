import {
  type Parameter as DatenParameter,
  type Marktwert,
  marktwerte,
  referenzregionFuer,
  regionaleQuellen,
} from '@immo/data';
import {
  DESTATIS_VERMERK,
  dichteJeQkm,
  type Gebiet,
  type GebieteIndex,
  herleitungDichte,
  VG250_DATENSATZ,
} from '@immo/geo';
import { formatEuro, formatProzentAusBp, formatZahl } from '@immo/ui';
import { type Ref, useMemo, useState } from 'react';
import { formatDatum } from '../daten/aufbereitung.ts';
import { formatDichte, formatFlaecheQkm } from '../regionen/dichte.ts';
import { grunderwerbsteuer, hebesatzSpanne, realsteuerDesLandes, statusAusDaten } from '../regionen/land.ts';
import { mietrechtAnzeige } from '../regionen/mietrecht.ts';
import { EBENE_TEXT } from '../regionen/tabelle.ts';
import { type Herkunft, HerkunftKarte } from './HerkunftKarte.tsx';
import { Kennzahl } from './Kennzahl.tsx';

const NBSP = ' ';
const JE_QM = `${NBSP}je${NBSP}m²`;
const EINWOHNER_QUELLE = `${DESTATIS_VERMERK}. Bereitgestellt vom BKG im Datensatz ${VG250_DATENSATZ.name}.`;

function quelleTitel(id: string): string {
  return regionaleQuellen.find((q) => q.quelle_id === id)?.titel ?? id;
}

/** Kachel ohne Wert: „nicht erfasst“ mit Erklärung, ohne Erklär-Karte. */
function OhneWert({ titel, text }: { titel: string; text: string }) {
  return (
    <div className="rounded-blatt border border-border-decor bg-raised p-4">
      <dt className="text-sm font-medium text-muted">{titel}</dt>
      <dd className="m-0">
        <span className="block text-lg font-semibold">nicht erfasst</span>
        <span className="mt-1 block text-sm text-muted">{text}</span>
      </dd>
    </div>
  );
}

function marktHerkunft(m: Marktwert, titel: string, wert: string): Herkunft {
  const spanne =
    m.spanne && m.spanne.min !== m.spanne.max
      ? `Spanne ${formatEuro(m.spanne.min)} bis ${formatEuro(m.spanne.max)}${JE_QM}.`
      : '';
  return {
    titel,
    wert,
    aussage: `${m.segment}${m.bezugsjahr ? `, Bezugsjahr ${m.bezugsjahr}` : ''}. ${spanne}`.trim(),
    status: statusAusDaten(m.status),
    quelle: quelleTitel(m.quelleId),
    stand: formatDatum(m.stand),
    ...(m.hinweis ? { hinweis: `${m.hinweis}${m.luecke ? ` Lücke ${m.luecke}.` : ''}` } : {}),
  };
}

/** Kennzahl mit Landesdurchschnitt eines Hebesatzes (Basispunkte), Herkunft in der Erklär-Karte. */
function LandesDurchschnitt({
  titel,
  aussage,
  parameter,
  onErklaeren,
}: {
  titel: string;
  aussage: string;
  parameter: DatenParameter;
  onErklaeren: (h: Herkunft) => void;
}) {
  const wert = formatProzentAusBp(parameter.wert, 0);
  const status = statusAusDaten(parameter.status);
  const quelle = quelleTitel(parameter.quellen[0] ?? '');
  return (
    <Kennzahl
      titel={titel}
      wert={wert}
      status={status}
      quelle={quelle}
      onErklaeren={() =>
        onErklaeren({
          titel,
          wert,
          aussage,
          status,
          quelle,
          stand: parameter.stand ? formatDatum(parameter.stand) : 'unbekannt',
          ...(parameter.herleitung
            ? { hinweis: `${parameter.herleitung}${parameter.luecke ? ` Lücke ${parameter.luecke}.` : ''}` }
            : {}),
        })
      }
    />
  );
}

/** Regionen-Profil S-38 (einfache Form, Z4): Brotkrumen, Kennzahlen mit Herkunft, Mietrecht. */
export function RegionProfil({
  index,
  gebiet,
  stichtag,
  onWaehle,
  titelRef,
}: {
  index: GebieteIndex;
  gebiet: Gebiet | undefined;
  stichtag: string;
  onWaehle: (ars: string | undefined) => void;
  titelRef?: Ref<HTMLHeadingElement>;
}) {
  const [herkunft, setHerkunft] = useState<Herkunft | null>(null);
  const vorfahren = gebiet ? index.vorfahren(gebiet.ars) : [];
  const mietrecht = useMemo(
    () => (gebiet ? mietrechtAnzeige(index, gebiet, stichtag) : undefined),
    [index, gebiet, stichtag],
  );

  const deutschland = useMemo(() => {
    const laender = index.liste.filter((g) => g.ebene === 'land');
    return {
      einwohner: laender.reduce((s, g) => s + g.einwohner, 0),
      flaecheHa: laender.reduce((s, g) => s + g.flaecheHa, 0),
    };
  }, [index]);
  const basis = gebiet ?? deutschland;

  const referenz = gebiet ? referenzregionFuer(gebiet.ars) : undefined;
  const markt = referenz ? marktwerte.filter((m) => m.regionId === referenz.id) : [];
  const kaufpreis = markt.find((m) => m.kennzahl === 'etwKaufpreis');
  const miete = markt.find((m) => m.kennzahl === 'angebotsmiete');
  const grest = gebiet ? grunderwerbsteuer(gebiet.ars) : undefined;
  const hebesatz = gebiet ? hebesatzSpanne(gebiet.ars) : undefined;
  const realsteuer = gebiet ? realsteuerDesLandes(gebiet.ars) : undefined;
  const landName = gebiet?.ebene === 'land' ? gebiet.name : vorfahren[0]?.name;
  const stand = formatDatum(index.stand);

  const einwohnerText = formatZahl(basis.einwohner);
  const flaecheText = formatFlaecheQkm(basis.flaecheHa);
  const dichteText = formatDichte(dichteJeQkm(basis));
  const h = herleitungDichte(basis);

  return (
    <section aria-labelledby="profil-titel" className="min-w-0">
      <nav aria-label="Gebietspfad">
        <ol className="m-0 flex list-none flex-wrap items-center gap-x-1 gap-y-1 p-0 text-sm">
          {[undefined, ...vorfahren].map((v, i) => (
            <li key={v?.ars ?? 'de'} className="flex items-center gap-1">
              {i > 0 ? (
                <span aria-hidden className="text-muted">
                  /
                </span>
              ) : null}
              <button
                type="button"
                onClick={() => onWaehle(v?.ars)}
                className="min-h-11 rounded-bedien px-1 text-primary underline hover:no-underline"
              >
                {v ? v.name : 'Deutschland'}
              </button>
            </li>
          ))}
          {gebiet ? (
            <li className="flex items-center gap-1">
              <span aria-hidden className="text-muted">
                /
              </span>
              <span aria-current="page" className="px-1 font-semibold">
                {gebiet.name}
              </span>
            </li>
          ) : null}
        </ol>
      </nav>

      <h2 id="profil-titel" ref={titelRef} tabIndex={-1} className="mt-1 mb-0 text-2xl font-semibold">
        {gebiet ? gebiet.name : 'Deutschland'}
      </h2>
      <p className="mt-1 text-muted">
        {gebiet ? `${gebiet.bez}, ${EBENE_TEXT[gebiet.ebene]}` : 'Bund mit 16 Ländern und 400 Kreisen'}
      </p>
      {!gebiet ? (
        <p>
          Wähle einen Kreis auf der Karte oder ein Gebiet in der Tabelle, um Kennzahlen und Mietrecht zu
          sehen.
        </p>
      ) : null}
      {referenz ? (
        <p className="rounded-blatt border border-border-decor bg-surface p-3 text-sm">
          Referenzregion {referenz.id.replace(/^R0?/, '')} ({referenz.name}), Lageklasse {referenz.lageklasse}
          . Lernfall: {referenz.archetyp}.
        </p>
      ) : null}

      <h3 className="mt-4 mb-2 text-lg font-semibold">Kennzahlen</h3>
      <dl className="m-0 grid grid-cols-[repeat(auto-fill,minmax(14rem,1fr))] gap-3">
        <Kennzahl
          titel="Einwohner"
          wert={einwohnerText}
          status="BELEGT"
          zusatz={`Stand ${stand}`}
          onErklaeren={() =>
            setHerkunft({
              titel: 'Einwohner',
              wert: einwohnerText,
              aussage: 'Amtliche Einwohnerzahl (Bevölkerungsfortschreibung).',
              status: 'BELEGT',
              quelle: EINWOHNER_QUELLE,
              stand,
            })
          }
        />
        <Kennzahl
          titel="Fläche"
          wert={flaecheText}
          status="BELEGT"
          zusatz={`Stand ${stand}`}
          onErklaeren={() =>
            setHerkunft({
              titel: 'Fläche',
              wert: flaecheText,
              aussage: `Katasterfläche, ${formatZahl(basis.flaecheHa)}${NBSP}ha.`,
              status: 'BELEGT',
              quelle: EINWOHNER_QUELLE,
              stand,
            })
          }
        />
        <Kennzahl
          titel="Einwohnerdichte"
          wert={dichteText}
          status="ABGELEITET"
          onErklaeren={() =>
            setHerkunft({
              titel: 'Einwohnerdichte',
              wert: dichteText,
              aussage: 'Einwohner geteilt durch Fläche, auf ganze Einwohner je km² gerundet.',
              rechenweg: [
                `${formatZahl(h.einwohner)} Einwohner`,
                `geteilt durch ${formatZahl(h.flaecheQkm, 2)}${NBSP}km²`,
                `= ${formatDichte(h.ergebnis)}`,
              ],
              status: 'ABGELEITET',
              quelle: EINWOHNER_QUELLE,
              stand,
            })
          }
        />
        {grest ? (
          <Kennzahl
            titel={`Grunderwerbsteuer ${landName ?? ''}`.trim()}
            wert={formatProzentAusBp(grest.wert, 1)}
            status={grest.status}
            quelle={grest.quelle}
            onErklaeren={() =>
              setHerkunft({
                titel: `Grunderwerbsteuer ${landName ?? ''}`.trim(),
                wert: formatProzentAusBp(grest.wert, 1),
                aussage: 'Steuersatz des Landes auf den Kaufpreis.',
                status: grest.status,
                quelle: grest.quelle,
                stand: formatDatum(grest.stand),
                ...(grest.gueltigAb ? { gueltig: `seit ${formatDatum(grest.gueltigAb)}` } : {}),
                ...(grest.hinweis ? { hinweis: grest.hinweis } : {}),
              })
            }
          />
        ) : null}
        {gebiet && hebesatz?.spanne ? (
          <Kennzahl
            titel="Hebesatz Grundsteuer B, Spanne im Land"
            wert={`${formatZahl(hebesatz.spanne.min / 100)} bis ${formatProzentAusBp(hebesatz.spanne.max, 0)}`}
            status={statusAusDaten(hebesatz.status)}
            quelle={quelleTitel(hebesatz.quellen[0] ?? '')}
            onErklaeren={() =>
              setHerkunft({
                titel: 'Hebesatz Grundsteuer B',
                wert: `${formatZahl((hebesatz.spanne?.min ?? 0) / 100)} bis ${formatProzentAusBp(hebesatz.spanne?.max ?? 0, 0)}`,
                aussage:
                  'Spanne der Hebesätze großer Städte im Land. Der Satz der einzelnen Gemeinde fehlt noch.',
                status: statusAusDaten(hebesatz.status),
                quelle: quelleTitel(hebesatz.quellen[0] ?? ''),
                stand: hebesatz.stand ? formatDatum(hebesatz.stand) : 'unbekannt',
                hinweis: `${hebesatz.herleitung ?? ''}. Lücke ${hebesatz.luecke ?? 'LR-58'}.`,
              })
            }
          />
        ) : null}
        {realsteuer ? (
          <>
            <LandesDurchschnitt
              titel="Gewerbesteuer, Landesdurchschnitt"
              aussage="Durchschnittlicher Hebesatz der Gewerbesteuer im Land. Der Satz der einzelnen Gemeinde fehlt noch."
              parameter={realsteuer.gewerbesteuer}
              onErklaeren={setHerkunft}
            />
            <LandesDurchschnitt
              titel="Grundsteuer B, Landesdurchschnitt 2021"
              aussage="Durchschnittlicher Hebesatz der Grundsteuer B im Land, Stand 2021. Seit der Grundsteuerreform kann der Satz der Gemeinde abweichen."
              parameter={realsteuer.grundsteuerB}
              onErklaeren={setHerkunft}
            />
          </>
        ) : gebiet && !hebesatz?.spanne ? (
          <OhneWert titel="Hebesätze" text="Für dieses Land liegen noch keine Hebesätze vor." />
        ) : null}
        {kaufpreis ? (
          <Kennzahl
            titel="Kaufpreis Eigentumswohnung"
            wert={`${formatEuro(kaufpreis.wert, { ganz: true })}${JE_QM}`}
            status={statusAusDaten(kaufpreis.status)}
            zusatz={kaufpreis.segment}
            onErklaeren={() =>
              setHerkunft(
                marktHerkunft(
                  kaufpreis,
                  'Kaufpreis Eigentumswohnung',
                  `${formatEuro(kaufpreis.wert, { ganz: true })}${JE_QM}`,
                ),
              )
            }
          />
        ) : null}
        {miete ? (
          <Kennzahl
            titel="Angebotsmiete"
            wert={`${formatEuro(miete.wert)}${JE_QM}`}
            status={statusAusDaten(miete.status)}
            zusatz={miete.segment}
            onErklaeren={() =>
              setHerkunft(marktHerkunft(miete, 'Angebotsmiete', `${formatEuro(miete.wert)}${JE_QM}`))
            }
          />
        ) : null}
        {gebiet && !kaufpreis && !miete ? (
          <OhneWert titel="Kaufpreis und Miete" text="Noch nicht erfasst, Marktdaten folgen (Lücke LR-63)." />
        ) : null}
      </dl>

      {mietrecht ? (
        <>
          <h3 className="mt-6 mb-1 text-lg font-semibold">Mietrecht</h3>
          <p className="mt-0 text-sm text-muted">Regelstand: {formatDatum(stichtag)}</p>
          {mietrecht.hinweis ? (
            <p className="rounded-blatt border border-border-control p-3 text-sm">{mietrecht.hinweis}</p>
          ) : null}
          {/* Ab 600 px Tabelle, darunter je Regel ein Block mit sichtbaren Spaltennamen. */}
          <table className="block w-full border-collapse text-left text-sm hyphens-auto break-words mittel:table mittel:table-fixed">
            <caption className="sr-only">Mietrechtliche Regeln für {gebiet?.name}</caption>
            <thead className="sr-only mittel:not-sr-only mittel:table-header-group">
              <tr className="border-b border-border-decor">
                <th scope="col" className="w-[28%] py-2 pr-3 font-semibold">
                  Regel
                </th>
                <th scope="col" className="w-[20%] py-2 pr-3 font-semibold">
                  Wert
                </th>
                <th scope="col" className="w-[20%] py-2 pr-3 font-semibold">
                  gültig
                </th>
                <th scope="col" className="py-2 font-semibold">
                  Grundlage
                </th>
              </tr>
            </thead>
            <tbody className="block mittel:table-row-group">
              {mietrecht.zeilen.map((z) => (
                <tr
                  key={z.thema}
                  className="block border-b border-border-decor py-2 align-top mittel:table-row mittel:py-0"
                >
                  <th
                    scope="row"
                    className="block font-semibold mittel:table-cell mittel:py-2 mittel:pr-3 mittel:font-medium"
                  >
                    {z.regel}
                  </th>
                  <td className="block mittel:table-cell mittel:py-2 mittel:pr-3">
                    <span aria-hidden className="text-muted mittel:hidden">
                      Wert:{' '}
                    </span>
                    {z.wert}
                    {z.geschaetzt ? <span className="block text-muted italic">geschätzt</span> : null}
                  </td>
                  <td
                    className={`${z.gueltig ? 'block' : 'hidden'} mittel:table-cell mittel:py-2 mittel:pr-3`}
                  >
                    <span aria-hidden className="text-muted mittel:hidden">
                      gültig:{' '}
                    </span>
                    {z.gueltig}
                  </td>
                  <td className="block break-words mittel:table-cell mittel:py-2">
                    <span aria-hidden className="text-muted mittel:hidden">
                      Grundlage:{' '}
                    </span>
                    {z.grundlage}
                    {z.hinweis ? <span className="mt-1 block text-muted">{z.hinweis}</span> : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="mt-6 text-sm text-muted">
          Wähle ein Gebiet, um die Mietrechtsregeln des Landes mit Quelle und Stand zu sehen.
        </p>
      )}

      <HerkunftKarte herkunft={herkunft} onClose={() => setHerkunft(null)} />
    </section>
  );
}
