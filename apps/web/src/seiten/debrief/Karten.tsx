import { Check, Circle, CircleAlert, CircleDot } from 'lucide-react';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { NachrichtLink } from '../../komponenten/NachrichtLink.tsx';
import type { ChronikZeile, RasterAnsicht } from '../berichte/ansicht.ts';
import type { GeplantAnsicht } from './ansicht.ts';

/** Karte 2: Was war geplant? Der Vorsatz des Vorjahres und die Erwartungen aus deinen Käufen. */
export function KarteGeplant({ g, jahr }: { g: GeplantAnsicht; jahr: number }) {
  const leer = !g.vorsatz && g.erwartungen.length === 0;
  return (
    <div>
      {g.vorsatz ? (
        <div className="mb-4 max-w-prose border-l-2 border-primary pl-4">
          <p className="m-0 text-sm text-muted">Dein Vorsatz aus dem Rückblick {g.vorjahr}</p>
          <p className="m-0 text-lg">{g.vorsatz}</p>
        </div>
      ) : null}
      {g.erwartungen.length > 0 ? (
        <ul className="m-0 mb-3 list-none p-0">
          {g.erwartungen.map((e) => (
            <li key={e} className="border-b border-border-decor py-2">
              {e}
            </li>
          ))}
        </ul>
      ) : null}
      {leer ? (
        <p className="m-0 max-w-prose text-muted">
          Für {jahr} hattest du dir nichts Bestimmtes aufgeschrieben. Das ist in Ordnung. Auf der letzten
          Karte kannst du dir einen Vorsatz fürs nächste Jahr setzen, dann steht er im nächsten Rückblick
          hier.
        </p>
      ) : null}
    </div>
  );
}

/** Karte 3: Was ist passiert? Deine Entscheidungen und die Ereignisse von außen, nach Datum. */
export function KartePassiert({ chronik }: { chronik: ChronikZeile[] }) {
  if (chronik.length === 0) {
    return (
      <p className="m-0 max-w-prose text-muted">
        In diesem Jahr ist wenig passiert. Du hast nichts entschieden und nichts ist dir zugestoßen.
      </p>
    );
  }
  return (
    <div>
      <p className="mt-0 mb-3 max-w-prose text-muted">
        Ereignisse von außen konntest du nicht steuern, deine Entscheidungen schon. Das Spiel urteilt hier
        nicht, ob etwas Pech oder Glück war.
      </p>
      <ol className="m-0 list-none p-0">
        {chronik.map((e) => (
          <li key={e.id} className="grid gap-x-6 border-b border-border-decor py-2 sm:grid-cols-[10rem_1fr]">
            <p className="m-0 text-sm text-muted">
              {e.monatText}
              <span className="block">{e.artText}</span>
            </p>
            <div>
              <p className="m-0 font-medium">{e.titel}</p>
              {e.detail ? <p className="m-0 text-sm">{e.detail}</p> : null}
              {e.nachrichtId ? (
                <NachrichtLink nachrichtId={e.nachrichtId} className={`${textLinkZiel} text-sm`}>
                  Nachricht ansehen
                </NachrichtLink>
              ) : null}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

const STUFE_ICON = { GUT: Check, MITTEL: CircleDot, SCHWACH: CircleAlert, OFFEN: Circle } as const;

/** Karte 4: Raster. Fünf Bereiche mit Stufe in Worten und Symbol und einem Satz Begründung. Keine Gesamtpunktzahl. */
export function KarteRaster({ raster }: { raster: RasterAnsicht[] }) {
  return (
    <div>
      <ul className="m-0 list-none p-0">
        {raster.map((r) => {
          const Icon = STUFE_ICON[r.stufe as keyof typeof STUFE_ICON];
          return (
            <li
              key={r.id}
              className="grid gap-x-4 border-b border-border-decor py-3 sm:grid-cols-[14rem_1fr]"
            >
              <div>
                <p className="m-0 font-medium">{r.titel}</p>
                <p className="m-0 flex items-center gap-1.5 text-sm">
                  <Icon aria-hidden size={16} strokeWidth={1.75} className="shrink-0" />
                  {r.stufeText}
                </p>
              </div>
              <p className="m-0 max-w-prose">{r.begruendung}</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 mb-0 max-w-prose text-sm text-muted">
        Das ist keine Note. Das Raster zeigt, wo dein Jahr stark war und wo noch Luft ist, jeweils mit den
        Zahlen dahinter.
      </p>
    </div>
  );
}
