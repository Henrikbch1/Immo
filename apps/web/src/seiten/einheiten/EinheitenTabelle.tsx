import { Link } from '@tanstack/react-router';
import { textLinkZiel } from '../../komponenten/knopf.ts';
import { ObjektLink } from '../../komponenten/ObjektLink.tsx';
import { SPIEL_ID } from '../../shell/navigation.ts';
import { einheitKurz } from '../../spiel/namen.ts';
import { euro, euroMitVorzeichen, flaeche, monatKurz } from '../../spiel/texte.ts';
import { useNamen } from '../../spiel/useNamen.ts';
import { BERUF_TEXT, EINHEIT_STATUS_TEXT, HAUSHALT_BEWERBER_TEXT } from '../vermietung/texte.ts';
import type { Zeile } from './ansicht.ts';

const ART_TEXT = { STANDARD: 'Standard', INDEX: 'Index', STAFFEL: 'Staffel' } as const;
const kopf = 'py-2 pr-4 font-medium';
/** Unter 600 px wird jede Zeile zur Karte: Zellen in zwei Spalten, die Spaltenüberschrift steht als Beschriftung davor. */
const zelle =
  'block py-1 before:block before:text-sm before:text-muted before:content-[attr(data-label)] ' +
  'mittel:table-cell mittel:py-3 mittel:pr-4 mittel:before:content-none';
const STUFE_TEXT = {
  MAHNUNG: 'gemahnt',
  ABMAHNUNG: 'abgemahnt',
  KUENDIGUNG: 'wegen Verzug gekündigt',
  RAEUMUNG: 'Räumungsklage läuft',
} as const;

function ErhoehungZelle({ z }: { z: Zeile }) {
  if (z.erhoehung.jetzt) return <>jetzt möglich</>;
  if (z.erhoehung.ab !== null) return <>ab {monatKurz(z.erhoehung.ab)}</>;
  return <span className="text-muted">nicht möglich</span>;
}

function Aktion({ z }: { z: Zeile }) {
  if (z.status === 'LEER_HERRICHTUNG' || z.status === 'INSERIERT' || z.status === 'AUSWAHL')
    return (
      <ObjektLink objektId={z.objektId} einheitId={z.id} className={textLinkZiel}>
        {z.status === 'LEER_HERRICHTUNG' ? 'Vermieten' : 'Bewerber ansehen'}
      </ObjektLink>
    );
  if (z.status === 'SELBST')
    return (
      <ObjektLink objektId={z.objektId} einheitId={z.id} className={textLinkZiel}>
        Dein Zuhause
      </ObjektLink>
    );
  if (z.status === 'AKTIV')
    return (
      <Link
        to="/spiel/$spielId/bestand/$objektId/einheit/$einheitId"
        params={{ spielId: SPIEL_ID, objektId: z.objektId, einheitId: z.id } as never}
        className={textLinkZiel}
      >
        Mieterhöhung prüfen
      </Link>
    );
  return <span className="text-muted">nichts zu tun</span>;
}

/**
 * Einheiten und Mieter (S-21 Reiter, S-39 portfolioweit): Status unterscheidet Herrichtung, inseriert, Bewerber
 * ausgewählt, vermietet und gekündigt; Zahlungsstand als Text, Vergleichsmiete als geschätzt markiert.
 */
