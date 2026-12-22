# ADR 0005 – Spielstand: Snapshot + Befehlslog + Keyframes, Versionen, Migrationen

**Status:** angenommen (Z5: Autosave-Slot, Snapshot ohne Keyframes; Keyframes/Export ab Z8) · `04-…` §4

- Zustand = Snapshot je Monat (Keyframes) + Befehlslog; deterministisch rekonstruierbar.
- Speicher: IndexedDB (Dexie) im Web; Export/Import `.immosave` mit Round-Trip-Hash.
- Jede Version mit `schemaVersion`; Migrationen als reine Funktionen. Rückgängig nur im laufenden Monat.

**Umsetzung Z5:** Paket `@immo/storage` (Dexie 4, Tabelle `spielstaende`, Schlüssel `slot`). Ein Slot `auto` hält den
vollständigen Spielstand als Envelope `{ schemaVersion, rulesVersion, seed, gespeichertMonat, gespeichertAm, snapshot,
pruefsumme }`, Prüfsumme = `spielstandHash` (kanonische Serialisierung + SHA-256 aus `sim-core`). Laden prüft Schema und
Prüfsumme und liefert ein Ergebnis-Objekt (`PRUEFSUMME`, `SCHEMA`, `KEIN_SPIEL`) statt zu werfen.

**Umsetzung Z6:** Schema 2 (Markt: `makro`, `regionen`, `angebote`, `wissen`; `einstellungen`; `meta.weltHash`).
`migriere` (sim-core `speichern/migration.ts`) hebt Schema 1 auf 2 an; `@immo/storage` prüft die Prüfsumme des
gespeicherten Stands und migriert danach. Ladegrund `SCHEMA` nur noch bei unbekannter Version. Fixture des
Z5-Stands in `speichern/fixtures/spielstand-v1.json`, Golden-Hash je Schema-Version in `kern/pruefsumme.test.ts`.

**Umsetzung Nacht 22.12.2026 (B-04, P-01):** Datenbankversion 4, ohne Umbau vorhandener Zeilen.
- `revision` je Speichervorgang: Wer schreibt, nennt die Revision, auf der er aufbaut. Passt sie nicht, wird nichts
  geschrieben (`KonfliktFehler`), der Spieler wählt, und der andere Stand bleibt als eigener Spielstand erhalten. Tabs
  gleichen sich über `BroadcastChannel` und beim Sichtbarwerden ab.
- Tabelle `teile`: Keyframes und Monatsanfang liegen einzeln und werden nur geschrieben, wenn sie neu sind. Statt des Journals
  steht im Teil nur dessen Länge, solange es ein Anfangsstück des Journals im Snapshot ist (geprüft bei jedem Speichern).
  Zeile und Teile entstehen in einer Transaktion. Fehlt ein Teil, fehlt nur dieser Keyframe.
- Alte Zeilen (alles in der Zeile) bleiben lesbar und werden beim nächsten Speichern umgestellt. Rückweg: Eine ältere App
  öffnet die neue Datenbank und lädt den Spielstand mit gültiger Prüfsumme, aber ohne Keyframes, Checkpoints und Undo im
  laufenden Monat. Die Datei `.immosave` ist unverändert.
- Die Prüfsumme rechnet stückweise statt über den ganzen Text; das Ergebnis ist gleich (Golden-Hashes unverändert).
