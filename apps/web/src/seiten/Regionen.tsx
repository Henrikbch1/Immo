import { bestandsmieteFuer } from '@immo/data';
import { DESTATIS_VERMERK, dichteJeQkm } from '@immo/geo';
import { formatZahl } from '@immo/ui';
import { useNavigate, useSearch } from '@tanstack/react-router';
import { MapPinned, Maximize2, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BkgVermerk } from '../komponenten/BkgVermerk.tsx';
import { GebieteTabelle } from '../komponenten/GebieteTabelle.tsx';
import { KartenDialog } from '../komponenten/KartenDialog.tsx';
import {
  KARTEN_FUELLUNG,
  type KartenFuellung,
  type KreisDarstellung,
  KreisKarte,
  SCHRAFFUR_ID,
  useKartenAnsicht,
} from '../komponenten/KreisKarte.tsx';
import { RegionProfil } from '../komponenten/RegionProfil.tsx';
import { DICHTEKLASSEN_TEXT, dichteklasse, formatDichte } from '../regionen/dichte.ts';
import { ladeRegionen, type RegionenDaten, type RegionenLadeErgebnis } from '../regionen/lade.ts';
import { heuteIso } from '../regionen/land.ts';
import { formatMiete, MIETKLASSEN_TEXT, mietklasse } from '../regionen/miete.ts';
import {
  MPB_STATUS_TEXT,
  type MpbAnteil,
  type MpbKreisStatus,
  mietpreisbremseJeGebiet,
  mietpreisbremseJeGemeinde,
  mpbKreisStatus,
} from '../regionen/mietrecht.ts';
import { baueZeilen } from '../regionen/tabelle.ts';

type KartenKennzahl = 'dichte' | 'miete' | 'mietpreisbremse';

const LEGENDEN_TITEL: Readonly<Record<KartenKennzahl, string>> = {
  dichte: 'Einwohnerdichte je Kreis',
  miete: 'Miete im Bestand je Kreis',
  mietpreisbremse: 'Mietpreisbremse je Kreis',
};
const DICHTE_FUELLUNG: readonly KartenFuellung[] = ['d1', 'd2', 'd3', 'd4', 'd5'];
const MPB_FUELLUNG: Readonly<Record<MpbKreisStatus, KartenFuellung>> = {
  keine: 'keine',
  teilweise: 'teil',
  ganz: 'ganz',
  'nicht-erfasst': 'offen',
};
const MPB_REIHENFOLGE: readonly MpbKreisStatus[] = ['ganz', 'teilweise', 'keine', 'nicht-erfasst'];
const NBSP = ' ';

/** Regionen-Explorer (Z4): Kreiskarte, Regionen-Profil S-38 und Gebietstabelle. */
export function Regionen() {
  const [stand, setStand] = useState<RegionenLadeErgebnis | 'laedt'>('laedt');

  useEffect(() => {
    let aktiv = true;
    ladeRegionen(import.meta.env.BASE_URL).then((e) => {
      if (aktiv) setStand(e);
    });
    return () => {
      aktiv = false;
    };
  }, []);

  return (
    <div className="min-w-0">
      <h1 className="mt-0 text-3xl font-semibold">Regionen</h1>
      {stand === 'laedt' ? <p role="status">Gebiete und Karte werden geladen.</p> : null}
      {stand !== 'laedt' && stand.art === 'ok' ? <Explorer daten={stand.daten} /> : null}
      {stand !== 'laedt' && stand.art === 'leer' ? (
        <div className="mt-6 rounded-blatt border border-dashed border-border-control p-8 text-center">
          <MapPinned aria-hidden size={40} strokeWidth={1.5} className="mx-auto text-muted" />
          <p className="mb-1 text-lg font-semibold">Noch keine Gebietsdaten</p>
          <p className="mt-0 text-muted">Hier erscheinen Karte, Gebietsliste und Regionen-Profile.</p>
        </div>
      ) : null}
      {stand !== 'laedt' && stand.art === 'fehler' ? (
        <p role="alert" className="rounded-blatt border border-critical p-4">
          Die Gebietsdaten konnten nicht geladen werden. {stand.meldung} Lade die Seite neu, um es noch einmal
          zu versuchen.
        </p>
      ) : null}
    </div>
  );
}

