import {
  createHashHistory,
  createRootRoute,
  createRoute,
  createRouter,
  lazyRouteComponent,
} from '@tanstack/react-router';
import { arsAusSuche } from './regionen/ars.ts';
import { Darlehensrechner } from './seiten/Darlehensrechner.tsx';
import { Daten } from './seiten/Daten.tsx';
import { Einstellungen } from './seiten/Einstellungen.tsx';
import { Kalkulator } from './seiten/Kalkulator.tsx';
import { NichtGefunden } from './seiten/NichtGefunden.tsx';
import { Platzhalter } from './seiten/Platzhalter.tsx';
import { Quellen } from './seiten/Quellen.tsx';
import { Start } from './seiten/Start.tsx';
import { AppShell } from './shell/AppShell.tsx';
import { BEREICHE } from './shell/navigation.ts';

const wurzel = createRootRoute({ component: AppShell, notFoundComponent: NichtGefunden });

const start = createRoute({ getParentRoute: () => wurzel, path: '/', component: Start });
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
const kalkulator = createRoute({
  getParentRoute: () => wurzel,
  path: '/rechner/kalkulator',
  component: Kalkulator,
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

// Spielbereiche (03 §1.3): /spiel/$spielId/<bereich>. Bis Z5 nur Platzhalter mit Leerzustand (K-18).
const bereichsRouten = BEREICHE.map((b) =>
  createRoute({
    getParentRoute: () => wurzel,
    path: `/spiel/$spielId/${b.pfad}`,
    component: () => <Platzhalter bereich={b} />,
  }),
);

const routeTree = wurzel.addChildren([
  start,
  einstellungen,
  quellen,
  daten,
  regionen,
  darlehen,
  kalkulator,
  ...bereichsRouten,
]);

// Hash-Routing: Reload auf Unterseiten funktioniert auf GitHub Pages und offline ohne 404 (11 §2).
export const router = createRouter({ routeTree, history: createHashHistory(), defaultPreload: 'intent' });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