export function EinheitenTabelle({
  zeilen,
  mitObjekt = false,
}: {
  zeilen: readonly Zeile[];
  mitObjekt?: boolean;
}) {
  const namen = useNamen();
  return (
    <div className="mittel:overflow-x-auto">
      <table className="block w-full border-collapse text-left mittel:table mittel:min-w-[48rem]">
        <caption className="sr-only">
          Einheiten mit Status, Mieter, Miete und nächster möglicher Erhöhung
        </caption>
        <thead className="hidden mittel:table-header-group">
          <tr className="border-b border-border-decor text-sm text-muted">
            {mitObjekt ? (
              <th scope="col" className={kopf}>
                Objekt
              </th>
            ) : null}
            <th scope="col" className={kopf}>
              Einheit
            </th>
            <th scope="col" className={kopf}>
              Status
            </th>
            <th scope="col" className={kopf}>
              Mieter
            </th>
            <th scope="col" className={`${kopf} text-right`}>
              Kaltmiete
            </th>
            <th scope="col" className={`${kopf} text-right`}>
              Vergleichsmiete
            </th>
            <th scope="col" className={kopf}>
              Erhöhung
            </th>
            <th scope="col" className="py-2 font-medium">
              Aktion
            </th>
          </tr>
        </thead>
        <tbody className="block mittel:table-row-group">
          {zeilen.map((z) => (
            <tr
              key={z.id}
              className="grid grid-cols-2 gap-x-4 border-b border-border-decor pb-3 align-top mittel:table-row mittel:pb-0"
            >
              {mitObjekt ? (
                <td data-label="Objekt" className={`col-span-2 ${zelle}`}>
                  <ObjektLink objektId={z.objektId} reiter="einheiten" className={textLinkZiel}>
                    {namen.objekt(z.objektId)}
                  </ObjektLink>
                </td>
              ) : null}
              <th
                scope="row"
                className="col-span-2 block pt-3 text-lg font-semibold mittel:table-cell mittel:py-3 mittel:pr-4 mittel:text-base mittel:font-[inherit]"
              >
                <span className="whitespace-nowrap">{einheitKurz(z.id)}</span>
                <span className="tabular block text-sm text-muted">{flaeche(z.flaecheM2x100)}</span>
              </th>
              <td data-label="Status" className={zelle}>
                {EINHEIT_STATUS_TEXT[z.status]}
                {z.status === 'INSERIERT' || z.status === 'AUSWAHL' ? (
                  <span className="block text-sm text-muted">{z.bewerber} Bewerber</span>
                ) : null}
                {z.rueckstandCent > 0 ? (
                  <span className="block text-sm">
                    Zahlt im Rückstand: {euro(z.rueckstandCent, true)}
                    {z.stufe && z.stufe !== 'KEINE' ? `, ${STUFE_TEXT[z.stufe]}` : ''}
                  </span>
                ) : z.zahlung ? (
                  <span className="block text-sm text-muted">zahlt pünktlich</span>
                ) : null}
              </td>
              <td data-label="Mieter" className={zelle}>
                {z.mieter
                  ? `${HAUSHALT_BEWERBER_TEXT[z.mieter.haushalt]}, ${BERUF_TEXT[z.mieter.beruf as keyof typeof BERUF_TEXT] ?? z.mieter.beruf}`
                  : 'keiner'}
                {z.art && z.beginn !== undefined ? (
                  <span className="block text-sm text-muted">
                    {ART_TEXT[z.art]}, seit {monatKurz(z.beginn)}
                  </span>
                ) : null}
              </td>
              <td data-label="Kaltmiete" className={`tabular ${zelle} mittel:text-right`}>
                {z.kaltmieteCent !== null ? euro(z.kaltmieteCent, true) : 'keine'}
                {z.jeM2Cent !== null ? (
                  <span className="block text-sm text-muted">{euro(z.jeM2Cent)} je m²</span>
                ) : null}
              </td>
              <td data-label="Vergleichsmiete" className={`tabular ${zelle} mittel:text-right`}>
                {euro(z.grenze.vergleichsmieteCent, true)}
                <span className="block text-sm text-muted">
                  geschätzt
                  {z.erhoehung.potenzialCent !== null && z.erhoehung.potenzialCent > 0
                    ? `, Potenzial ${euroMitVorzeichen(z.erhoehung.potenzialCent, true)}`
                    : ''}
                </span>
              </td>
              <td data-label="Erhöhung" className={zelle}>
                <ErhoehungZelle z={z} />
              </td>
              <td className="col-span-2 block pt-1 mittel:table-cell mittel:py-3">
                <Aktion z={z} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