function Explorer({ daten }: { daten: RegionenDaten }) {
  const { gebiete: index, kreise, laender } = daten;
  const search = useSearch({ strict: false }) as { ars?: string };
  const navigate = useNavigate();
  const titelRef = useRef<HTMLHeadingElement>(null);
  const fokusNachWahl = useRef(false);
  const [kennzahl, setKennzahl] = useState<KartenKennzahl>('dichte');
  const [gross, setGross] = useState(false);
  const [dialogWahl, setDialogWahl] = useState<string | undefined>();
  const kartenAnsicht = useKartenAnsicht();
  const stichtag = useMemo(() => heuteIso(), []);

  const gebiet = search.ars ? index.nachArs.get(search.ars) : undefined;

  const { zeilen, anteile } = useMemo(() => {
    const mpb = mietpreisbremseJeGemeinde(index.liste, stichtag);
    const anteile = mietpreisbremseJeGebiet(index.liste, mpb);
    return { zeilen: baueZeilen(index.liste, mpb, anteile), anteile };
  }, [index, stichtag]);

  const darstellung = useMemo(() => {
    const cache = new Map<string, KreisDarstellung>();
    for (const f of kreise.features) {
      const ars = f.properties.ars;
      const g = index.nachArs.get(ars);
      if (kennzahl === 'dichte') {
        const d = g ? dichteJeQkm(g) : 0;
        cache.set(ars, {
          fuellung: DICHTE_FUELLUNG[dichteklasse(d)] ?? 'd1',
          text: `Einwohnerdichte: ${formatDichte(d)}`,
        });
      } else if (kennzahl === 'miete') {
        const m = bestandsmieteFuer(ars);
        cache.set(
          ars,
          m
            ? {
                fuellung: DICHTE_FUELLUNG[mietklasse(m.centJeM2)] ?? 'd1',
                text: `Miete im Bestand: ${formatMiete(m.centJeM2)}`,
              }
            : { fuellung: 'offen', text: 'Miete im Bestand: kein Wert' },
        );
      } else {
        const s = mpbKreisStatus(ars, anteile);
        cache.set(ars, {
          fuellung: MPB_FUELLUNG[s],
          schraffur: s === 'teilweise',
          text: `Mietpreisbremse: ${MPB_STATUS_TEXT[s]}`,
        });
      }
    }
    return (ars: string): KreisDarstellung => cache.get(ars) ?? { fuellung: 'offen', text: '' };
  }, [kreise, index, kennzahl, anteile]);

  /** Welche Mietpreisbremse-Klassen auf der Karte vorkommen (für die Legende). */
  const mpbVorhanden = useMemo(() => {
    const m = new Set<MpbKreisStatus>();
    for (const f of kreise.features) m.add(mpbKreisStatus(f.properties.ars, anteile));
    return MPB_REIHENFOLGE.filter((st) => m.has(st));
  }, [kreise, anteile]);

  useEffect(() => {
    if (fokusNachWahl.current) {
      fokusNachWahl.current = false;
      titelRef.current?.focus({ preventScroll: true });
    }
  });

  const waehle = (ars: string | undefined, fokus = true) => {
    fokusNachWahl.current = fokus;
    navigate({ to: '/regionen', search: ars ? { ars } : {}, resetScroll: false });
  };

  const kartenAuswahl = gebiet ? (gebiet.ebene === 'land' ? gebiet.ars : gebiet.ars.slice(0, 5)) : undefined;
  const beschreibung =
    kennzahl === 'dichte'
      ? 'Karte der 400 Kreise in Deutschland, eingefärbt nach Einwohnerdichte in fünf Klassen.'
      : kennzahl === 'miete'
        ? 'Karte der 400 Kreise in Deutschland, eingefärbt nach der durchschnittlichen Miete im Bestand in fünf Klassen.'
        : 'Karte der 400 Kreise in Deutschland, eingefärbt nach Mietpreisbremse in drei Klassen: keine, in einzelnen Gemeinden, im ganzen Kreis.';

  return (
    <>
      <p className="max-w-prose text-muted">
        Wähle einen Kreis auf der Karte oder ein Gebiet in der Tabelle. Das Profil zeigt Einwohner, Mieten,
        Steuersätze und Mietrecht mit Quelle und Stand.
      </p>
      <div className="grid grid-cols-1 gap-8 gross:grid-cols-2">
        <section
          aria-labelledby="karte-titel"
          className="min-w-0 gross:sticky gross:top-[84px] gross:self-start"
        >
          <h2 id="karte-titel" className="sr-only">
            Karte
          </h2>
          <div className="mt-2 mb-3">
            <KennzahlWahl name="karten-kennzahl" kennzahl={kennzahl} onChange={setKennzahl} />
          </div>
          <KreisKarte
            kreise={kreise}
            laender={laender}
            darstellung={darstellung}
            ausgewaehlt={kartenAuswahl}
            onWaehle={(ars) => waehle(ars, false)}
            beschreibung={beschreibung}
          />
          <Legende kennzahl={kennzahl} mpbKlassen={mpbVorhanden} />
          <button
            type="button"
            onClick={() => {
              setDialogWahl(undefined);
              setGross(true);
            }}
            className="mt-3 inline-flex min-h-11 items-center gap-2 rounded-bedien border border-border-control px-3 hover:bg-surface"
          >
            <Maximize2 aria-hidden size={18} />
            Karte groß anzeigen
          </button>
          <Vermerk />
        </section>
        <RegionProfil
          index={index}
          gebiet={gebiet}
          stichtag={stichtag}
          onWaehle={(ars) => waehle(ars)}
          titelRef={titelRef}
        />
      </div>
      <KartenDialog offen={gross} onSchliessen={() => setGross(false)} titel="Karte">
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-3 gross:flex-row gross:overflow-hidden">
          <div className="relative h-[70dvh] shrink-0 gross:h-auto gross:min-h-0 gross:flex-1">
            <KreisKarte
              kreise={kreise}
              laender={laender}
              darstellung={darstellung}
              ausgewaehlt={dialogWahl ?? kartenAuswahl}
              onWaehle={setDialogWahl}
              beschreibung={beschreibung}
              zoom={{ ansicht: kartenAnsicht.ansicht, onAnsicht: kartenAnsicht.setAnsicht }}
              musterId={`${SCHRAFFUR_ID}-gross`}
              className="block h-full w-full cursor-grab"
            />
          </div>
          <div className="flex min-h-0 flex-col gap-3 gross:w-80 gross:shrink-0 gross:overflow-auto">
            <KennzahlWahl name="karten-kennzahl-gross" kennzahl={kennzahl} onChange={setKennzahl} />
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => kartenAnsicht.zoomMitte(1.5)}
                aria-label="Hineinzoomen"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-bedien border border-border-control hover:bg-surface"
              >
                <ZoomIn aria-hidden size={18} />
              </button>
              <button
                type="button"
                onClick={() => kartenAnsicht.zoomMitte(1 / 1.5)}
                aria-label="Herauszoomen"
                className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-bedien border border-border-control hover:bg-surface"
              >
                <ZoomOut aria-hidden size={18} />
              </button>
              <button
                type="button"
                onClick={kartenAnsicht.zuruecksetzen}
                disabled={!kartenAnsicht.veraendert}
                className="inline-flex min-h-11 items-center gap-2 rounded-bedien border border-border-control px-3 hover:bg-surface disabled:cursor-not-allowed disabled:bg-surface disabled:text-muted"
              >
                <RotateCcw aria-hidden size={18} />
                Zoom zurücksetzen
              </button>
            </div>
            <p className="m-0 text-sm text-muted">
              Zoomen mit Mausrad oder zwei Fingern, verschieben durch Ziehen.
            </p>
            <KreisInfo
              ars={dialogWahl}
              index={index}
              anteile={anteile}
              onProfil={(ars) => {
                setGross(false);
                waehle(ars);
              }}
            />
            <Legende kennzahl={kennzahl} mpbKlassen={mpbVorhanden} />
            <Vermerk />
          </div>
        </div>
      </KartenDialog>
      <div className="mt-10">
        <GebieteTabelle
          index={index}
          zeilen={zeilen}
          ausgewaehlt={gebiet?.ars}
          onWaehle={(ars) => waehle(ars)}
        />
      </div>
    </>
  );
}

