import { cents, cfMonatBeiPreis } from '@immo/sim-core';
import { gruppiereDeEingabe } from '@immo/ui';
import { TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import { type DialogOption, Entscheidungsdialog } from '../../komponenten/Entscheidungsdialog.tsx';
import { gueltig, Zahlenfeld } from '../../komponenten/Zahlenfeld.tsx';
import { useBefehl, useVorschau } from '../../spiel/hooks.ts';
import { euro, euroMitVorzeichen, FEHLER_TEXTE } from '../../spiel/texte.ts';
import { bestaetigungSatz } from '../bank/pruefer.ts';
import type { GebotAnsicht } from './gebot.ts';

/** Obergrenze des Gebots in Euro (Plausibilität des Feldes, keine Fachzahl). */
const GEBOT_MAX_EURO = 100_000_000;

type GebotWahl = 'ANGEBOT' | 'MAENGEL' | 'HOECHST' | 'EIGEN';

/**
 * Gebot S-18 als Entscheidungsdialog (O-04): bis zu vier Möglichkeiten (Angebotspreis, belegte Mängel abgezogen, dein Höchstpreis, eigener Betrag)
 * mit Monatseffekt, Risiko und Zeit, Höchstpreis neben dem Betragsfeld (AK-S18-1), Folgenvorschau und ein Knopf, der
 * Betrag und Folge nennt. Das Gebot bindet nicht, erst der Notarvertrag. Geöffnet ist „eigener Betrag“ mit dem
 * Angebotspreis im Feld, weil du über „Gebot abgeben“ kommst; eine Empfehlung gibt das Spiel nicht.
 */
export function GebotDialog({
  offen,
  onSchliessen,
  dealId,
  a,
  onAbgegeben,
}: {
  offen: boolean;
  onSchliessen: () => void;
  dealId: string;
  a: GebotAnsicht;
  onAbgegeben: (text: string) => void;
}) {
  const fuehreAus = useBefehl();
  const [wert, setWert] = useState(() => gruppiereDeEingabe(String(Math.round(a.vorschlagCent / 100))));
  const [fehler, setFehler] = useState<string | null>(null);
  const eigenEuro = gueltig(wert, 1, GEBOT_MAX_EURO, true);
  const eigenCent = eigenEuro !== null ? eigenEuro * 100 : null;
  // Der Höchstpreis ist nur eine eigene Möglichkeit, wenn er unter dem Angebotspreis liegt.
  const hoechst =
    a.hoechstpreisCent !== null && a.hoechstpreisCent > 0 && a.hoechstpreisCent < a.angebotspreisCent
      ? Math.floor(a.hoechstpreisCent / 100) * 100
      : null;
  const abzug = Math.floor((a.angebotspreisCent - a.maengelCent) / 100) * 100;
  const preise: Record<GebotWahl, number | null> = {
    ANGEBOT: a.angebotspreisCent,
    MAENGEL: a.maengelCent > 0 && abzug > 0 ? abzug : null,
    HOECHST: hoechst,
    EIGEN: eigenCent,
  };
  const daten = (p: number | null) =>
    offen && p !== null ? { typ: 'kaufangebot' as const, dealId, preisCent: p } : null;
  const vorschauen: Record<GebotWahl, ReturnType<typeof useVorschau>> = {
    ANGEBOT: useVorschau(daten(preise.ANGEBOT)),
    MAENGEL: useVorschau(daten(preise.MAENGEL)),
    HOECHST: useVorschau(daten(preise.HOECHST)),
    EIGEN: useVorschau(daten(preise.EIGEN)),
  };

  const option = (id: GebotWahl, titel: string, risiko: string): DialogOption | null => {
    const preis = preise[id];
    if (id !== 'EIGEN' && preis === null) return null;
    const v = vorschauen[id];
    const fehlerCode = v && !v.ok ? v.fehler[0]?.code : undefined;
    const brief = preis !== null ? (a.bestaetigung?.(preis) ?? null) : null;
    const ueberHoechst = a.hoechstpreisCent !== null && preis !== null && preis > a.hoechstpreisCent;
    return {
      id,
      titel: preis !== null && id !== 'EIGEN' ? `${titel}: ${euro(preis, true)}` : titel,
      einmalkosten: 'keine, das Gebot kostet nichts',
      ...(a.eingabe && preis !== null
        ? {
            monatlich: `${euroMitVorzeichen(cfMonatBeiPreis(a.eingabe, cents(preis)))} Überschuss nach Zins und Tilgung, ab der Übergabe`,
          }
        : {}),
      zeit: 'Antwort im nächsten Monat',
      risiko: [
        risiko,
        ueberHoechst ? 'Der Betrag liegt über deinem Höchstpreis.' : '',
        brief ? bestaetigungSatz('Das Gebot', brief) : '',
        brief?.passt ? 'Der Verkäufer gibt das Objekt deshalb seltener an jemand anderen.' : '',
      ]
        .filter(Boolean)
        .join(' '),
      vorschau: v,
      knopf:
        preis !== null
          ? `Gebot über ${euro(preis, true)} abgeben (bindet dich nicht, erst der Notarvertrag)`
          : 'Gebot abgeben',
      gesperrt:
        preis === null
          ? `Gib einen Betrag in ganzen Euro bis ${euro(GEBOT_MAX_EURO * 100, true)} ein.`
          : fehlerCode
            ? FEHLER_TEXTE[fehlerCode]
            : null,
      ...(id === 'EIGEN'
        ? {
            inhalt: (
              <Zahlenfeld
                label="Dein Gebot"
                wert={wert}
                onChange={setWert}
                einheit="€"
                min={1}
                max={GEBOT_MAX_EURO}
                ganzzahl
                startfokus
                hinweis={`Angebotspreis ${euro(a.angebotspreisCent, true)}`}
              />
            ),
          }
        : {}),
    };
  };
  const optionen = [
    option('ANGEBOT', 'Zum Angebotspreis bieten', 'Der Verkäufer nimmt an; du zahlst den vollen Preis.'),
    option(
      'MAENGEL',
      'Belegte Mängel ganz abziehen',
      'Der Verkäufer trägt die Kosten meist nicht ganz. Er kann ein Gegenangebot machen oder ablehnen.',
    ),
    option(
      'HOECHST',
      'Zu deinem Höchstpreis bieten',
      'Der Verkäufer kann ablehnen oder ein Gegenangebot machen.',
    ),
    option(
      'EIGEN',
      'Eigenen Betrag bieten',
      'Unter dem Angebotspreis kann der Verkäufer ablehnen oder ein Gegenangebot machen.',
    ),
  ].filter((o): o is DialogOption => o !== null);

  const abgeben = (id: string) => {
    const preisCent = preise[id as GebotWahl];
    if (preisCent === null) return;
    const r = fuehreAus({ typ: 'kaufangebot', dealId, preisCent });
    if (!r.ok) {
      setFehler(FEHLER_TEXTE[r.fehler.code]);
      return;
    }
    setFehler(null);
    onSchliessen();
    onAbgegeben(`Gebot über ${euro(preisCent, true)} abgegeben. Der Verkäufer antwortet im nächsten Monat.`);
  };

  return (
    <Entscheidungsdialog
      offen={offen}
      onSchliessen={() => {
        setFehler(null);
        onSchliessen();
      }}
      titel="Gebot abgeben"
      kopf={`Angebotspreis ${euro(a.angebotspreisCent, true)}`}
      kontext={a.konkurrenz}
      optionen={optionen}
      vorauswahl="EIGEN"
      standardfolge="Ohne Gebot bleibt das Angebot am Markt, bis es verkauft oder zurückgezogen wird."
      onWaehlen={(id) => abgeben(id)}
      fehler={fehler}
    >
      <div className="mb-4">
        <p className="m-0 text-sm font-medium">Dein Höchstpreis</p>
        <p className="tabular mt-1 mb-0 text-2xl font-semibold">
          {a.hoechstpreisCent !== null ? euro(a.hoechstpreisCent, true) : 'nicht berechenbar'}
        </p>
        <p className="mt-1 mb-0 max-w-prose text-sm text-muted">
          Bis hierhin bleibt dein Überschuss nach Zins und Tilgung im Monat bei mindestens 0 €. Gerechnet mit{' '}
          {euro(a.eigenkapitalCent, true)} Eigenkapital über deiner Reserve, nach den offenen Zahlungen
          anderer Käufe, und dem Beispielzins.
        </p>
      </div>
      {a.warnung ? (
        <p className="mt-0 mb-4 flex items-start gap-2 font-medium">
          <TriangleAlert aria-hidden size={18} strokeWidth={1.75} className="mt-0.5 shrink-0 text-warning" />
          <span>{a.warnung}</span>
        </p>
      ) : null}
      <ul className="mt-0 mb-4 list-disc space-y-1 pl-5">
        {a.hebel.map((h) => (
          <li key={h}>{h}</li>
        ))}
      </ul>
    </Entscheidungsdialog>
  );
}
