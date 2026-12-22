import { gespeichertesThema, wendeThemaAn } from '@immo/ui';
import { RouterProvider } from '@tanstack/react-router';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { router } from './router.tsx';
import { spielStore, verbindeTabs } from './spiel/app.ts';
import './schriften.css';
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