function Vermerk() {
  return (
    <div className="mt-3 rounded-blatt border border-border-decor bg-surface p-3 text-sm">
      <p className="mt-0 mb-1 font-semibold">Quelle der Karte und der Einwohnerzahlen</p>
      <BkgVermerk />
      <p className="mt-1 mb-0">{DESTATIS_VERMERK}</p>
    </div>
  );
}

function KennzahlWahl({
  name,
  kennzahl,
  onChange,
}: {
  name: string;
  kennzahl: KartenKennzahl;
  onChange: (k: KartenKennzahl) => void;
}) {
  return (
    <fieldset className="m-0 flex flex-wrap gap-x-5 gap-y-1 border-0 p-0">
      <legend className="mb-1 text-sm font-medium">Karte einfärben nach</legend>
      {(
        [
          ['dichte', 'Einwohnerdichte'],
          ['miete', 'Miete im Bestand'],
          ['mietpreisbremse', 'Mietpreisbremse'],
        ] as const
      ).map(([wert, text]) => (
        <label key={wert} className="flex min-h-11 items-center gap-2">
          <input
            type="radio"
            name={name}
            value={wert}
            checked={kennzahl === wert}
            onChange={() => onChange(wert)}
            className="size-5"
          />
          {text}
        </label>
      ))}
    </fieldset>
  );
}

