import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router';
import { arsAusSuche } from './regionen/ars.ts';
import { type BankSuche, bankSucheAus } from './seiten/bank/suche.ts';
import { type JahresberichtSuche, jahresberichtSucheAus } from './seiten/berichte/suche.ts';
import { type BestandSuche, bestandSucheAus } from './seiten/bestand/reiter.ts';
import { type ChronikSuche, chronikSucheAus } from './seiten/chronik/suche.ts';
import { type EinheitenFilter, filterAus } from './seiten/einheiten/filter.ts';
import { Fehlerseite, FehlerseiteOhneRahmen } from './seiten/Fehlerseite.tsx';
import { type FinanzenSuche, finanzenSucheAus } from './seiten/finanzen/suche.ts';
import { type AnfrageSuche, anfrageSucheAus } from './seiten/finanzierung/suche.ts';
import { type JahresabschlussSuche, jahresabschlussSucheAus } from './seiten/jahresabschluss/suche.ts';
import { type KalenderSuche, kalenderSucheAus } from './seiten/kalender/suche.ts';
import { kalkulatorSucheAus } from './seiten/kalkulator/suche.ts';
import { marktSucheAus } from './seiten/markt/suche.ts';
import { type AnalyseSuche, analyseSucheAus } from './seiten/marktanalyse/suche.ts';
import { type BerichtSuche, berichtSucheAus } from './seiten/monatsbericht/suche.ts';
import { NichtGefunden } from './seiten/NichtGefunden.tsx';
import { type PortfolioSuche, portfolioSucheAus } from './seiten/portfolio/suche.ts';
import { SeiteLaedt } from './seiten/SeiteLaedt.tsx';
import { Start } from './seiten/Start.tsx';
import { type SteuernSuche, steuernSucheAus } from './seiten/steuern/suche.ts';
import { type UnterlagenSuche, unterlagenSucheAus } from './seiten/unterlagen/suche.ts';
import { type VergleichSuche, vergleichSucheAus } from './seiten/vergleich/suche.ts';
import { AppShell } from './shell/AppShell.tsx';
import { SPIEL_ID } from './shell/navigation.ts';
import { type PostFilter, postFilterAusSuche } from './spiel/suche.ts';

const FinanzenSeite = lazyRouteComponent(() => import('./seiten/Finanzen.tsx'), 'Finanzen');

const wurzel = createRootRoute({
  component: AppShell,
  notFoundComponent: NichtGefunden,
  // Nur für Fehler im Rahmen selbst; Fehler einer Seite fängt `defaultErrorComponent` innerhalb des Rahmens (B-03).
  errorComponent: FehlerseiteOhneRahmen,
});

const start = createRoute({ getParentRoute: () => wurzel, path: '/', component: Start });
const neu = createRoute({
  getParentRoute: () => wurzel,
  path: '/neu',
  component: lazyRouteComponent(() => import('./seiten/Startassistent.tsx'), 'Startassistent'),
});
const einstellungen = createRoute({
  getParentRoute: () => wurzel,
  path: '/einstellungen',
  component: lazyRouteComponent(() => import('./seiten/Einstellungen.tsx'), 'Einstellungen'),
});
const darlehen = createRoute({
  getParentRoute: () => wurzel,
  path: '/rechner/darlehen',
  component: lazyRouteComponent(() => import('./seiten/Darlehensrechner.tsx'), 'Darlehensrechner'),
});
const rechtsform = createRoute({
  getParentRoute: () => wurzel,
  path: '/rechner/rechtsform',
  component: lazyRouteComponent(() => import('./seiten/rechtsform/Rechtsform.tsx'), 'Rechtsform'),
});
const neubauAfa = createRoute({
  getParentRoute: () => wurzel,
  path: '/rechner/neubau-afa',
  component: lazyRouteComponent(() => import('./seiten/neubau/NeubauAfa.tsx'), 'NeubauAfa'),
});
// Suchparameter `spiel` und `angebot` (Z6): Kalkulator mit Spielobjekt. Ohne beide bleibt es das Beispielobjekt.
const KalkulatorSeite = lazyRouteComponent(
  () => import('./seiten/kalkulator/KalkulatorSeite.tsx'),
  'KalkulatorSeite',
);
function KalkulatorRoute() {
  return <KalkulatorSeite suche={kalkulator.useSearch()} />;
}
KalkulatorRoute.preload = () => KalkulatorSeite.preload?.();
const kalkulator = createRoute({
  getParentRoute: () => wurzel,
  path: '/rechner/kalkulator',
  validateSearch: kalkulatorSucheAus,
  component: KalkulatorRoute,
});
const daten = createRoute({
  getParentRoute: () => wurzel,
  path: '/daten',
  component: lazyRouteComponent(() => import('./seiten/Daten.tsx'), 'Daten'),
});
const quellen = createRoute({
  getParentRoute: () => wurzel,
  path: '/quellen',
  component: lazyRouteComponent(() => import('./seiten/Quellen.tsx'), 'Quellen'),
});

