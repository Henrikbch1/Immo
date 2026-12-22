// Schriften selbst gehostet (ADR 0012), nur benötigte Schnitte; woff2 wird vom Service Worker vorgeladen.
import '@fontsource/fira-sans/latin-400.css';
import '@fontsource/fira-sans/latin-ext-400.css';
import '@fontsource/fira-sans/latin-400-italic.css';
import '@fontsource/fira-sans/latin-ext-400-italic.css';
import '@fontsource/fira-sans/latin-500.css';
import '@fontsource/fira-sans/latin-ext-500.css';
import '@fontsource/fira-sans/latin-600.css';
import '@fontsource/fira-sans/latin-ext-600.css';
import '@fontsource/fira-sans-condensed/latin-500.css';
import '@fontsource/fira-sans-condensed/latin-ext-500.css';
import '@fontsource/fira-sans-condensed/latin-600.css';
import '@fontsource/fira-sans-condensed/latin-ext-600.css';
import { gespeichertesThema, wendeThemaAn } from '@immo/ui';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { router } from './router.tsx';
import { spielStore, verbindeTabs } from './spiel/app.ts';
import './styles.css';

wendeThemaAn(gespeichertesThema());
globalThis.matchMedia?.('(prefers-color-scheme: dark)').addEventListener('change', () => {
  if (gespeichertesThema() === 'system') wendeThemaAn('system');
});

// Autosave-Slot lesen; bis dahin zeigen Seiten den Ladezustand.
void spielStore.initialisiere();
verbindeTabs();

const wurzel = document.getElementById('root');
if (!wurzel) throw new Error('#root fehlt');

createRoot(wurzel).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);
