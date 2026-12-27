# ZW – Wissen und Daten (läuft neben den Feature-Sprints, Strang W)

**Ziel:** Weniger geschätzt, mehr belegt: Baukunde für den Rundgang, regionale Preise, historische Regelstände.

**Punkte der offenen Liste:** 3, 24. **Detailgrad:** grob, jeder Block ist eine eigene Recherche-Sitzung mit dem Agenten `rechercheur`.
**Regel:** Fakten kommen in den IC-Vault (`henrikbch1/ic`, Freigabe durch Henrik je Paket, O10), danach als Parameter ins Spiel. Der Status wechselt erst dann.

## Was nur Henrik kann
| Was | Wofür |
|---|---|
| Hosts freigeben: `www.bbsr.bund.de`, `www.umweltbundesamt.de` | Baukunde (Q21), LR-43, LR-91 |
| Hosts Niedersachsen und Bremen aus Q12 | Primärprüfung Mieterschutz (LR-67) |
| `www-genesis.destatis.de` | Preis- und Mietindizes direkt |
| Q14: Umfang der öffentlichen Daten bestätigen | alles, was auf der Live-Seite steht |
| Repo `henrikbch1/ic` an die Sitzung anhängen | Rückfluss in den Vault |

## Aufgaben
| Block | Inhalt | Wirkung | Wann |
|---|---|---|---|
| W1 | **Baukunde:** höchstens 20 Notizen zu Baualter, Zeichen und harmlosen Doppelgängern, Nutzungsdauern, groben Kosten | LR-43, LR-91, LR-94 von GESCHÄTZT auf BELEGT oder ABGELEITET | so früh wie möglich, vor Z31 |
| W2 | **Marktanker** aus `docs/berichte/offen-marktdaten.md` Schritte 1 bis 6: Stufe Land in der Kaskade, Mietanker trennen, Kaufpreis aus Miete | realistischere Preise je Region, Goldens mit Ursache | vor Z30 |
| W3 | **Regionale Indizes:** Quelle und Lizenz klären (LR-03), sonst Ableitung aus Landeswerten | Preise laufen je Region verschieden | vor Z33 |
| W4 | **Historische Regelstände** 2008, 2012, 2020, 2021: Tarif, AfA, Mietrecht (LR-22, LR-40) | weniger Ersatz in H1 bis H4 | vor Z33 |
| W5 | **Vault-Rückfluss:** Körperschaftsteuer ab 2028, Fristen § 558b, § 7b, Kaution (Branch im IC-Repo mergen), Werte aus dem Web | LR-86, LR-87, LR-88 | sobald das IC-Repo angehängt ist |
| W6 | **IC-Export** und Abnahme aus Z3, Prüfung der Daten für die Referenzregionen | Daten nachvollziehbar aus dem Vault | nach W5 |
| W7 | **Mieterschutz bundesweit** (LR-41, LR-67), Zahl der Bewerber, Leerstand und Wechsel nach Wohnungsgröße (LR-93) | Vermietung nach Ort | vor Z36 |
| W8 | **Energieausweis und Baukosten:** Streuung der Kennwerte, Anteil der Inserate ohne Angaben (LR-95), höchste Mehrkosten bei Handwerkern; Auskunft beim Vorvermieter nach der Orientierungshilfe der Datenschutzkonferenz am Original prüfen | weniger Schätzung, richtiger Ablauf bei der Mieterwahl | nach W1 |
| W9 | **Jährliche Pflege** (G-09): Liste der Werte mit Ablaufdatum, Erinnerung im Januar | Stand bleibt aktuell | jedes Jahr |

## Akzeptanz
- Anteil geschätzter Parameter je Bereich vor und nach jedem Block im Bericht, Ziel zum Release unter 20 % in den Kernbereichen (`06` Strang W).
- Jeder geänderte Wert mit Quelle, Stand, Status. Geänderte Goldens nennen den Block als Ursache.