/** Suchparameter der Regionen-Seite: optional die ARS des gewählten Gebiets (2 bis 12 Ziffern). */
export interface RegionenSuche {
  ars?: string;
}
// Lazy, damit Karte (d3-geo) und Gebietsdaten nicht im Hauptbündel landen.
const regionen = createRoute({
  getParentRoute: () => wurzel,
  path: '/regionen',
  validateSearch: (s: Record<string, unknown>): RegionenSuche => {
    const ars = arsAusSuche(s.ars);
    return ars ? { ars } : {};
  },
  component: lazyRouteComponent(() => import('./seiten/Regionen.tsx'), 'Regionen'),
});

/**
 * Es gibt genau ein laufendes Spiel (`aktuell`). Alte Links wie `/spiel/demo/cockpit` führen dorthin,
 * Pfad und Suchparameter bleiben erhalten.
 */
function nurAktuellesSpiel({
  params,
  location,
}: {
  params: { spielId: string };
  location: { href: string };
}) {
  if (params.spielId === SPIEL_ID) return;
  const rest = location.href.replace(/^\/spiel\/[^/?#]+/, '');
  throw redirect({ href: `/spiel/${SPIEL_ID}${rest}`, replace: true });
}

/** Suchparameter des Posteingangs: der gewählte Reiter. */
export interface PostSuche {
  filter?: PostFilter;
}
const validatePostSuche = (s: Record<string, unknown>): PostSuche => {
  const filter = postFilterAusSuche(s.filter);
  return filter ? { filter } : {};
};

// Spielbereiche (03 §1.3): /spiel/$spielId/<bereich>.
const cockpitRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/cockpit',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/cockpit/Cockpit.tsx'), 'Cockpit'),
});
const akademie = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/akademie',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/akademie/Akademie.tsx'), 'Akademie'),
});
const zieleRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/ziele',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/ziele/Ziele.tsx'), 'Ziele'),
});
// Kontakte (02 §2.7): erreichbar aus Cockpit, Markt und Bank, kein eigener Bereich in der Navigation.
const kontakteRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/kontakte',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/kontakte/Kontakte.tsx'), 'Kontakte'),
});
const post = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/post',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: validatePostSuche,
  component: lazyRouteComponent(() => import('./seiten/posteingang/Posteingang.tsx'), 'Posteingang'),
});
const postDetail = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/post/$nachrichtId',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: validatePostSuche,
  component: lazyRouteComponent(() => import('./seiten/posteingang/Posteingang.tsx'), 'Posteingang'),
});

// Markt (S-11): Region, Sortierung, Höchstpreis und „nur neue“ stehen in der URL (Deep-Link, 03 §2).
// zod-adapter entfällt: er unterstützt nur zod 3, der Katalog hat zod 4; die Prüfung ist reine Funktion mit Test.
const markt = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: marktSucheAus,
  component: lazyRouteComponent(() => import('./seiten/markt/Markt.tsx'), 'Markt'),
});
const exposeRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/$angebotId',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/expose/Expose.tsx'), 'Expose'),
});

// Rundgang (ZR): der Besichtigungstermin zu einem Angebot.
const rundgangRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/$angebotId/besichtigung',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/rundgang/Rundgang.tsx'), 'Rundgang'),
});

// Unterlagen lesen (S-13c, Z25): Der Stapel zu einem Angebot, das offene Dokument steht in der URL.
const UnterlagenSeite = lazyRouteComponent(() => import('./seiten/unterlagen/Unterlagen.tsx'), 'Unterlagen');
function UnterlagenRoute() {
  return <UnterlagenSeite suche={unterlagenRoute.useSearch() as UnterlagenSuche} />;
}
UnterlagenRoute.preload = () => UnterlagenSeite.preload?.();
const unterlagenRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/$angebotId/unterlagen',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: unterlagenSucheAus,
  component: UnterlagenRoute,
});