/** Infozeile zum angeklickten Kreis in der großen Karte. */
function KreisInfo({
  ars,
  index,
  anteile,
  onProfil,
}: {
  ars: string | undefined;
  index: RegionenDaten['gebiete'];
  anteile: ReadonlyMap<string, MpbAnteil>;
  onProfil: (ars: string) => void;
}) {
  const g = ars ? index.nachArs.get(ars) : undefined;
  if (!ars || !g) {
    return (
      <p className="m-0 text-sm text-muted">
        Klicke auf einen Kreis, um Einwohner, Miete und Mietpreisbremse zu sehen.
      </p>
    );
  }
  const miete = bestandsmieteFuer(ars);
  return (
    <div role="status" className="rounded-blatt border border-border-control bg-surface p-3 text-sm">
      <p className="mt-0 mb-1 text-base font-semibold">{g.name}</p>
      <p className="m-0">
        {formatZahl(g.einwohner)}
        {NBSP}Einwohner
      </p>
      {miete ? <p className="m-0">Miete im Bestand: {formatMiete(miete.centJeM2)}</p> : null}
      <p className="mt-0 mb-2">Mietpreisbremse: {MPB_STATUS_TEXT[mpbKreisStatus(ars, anteile)]}</p>
      <button
        type="button"
        onClick={() => onProfil(ars)}
        className="min-h-11 rounded-bedien border border-border-control px-3 hover:bg-raised"
      >
        Profil öffnen
      </button>
    </div>
  );
}

function Feld({ fuellung, schraffur }: { fuellung: KartenFuellung; schraffur?: boolean }) {
  return (
    <svg aria-hidden width="20" height="14" viewBox="0 0 20 14" className="shrink-0">
      <rect
        x="0.5"
        y="0.5"
        width="19"
        height="13"
        rx="2"
        className={`${KARTEN_FUELLUNG[fuellung]} stroke-border-control`}
      />
      {schraffur ? (
        <rect x="0.5" y="0.5" width="19" height="13" rx="2" fill={`url(#${SCHRAFFUR_ID})`} />
      ) : null}
    </svg>
  );
}

function Legende({
  kennzahl,
  mpbKlassen,
}: {
  kennzahl: KartenKennzahl;
  mpbKlassen: readonly MpbKreisStatus[];
}) {
  const eintraege =
    kennzahl === 'dichte'
      ? DICHTEKLASSEN_TEXT.map((text, i) => ({
          text,
          fuellung: DICHTE_FUELLUNG[i] ?? 'd1',
          schraffur: false,
        }))
      : kennzahl === 'miete'
        ? MIETKLASSEN_TEXT.map((text, i) => ({
            text,
            fuellung: DICHTE_FUELLUNG[i] ?? 'd1',
            schraffur: false,
          }))
        : mpbKlassen.map((s) => ({
            text:
              s === 'nicht-erfasst'
                ? 'nicht erfasst (Landesverordnung noch nicht geprüft)'
                : s === 'keine'
                  ? 'keine Gemeinde'
                  : MPB_STATUS_TEXT[s],
            fuellung: MPB_FUELLUNG[s],
            schraffur: s === 'teilweise',
          }));
  return (
    <div className="mt-3">
      <p className="mt-0 mb-1 text-sm font-medium">{LEGENDEN_TITEL[kennzahl]}</p>
      <ul className="m-0 grid list-none grid-cols-1 gap-1 p-0 text-sm mittel:grid-cols-2">
        {eintraege.map((e) => (
          <li key={e.text} className="flex items-center gap-2">
            <Feld fuellung={e.fuellung} schraffur={e.schraffur} />
            {e.text}
          </li>
        ))}
      </ul>
      {kennzahl === 'miete' ? (
        <p className="mt-2 mb-0 max-w-prose text-sm text-muted">
          Nettokaltmiete laufender Verträge im Mai 2022, auch alter. Wer heute neu mietet, zahlt meist mehr.
          Quelle: Zensus 2022, Statistische Ämter des Bundes und der Länder.
        </p>
      ) : null}
    </div>
  );
}
