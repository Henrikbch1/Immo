import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
  redirect,
} from '@tanstack/react-router';
import { arsAusSuche } from './regionen/ars.ts';
import { Cockpit } from './seiten/Cockpit.tsx';
import { Darlehensrechner } from './seiten/Darlehensrechner.tsx';
import { Daten } from './seiten/Daten.tsx';
import { Einstellungen } from './seiten/Einstellungen.tsx';
import { Finanzen } from './seiten/Finanzen.tsx';
import { KalkulatorSeite, kalkulatorSucheAus } from './seiten/kalkulator/KalkulatorSeite.tsx';
import { marktSucheAus } from './seiten/markt/ansicht.ts';
import { ExposePlatzhalter } from './seiten/markt/ExposePlatzhalter.tsx';
import { Markt } from './seiten/markt/Markt.tsx';
import { NichtGefunden } from './seiten/NichtGefunden.tsx';
import { Platzhalter } from './seiten/Platzhalter.tsx';
import { Posteingang } from './seiten/Posteingang.tsx';
import { Quellen } from './seiten/Quellen.tsx';
import { Start } from './seiten/Start.tsx';
import { Startassistent } from './seiten/Startassistent.tsx';
import { AppShell } from './shell/AppShell.tsx';
import { BEREICHE, SPIEL_ID } from './shell/navigation.ts';
import { type PostFilter, postFilterAusSuche } from './spiel/auswertung.ts';

const wurzel = createRootRoute({ component: AppShell, notFoundComponent: NichtGefunden });

const start = createRoute({ getParentRoute: () => wurzel, path: '/', component: Start });
const neu = createRoute({ getParentRoute: () => wurzel, path: '/neu', component: Startassistent });
const einstellungen = createRoute({
  getParentRoute: () => wurzel,
  path: '/einstellungen',
  component: Einstellungen,
});
const darlehen = createRoute({
  getParentRoute: () => wurzel,
  path: '/rechner/darlehen',
  component: Darlehensrechner,
});
// Suchparameter `spiel` und `angebot` (Z6): Kalkulator mit Spielobjekt. Ohne beide bleibt es das Beispielobjekt.
const kalkulator = createRoute({
  getParentRoute: () => wurzel,
  path: '/rechner/kalkulator',
  validateSearch: kalkulatorSucheAus,
  component: () => <KalkulatorSeite suche={kalkulator.useSearch()} />,
});
const daten = createRoute({ getParentRoute: () => wurzel, path: '/daten', component: Daten });
const quellen = createRoute({ getParentRoute: () => wurzel, path: '/quellen', component: Quellen });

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

// Spielbereiche (03 §1.3): /spiel/$spielId/<bereich>. Ohne eigene Seite: Leerzustand mit Sprint-Hinweis (K-18).
const bereichsRouten = BEREICHE.filter((b) => b.id !== 'post' && b.id !== 'markt').map((b) =>
  createRoute({
    getParentRoute: () => wurzel,
    path: `/spiel/$spielId/${b.pfad}`,
    beforeLoad: nurAktuellesSpiel,
    component:
      b.id === 'cockpit' ? Cockpit : b.id === 'finanzen' ? Finanzen : () => <Platzhalter bereich={b} />,
  }),
);
const post = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/post',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: validatePostSuche,
  component: () => <Posteingang />,
});
const postDetail = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/post/$nachrichtId',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: validatePostSuche,
  component: () => <Posteingang />,
});

// Markt (S-11): Region, Sortierung, Höchstpreis und „nur neue“ stehen in der URL (Deep-Link, 03 §2).
// zod-adapter entfällt: er unterstützt nur zod 3, der Katalog hat zod 4; die Prüfung ist reine Funktion mit Test.
const markt = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt',
  beforeLoad: nurAktuellesSpiel,
  validateSearch: marktSucheAus,
  component: Markt,
});
const exposeRoute = createRoute({
  getParentRoute: () => wurzel,
  path: '/spiel/$spielId/markt/$angebotId',
  beforeLoad: nurAktuellesSpiel,
  component: ExposePlatzhalter,
});

const routeTree = wurzel.addChildren([
  start,
  neu,
  einstellungen,
  quellen,
  daten,
  regionen,
  darlehen,
  kalkulator,
  ...bereichsRouten,
  markt,
  exposeRoute,
  post,
  postDetail,
]);

// Hash-Routing: Reload auf Unterseiten funktioniert auf GitHub Pages und offline ohne 404 (11 §2).
export const router = createRouter({ routeTree, history: createHashHistory(), defaultPreload: 'intent' });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