const merkliste = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/merkliste',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/merkliste/Merkliste.tsx'), 'Merkliste'),
});

// Vergleich (S-15): Die Angebote stehen in der URL, damit sich ein Vergleich teilen und neu laden lässt.
const AngebotsVergleich = lazyRouteComponent(() => import('./seiten/vergleich/Vergleich.tsx'), 'Vergleich');
function AngebotsVergleichRoute() {
  return <AngebotsVergleich suche={angebotsVergleich.useSearch() as VergleichSuche} />;
}
AngebotsVergleichRoute.preload = () => AngebotsVergleich.preload?.();
const angebotsVergleich = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/vergleich',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: vergleichSucheAus,
  component: AngebotsVergleichRoute,
});

// Marktanalyse (ZP): Land und Sortierung stehen in der URL.
const AnalyseSeite = lazyRouteComponent(
  () => import('./seiten/marktanalyse/Marktanalyse.tsx'),
  'Marktanalyse',
);
function AnalyseRoute() {
  return <AnalyseSeite suche={analyseRoute.useSearch() as AnalyseSuche} />;
}
AnalyseRoute.preload = () => AnalyseSeite.preload?.();
const analyseRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/analyse',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: analyseSucheAus,
  component: AnalyseRoute,
});

// Suchaufträge (S-12, ZP).
const suchauftraegeRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/suchauftraege',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/suchauftraege/Suchauftraege.tsx'), 'Suchauftraege'),
});

// Käufe (S-19): Liste und Tracker je Kauf. Statische Segmente gehen den Angebots-Parametern vor.
const kaeufe = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/kaeufe',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/kauf/Kaeufe.tsx'), 'Kaeufe'),
});
const kauf = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/kaeufe/$dealId',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/kauf/Tracker.tsx'), 'Tracker'),
});
const notarRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/kaeufe/$dealId/notar',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/kauf/Notar.tsx'), 'Notar'),
});

// Finanzierung (S-17): Anfrage in vier Schritten (Kauf und Schritt in der URL) und Bankentscheidung je Kauf.
const AnfrageSeite = lazyRouteComponent(() => import('./seiten/finanzierung/Anfrage.tsx'), 'Anfrage');
function AnfrageRoute() {
  return <AnfrageSeite suche={anfrage.useSearch() as AnfrageSuche} />;
}
AnfrageRoute.preload = () => AnfrageSeite.preload?.();
const anfrage = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/finanzen/anfrage',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: anfrageSucheAus,
  component: AnfrageRoute,
});

const entscheidung = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/finanzen/finanzierung/$dealId',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/finanzierung/Entscheidung.tsx'), 'Entscheidung'),
});

// Monatsbericht (S-07): der Monat steht in der URL (`?monat=2026-12`), ohne Angabe der zuletzt abgeschlossene.
const BerichtSeite = lazyRouteComponent(
  () => import('./seiten/monatsbericht/Monatsbericht.tsx'),
  'Monatsbericht',
);
function BerichtRoute() {
  return <BerichtSeite suche={bericht.useSearch() as BerichtSuche} />;
}
BerichtRoute.preload = () => BerichtSeite.preload?.();
const bericht = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bericht',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: berichtSucheAus,
  component: BerichtRoute,
});

