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
