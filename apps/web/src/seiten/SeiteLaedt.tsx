/**
 * Platz der Seite beim ersten Aufruf, bis ihr Teil geladen ist (P-03). Er füllt den Bildschirm, damit die Fußzeile nicht erst
 * hochrutscht und dann wieder verschwindet; der Text erscheint nur, wenn es länger dauert.
 */
export function SeiteLaedt() {
  return (
    <div className="min-h-dvh">
      <p role="status" className="spaet-sichtbar m-0 text-muted">
        Immo wird geladen.
      </p>
    </div>
  );
}