// Bestand (S-20/S-21) und Vermietung (S-23): Objekt-Detail mit Reiter in der URL, Vermietung je Einheit.
// Finanzen (S-27, S-28): Reiter Liquidität, Kredite, Werkzeuge in der URL.
function FinanzenRoute() {
  return <FinanzenSeite suche={finanzen.useSearch() as FinanzenSuche} />;
}
FinanzenRoute.preload = () => FinanzenSeite.preload?.();
const finanzen = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/finanzen',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: finanzenSucheAus,
  component: FinanzenRoute,
});
const DarlehenSeite = lazyRouteComponent(
  () => import('./seiten/kredite/DarlehenDetail.tsx'),
  'DarlehenDetail',
);
const darlehenRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/finanzen/kredit/$darlehenId',
  beforeLoad: nurAktuellesSpiel,
  component: DarlehenSeite,
});
const AnschlussSeite = lazyRouteComponent(
  () => import('./seiten/kredite/anschluss/Anschluss.tsx'),
  'Anschluss',
);
const anschlussRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/finanzen/kredit/$darlehenId/anschluss',
  beforeLoad: nurAktuellesSpiel,
  component: AnschlussSeite,
});
const BankSeite = lazyRouteComponent(() => import('./seiten/bank/Bank.tsx'), 'Bank');
function BankRoute() {
  return <BankSeite suche={bankRoute.useSearch() as BankSuche} />;
}
BankRoute.preload = () => BankSeite.preload?.();
const bankRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bank',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: bankSucheAus,
  component: BankRoute,
});
const BestandSeite = lazyRouteComponent(() => import('./seiten/bestand/Bestand.tsx'), 'Bestand');
const bestand = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand',
  beforeLoad: nurAktuellesSpiel,
  component: BestandSeite,
});
const PortfolioSeite = lazyRouteComponent(() => import('./seiten/portfolio/Portfolio.tsx'), 'Portfolio');
function PortfolioRoute() {
  const navigate = portfolioRoute.useNavigate();
  return (
    <PortfolioSeite
      suche={portfolioRoute.useSearch() as Partial<PortfolioSuche>}
      onSuche={(neu: Partial<PortfolioSuche>) => navigate({ search: portfolioSucheAus(neu) as never })}
    />
  );
}
PortfolioRoute.preload = () => PortfolioSeite.preload?.();
const portfolioRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/portfolio',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: portfolioSucheAus,
  component: PortfolioRoute,
});
const EinheitenSeite = lazyRouteComponent(() => import('./seiten/einheiten/Einheiten.tsx'), 'Einheiten');
function EinheitenRoute() {
  const { filter } = einheitenRoute.useSearch() as { filter?: EinheitenFilter };
  return <EinheitenSeite {...(filter ? { filter } : {})} />;
}
EinheitenRoute.preload = () => EinheitenSeite.preload?.();
const einheitenRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/einheiten',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: filterAus,
  component: EinheitenRoute,
});
const ObjektSeite = lazyRouteComponent(() => import('./seiten/bestand/ObjektDetail.tsx'), 'ObjektDetail');
function ObjektRoute() {
  return <ObjektSeite suche={objektRoute.useSearch() as BestandSuche} />;
}
ObjektRoute.preload = () => ObjektSeite.preload?.();
const objektRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/$objektId',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: bestandSucheAus,
  component: ObjektRoute,
});
const vermieten = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/$objektId/vermieten/$einheitId',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/vermietung/Vermietung.tsx'), 'Vermietung'),
});

const KalenderSeite = lazyRouteComponent(() => import('./seiten/kalender/Kalender.tsx'), 'Kalender');
function KalenderRoute() {
  return <KalenderSeite suche={kalenderRoute.useSearch() as KalenderSuche} />;
}
KalenderRoute.preload = () => KalenderSeite.preload?.();
const kalenderRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/kalender',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: kalenderSucheAus,
  component: KalenderRoute,
});

const JahresabschlussSeite = lazyRouteComponent(
  () => import('./seiten/jahresabschluss/Jahresabschluss.tsx'),
  'Jahresabschluss',
);
function JahresabschlussRoute() {
  return <JahresabschlussSeite suche={jahresabschlussRoute.useSearch() as JahresabschlussSuche} />;
}
JahresabschlussRoute.preload = () => JahresabschlussSeite.preload?.();
const jahresabschlussRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/jahresabschluss',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: jahresabschlussSucheAus,
  component: JahresabschlussRoute,
});

const ChronikSeite = lazyRouteComponent(() => import('./seiten/chronik/Chronik.tsx'), 'Chronik');
function ChronikRoute() {
  return <ChronikSeite suche={chronikRoute.useSearch() as ChronikSuche} />;
}
ChronikRoute.preload = () => ChronikSeite.preload?.();
const chronikRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/chronik',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: chronikSucheAus,
  component: ChronikRoute,
});

const SteuernSeite = lazyRouteComponent(() => import('./seiten/steuern/Steuern.tsx'), 'Steuern');
function SteuernRoute() {
  return <SteuernSeite suche={steuernRoute.useSearch() as SteuernSuche} />;
}
SteuernRoute.preload = () => SteuernSeite.preload?.();
const steuernRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/steuern',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: steuernSucheAus,
  component: SteuernRoute,
});

