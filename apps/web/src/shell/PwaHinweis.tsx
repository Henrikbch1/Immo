import { useRegisterSW } from 'virtual:pwa-register/react';

/** Hinweise des Service Workers: Offline bereit / Update verfügbar (04 §9). */
export function PwaHinweis() {
  const {
    offlineReady: [offlineBereit, setOfflineBereit],
    needRefresh: [updateDa],
    updateServiceWorker,
  } = useRegisterSW();

  if (!offlineBereit && !updateDa) return <output aria-live="polite" className="sr-only" />;

  return (
    <output aria-live="polite" className="mt-1 flex flex-wrap items-center gap-x-3 text-sm text-fg">
      {updateDa ? (
        <>
          <span>Eine neue Version ist verfügbar.</span>
          <button
            type="button"
            onClick={() => updateServiceWorker(true)}
            className="min-h-9 rounded-bedien px-1 font-medium text-primary underline hover:no-underline"
          >
            Neu laden
          </button>
        </>
      ) : (
        <>
          <span>Die App ist jetzt auch offline nutzbar.</span>
          <button
            type="button"
            onClick={() => setOfflineBereit(false)}
            className="min-h-9 rounded-bedien px-1 text-muted underline hover:text-fg"
          >
            Ausblenden
          </button>
        </>
      )}
    </output>
  );
}