const JahresberichtSeite = lazyRouteComponent(
  () => import('./seiten/berichte/Jahresbericht.tsx'),
  'Jahresbericht',
);
function JahresberichtRoute() {
  return <JahresberichtSeite suche={jahresberichtRoute.useSearch() as JahresberichtSuche} />;
}
JahresberichtRoute.preload = () => JahresberichtSeite.preload?.();
const jahresberichtRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/jahresbericht',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: jahresberichtSucheAus,
  component: JahresberichtRoute,
});

const DebriefSeite = lazyRouteComponent(() => import('./seiten/debrief/Debrief.tsx'), 'Debrief');
function DebriefRoute() {
  return <DebriefSeite suche={debriefRoute.useSearch() as JahresberichtSuche} />;
}
DebriefRoute.preload = () => DebriefSeite.preload?.();
const debriefRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/debrief',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: jahresberichtSucheAus,
  component: DebriefRoute,
});

const archivRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/debrief/archiv',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/archiv/Archiv.tsx'), 'Archiv'),
});

const wegRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/$objektId/weg',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/weg/Weg.tsx'), 'Weg'),
});

const instandhaltungRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/$objektId/instandhaltung',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/instandhaltung/Instandhaltung.tsx'), 'Instandhaltung'),
});

const abrechnungRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/$objektId/abrechnung/$jahr',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/abrechnung/Abrechnung.tsx'), 'Abrechnung'),
});

const EinheitSeite = lazyRouteComponent(() => import('./seiten/einheit/Einheit.tsx'), 'Einheit');
function EinheitRoute() {
  const { schritt } = einheitRoute.useSearch() as { schritt?: 1 | 2 | 3 | 4 };
  return <EinheitSeite schritt={schritt} />;
}
EinheitRoute.preload = () => EinheitSeite.preload?.();
const einheitRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/$objektId/einheit/$einheitId',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: (s: Record<string, unknown>): { schritt?: 1 | 2 | 3 | 4 } => {
    const n = Number(s.schritt);
    return n >= 1 && n <= 4 && Number.isInteger(n) ? { schritt: n as 1 | 2 | 3 | 4 } : {};
  },
  component: EinheitRoute,
});

const MusterSeite = lazyRouteComponent(() => import('./onboarding/Musterpruefung.tsx'), 'Musterpruefung');
function MusterRoute() {
  const { stufe } = musterRoute.useSearch() as { stufe: 1 | 2 | 3 };
  return <MusterSeite stufe={stufe} />;
}
MusterRoute.preload = () => MusterSeite.preload?.();
const musterRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/$angebotId/muster',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: (s: Record<string, unknown>): { stufe: 1 | 2 | 3 } => ({
    stufe: s.stufe === 2 || s.stufe === '2' ? 2 : s.stufe === 3 || s.stufe === '3' ? 3 : 1,
  }),
  component: MusterRoute,
});

const spielstaende = createRoute({
  getParentRoute: () => wurzel,
  path: '/spielstaende',
  component: lazyRouteComponent(() => import('./seiten/spielstaende/Spielstaende.tsx'), 'Spielstaende'),
});

const reviewRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/$objektId/review',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/review/KaufReview.tsx'), 'KaufReview'),
});

const verkaufRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/$objektId/verkauf',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/verkauf/Verkauf.tsx'), 'Verkauf'),
});

const broschuereRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/bestand/$objektId/broschuere',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/verkauf/Kaeuferbroschuere.tsx'), 'Kaeuferbroschuere'),
});

const krisenRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/krise',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/krise/Krise.tsx'), 'Krise'),
});

const laborRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/labor',
  beforeLoad: nurAktuellesSpiel,
  component: lazyRouteComponent(() => import('./seiten/szenario-labor/Labor.tsx'), 'Labor'),
});

const lernpfadRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/lernpfad',
  component: lazyRouteComponent(() => import('./seiten/lernpfad/Lernpfad.tsx'), 'Lernpfad'),
});
const KapitelStartSeite = lazyRouteComponent(
  () => import('./seiten/lernpfad/KapitelStart.tsx'),
  'KapitelStart',
);
function KapitelStartRoute() {
  return <KapitelStartSeite kapitelId={kapitelStartRoute.useParams().kapitel} />;
}
KapitelStartRoute.preload = () => KapitelStartSeite.preload?.();
const kapitelStartRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/lernpfad/$kapitel',
  component: KapitelStartRoute,
});
const KapitelEndeSeite = lazyRouteComponent(() => import('./seiten/lernpfad/KapitelEnde.tsx'), 'KapitelEnde');
function KapitelEndeRoute() {
  return <KapitelEndeSeite kapitelId={kapitelEndeRoute.useParams().kapitel} />;
}
KapitelEndeRoute.preload = () => KapitelEndeSeite.preload?.();
const kapitelEndeRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/lernpfad/$kapitel/ende',
  component: KapitelEndeRoute,
});
const MusterloesungSeite = lazyRouteComponent(
  () => import('./seiten/musterloesung/Musterloesung.tsx'),
  'Musterloesung',
);
function MusterloesungRoute() {
  return <MusterloesungSeite kapitelId={musterloesungRoute.useParams().kapitel} />;
}
MusterloesungRoute.preload = () => MusterloesungSeite.preload?.();
const musterloesungRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/lernpfad/$kapitel/loesung',
  component: MusterloesungRoute,
});

const challengesRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/challenges',
  component: lazyRouteComponent(() => import('./seiten/challenges/Challenges.tsx'), 'Challenges'),
});
const ChallengeStartSeite = lazyRouteComponent(
  () => import('./seiten/challenges/ChallengeStart.tsx'),
  'ChallengeStart',
);
function ChallengeStartRoute() {
  const { id } = challengeStartRoute.useParams();
  return <ChallengeStartSeite key={id} challengeId={id} />;
}
ChallengeStartRoute.preload = () => ChallengeStartSeite.preload?.();
const challengeStartRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/challenges/$id',
  component: ChallengeStartRoute,
});
const VergleichSeite = lazyRouteComponent(() => import('./seiten/challenges/Vergleich.tsx'), 'Vergleich');
function VergleichRoute() {
  return <VergleichSeite challengeId={vergleichRoute.useParams().id} />;
}
VergleichRoute.preload = () => VergleichSeite.preload?.();
const vergleichRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/challenges/$id/ergebnis',
  component: VergleichRoute,
});

const szenarienRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/szenarien',
  component: lazyRouteComponent(() => import('./seiten/szenarien/Szenarien.tsx'), 'Szenarien'),
});
const SzenarioStartSeite = lazyRouteComponent(
  () => import('./seiten/szenarien/SzenarioStart.tsx'),
  'SzenarioStart',
);
function SzenarioStartRoute() {
  return <SzenarioStartSeite szenarioId={szenarioStartRoute.useParams().id} />;
}
SzenarioStartRoute.preload = () => SzenarioStartSeite.preload?.();
const szenarioStartRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/szenarien/$id',
  component: SzenarioStartRoute,
});
const SzenarioEndeSeite = lazyRouteComponent(
  () => import('./seiten/szenarien/SzenarioEnde.tsx'),
  'SzenarioEnde',
);
function SzenarioEndeRoute() {
  return <SzenarioEndeSeite szenarioId={szenarioEndeRoute.useParams().id} />;
}
SzenarioEndeRoute.preload = () => SzenarioEndeSeite.preload?.();
const szenarioEndeRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/szenarien/$id/ende',
  component: SzenarioEndeRoute,
});

const GlossarSeite = lazyRouteComponent(() => import('./seiten/glossar/Glossar.tsx'), 'Glossar');
function GlossarRoute() {
  const { suche } = glossarRoute.useSearch();
  return <GlossarSeite {...(suche ? { suche } : {})} />;
}
GlossarRoute.preload = () => GlossarSeite.preload?.();
const glossarRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/glossar',
  validateSearch: (s: Record<string, unknown>): { suche?: string } =>
    typeof s.suche === 'string' && s.suche ? { suche: s.suche } : {},
  component: GlossarRoute,
});
const BegriffSeite = lazyRouteComponent(() => import('./seiten/glossar/BegriffDetail.tsx'), 'BegriffDetail');
function BegriffRoute() {
  return <BegriffSeite id={begriffRoute.useParams().begriff} />;
}
BegriffRoute.preload = () => BegriffSeite.preload?.();
const begriffRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/glossar/$begriff',
  component: BegriffRoute,
});

const akademieRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/akademie',
  component: lazyRouteComponent(() => import('./seiten/akademie/Akademie.tsx'), 'Akademie'),
});
const LektionSeite = lazyRouteComponent(() => import('./seiten/lektion/Lektion.tsx'), 'Lektion');
function LektionRoute() {
  const { id } = lektionRoute.useParams();
  return <LektionSeite key={id} id={id} />;
}
LektionRoute.preload = () => LektionSeite.preload?.();
const lektionRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/lektion/$id',
  component: LektionRoute,
});

const schnittUebungRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/uebung/schnitt',
  component: lazyRouteComponent(() => import('./seiten/uebung/SchnittUebung.tsx'), 'SchnittUebung'),
});

const exposeUebungRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/uebung/exposes',
  component: lazyRouteComponent(() => import('./seiten/uebung/ExposeUebung.tsx'), 'ExposeUebung'),
});

const ausweisUebungRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/uebung/energieausweis',
  component: lazyRouteComponent(() => import('./seiten/uebung/AusweisUebung.tsx'), 'AusweisUebung'),
});

const mieterhoehungsUebungRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/uebung/mieterhoehung',
  component: lazyRouteComponent(
    () => import('./seiten/uebung/MieterhoehungsUebung.tsx'),
    'MieterhoehungsUebung',
  ),
});

const angebotsUebungRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/uebung/angebote',
  component: lazyRouteComponent(() => import('./seiten/uebung/AngebotsUebung.tsx'), 'AngebotsUebung'),
});

const nebenkostenUebungRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/uebung/nebenkosten',
  component: lazyRouteComponent(() => import('./seiten/uebung/NebenkostenUebung.tsx'), 'NebenkostenUebung'),
});

const nebenkostenRechnerRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/rechner/nebenkosten',
  component: lazyRouteComponent(() => import('./seiten/uebung/NebenkostenRechner.tsx'), 'NebenkostenRechner'),
});

const routeTree = wurzel.addChildren([
  start,
  neu,
  einstellungen,
  spielstaende,
  lernpfadRoute,
  akademie,
  zieleRoute,
  kontakteRoute,
  glossarRoute,
  begriffRoute,
  akademieRoute,
  lektionRoute,
  schnittUebungRoute,
  exposeUebungRoute,
  ausweisUebungRoute,
  nebenkostenUebungRoute,
  angebotsUebungRoute,
  mieterhoehungsUebungRoute,
  nebenkostenRechnerRoute,
  archivRoute,
  kapitelStartRoute,
  kapitelEndeRoute,
  musterloesungRoute,
  szenarienRoute,
  szenarioStartRoute,
  challengesRoute,
  challengeStartRoute,
  vergleichRoute,
  szenarioEndeRoute,
  quellen,
  daten,
  regionen,
  darlehen,
  rechtsform,
  neubauAfa,
  kalkulator,
  cockpitRoute,
  markt,
  exposeRoute,
  rundgangRoute,
  unterlagenRoute,
  merkliste,
  angebotsVergleich,
  analyseRoute,
  suchauftraegeRoute,
  kaeufe,
  kauf,
  notarRoute,
  anfrage,
  entscheidung,
  bericht,
  finanzen,
  darlehenRoute,
  anschlussRoute,
  bankRoute,
  bestand,
  portfolioRoute,
  einheitenRoute,
  objektRoute,
  vermieten,
  einheitRoute,
  reviewRoute,
  verkaufRoute,
  broschuereRoute,
  krisenRoute,
  laborRoute,
  instandhaltungRoute,
  abrechnungRoute,
  wegRoute,
  kalenderRoute,
  jahresabschlussRoute,
  steuernRoute,
  chronikRoute,
  jahresberichtRoute,
  debriefRoute,
  musterRoute,
  post,
  postDetail,
]);

// Hash-Routing: Reload auf Unterseiten funktioniert auf GitHub Pages und offline ohne 404 (11 §2).
export const router = createRouter({
  routeTree,
  history: createHashHistory(),
  defaultPreload: 'intent',
  defaultErrorComponent: Fehlerseite,
  // Beim ersten Aufruf steht der Rahmen sofort, die Seite kommt nach (P-03). Danach bleibt beim Wechsel die alte Seite
  // stehen, bis die neue da ist.
  defaultPendingComponent: SeiteLaedt,
  defaultPendingMs: 0,
  defaultPendingMinMs: 0,
});
const ersteSeiteDa = router.subscribe('onResolved', () => {
  router.options.defaultPendingMs = Number.POSITIVE_INFINITY;
  ersteSeiteDa();
});

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
